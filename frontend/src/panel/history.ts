import { html, LitElement, nothing } from "lit";
import type { Hass } from "../ha";
import { navigate } from "../ha";
import type { Values } from "../registry";
import { chartProfile, chartStyles, type ChartStyle } from "../charts/profile";
import { availableStatistics, groupUnits, historySeries, statisticSeries, supportsBand, type HistoryState, type Series, type Statistic, type StatisticMeta, type StatisticField } from "../charts/history-data";
import { dataStyles, periodRange, periods } from "./data-styles";
import "../charts/history-plot";

export class HistoryView extends LitElement {
  static properties = { hass: { attribute: false }, preferences: { attribute: false } };
  static styles = dataStyles;
  declare hass?: Hass;
  declare preferences?: Values;
  #ids: string[] = [];
  #entry = "";
  #hours = 24;
  #range: [number, number] = periodRange(24);
  #end?: number;
  #source: "history" | "statistics" = "history";
  #interval = "hour";
  #measure?: ReturnType<typeof availableStatistics>[number];
  #style?: ChartStyle;
  #serial = 0;
  #busy = false;
  #error = "";
  #metadata: StatisticMeta[] = [];
  #records?: Record<string, Statistic[]>;
  #series: Series[] = [];

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#serial++;
  }

  async #load(): Promise<void> {
    const hass = this.hass;
    if (!hass || !this.#ids.length) return;
    const serial = ++this.#serial;
    const range = periodRange(this.#hours, this.#end);
    const common = { start_time: new Date(range[0]).toISOString(), end_time: new Date(range[1]).toISOString() };
    this.#busy = true;
    this.#error = "";
    this.requestUpdate();
    try {
      if (this.#source === "history") {
        const data = await hass.callWS<Record<string, HistoryState[]>>({
          type: "history/history_during_period", ...common, entity_ids: this.#ids, minimal_response: true, no_attributes: false,
        });
        if (this.#serial !== serial) return;
        this.#records = undefined;
        this.#series = historySeries(data, hass);
      } else {
        const [records, metadata] = await Promise.all([
          hass.callWS<Record<string, Statistic[]>>({
            type: "recorder/statistics_during_period", ...common, statistic_ids: this.#ids, period: this.#interval,
            types: ["mean", "state", "sum", "change", "min", "max"],
          }),
          hass.callWS<StatisticMeta[]>({ type: "recorder/get_statistics_metadata", statistic_ids: this.#ids }),
        ]);
        if (this.#serial !== serial) return;
        this.#records = records;
        this.#metadata = [...this.#metadata.filter((item) => !this.#ids.includes(item.statistic_id)), ...metadata];
        const measures = availableStatistics(records);
        if (this.#measure && !measures.includes(this.#measure)) this.#measure = undefined;
        this.#series = statisticSeries(records, this.#metadata, this.#measure);
      }
      this.#range = range;
      if (this.#series.some(supportsBand)) this.dispatchEvent(new Event("mha-history-band", { bubbles: true, composed: true }));
    } catch {
      if (this.#serial !== serial) return;
      this.#error = "Les données n’ont pas pu être chargées. Vérifiez l’enregistreur et vos autorisations.";
      this.#series = [];
    } finally {
      if (this.#serial === serial) {
        this.#busy = false;
        this.requestUpdate();
      }
    }
  }

  #add(event: Event): void {
    event.preventDefault();
    const value = this.#entry.trim();
    if (!/^[a-z0-9_]+[.:][a-z0-9_.-]+$/.test(value) || this.#ids.includes(value) || this.#ids.length === 12) return;
    this.#ids = [...this.#ids, value];
    this.#entry = "";
    this.requestUpdate();
  }

  #step(direction: number): void {
    const span = this.#hours * 3600_000;
    this.#end = Math.min(Date.now(), (this.#end ?? Date.now()) + direction * span);
    void this.#load();
  }

  async #setSource(source: "history" | "statistics"): Promise<void> {
    this.#serial++;
    this.#source = source;
    this.#series = [];
    this.#records = undefined;
    this.#busy = false;
    this.#error = "";
    this.requestUpdate();
    if (source === "statistics" && this.hass) {
      try {
        const metadata = await this.hass.callWS<StatisticMeta[]>({ type: "recorder/get_statistics_metadata" });
        if (!this.isConnected || this.#source !== "statistics") return;
        this.#metadata = metadata;
        this.requestUpdate();
      } catch { /* Exact entity/statistic IDs remain usable. */ }
    }
  }

  protected render() {
    const hass = this.hass;
    const groups = groupUnits(this.#series);
    const options = new Map(this.#source === "statistics" ? this.#metadata.map((item) => [item.statistic_id, item.name]) :
      Object.values(hass?.states ?? {}).map((state) => [state.entity_id, String(state.attributes.friendly_name ?? state.entity_id)]));
    const hasNumbers = this.#series.some((series) => series.kind === "numeric" && series.samples.some((point) => point.value !== null));
    const band = this.#series.some(supportsBand);
    const profile = chartProfile(this.preferences ?? {}, matchMedia("(prefers-reduced-motion: reduce)").matches);
    const style = this.#style ?? profile.style;
    const compatible = style === "band" ? band : hasNumbers;
    if (style && compatible) profile.style = style;
    else delete profile.style;
    const labels = { mean: "Moyenne", state: "État", sum: "Cumul", change: "Variation", min: "Minimum", max: "Maximum" };
    return html`
      <div class="spread"><h2>Historique</h2><a href="/history" @click=${(event: MouseEvent) => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault(); navigate("/history");
      }}>Historique natif</a></div>
      <div class="filters">
        <label>Source <select .value=${this.#source} @change=${(event: Event) => void this.#setSource((event.target as HTMLSelectElement).value as "history" | "statistics")}>
          <option value="history">États enregistrés</option><option value="statistics">Statistiques</option>
        </select></label>
        <label>Période <select .value=${String(this.#hours)} @change=${(event: Event) => { this.#hours = Number((event.target as HTMLSelectElement).value); }}>
          ${periods.map(([value, label]) => html`<option value=${value}>${label}</option>`)}
        </select></label>
        ${this.#source === "statistics" ? html`<label>Intervalle <select .value=${this.#interval} @change=${(event: Event) => { this.#interval = (event.target as HTMLSelectElement).value; }}>
          <option value="5minute">5 minutes</option><option value="hour">1 heure</option><option value="day">1 jour</option>
        </select></label>` : nothing}
      </div>
      <form class="filters" @submit=${this.#add}>
        <label>Entité ou identifiant de statistique
          <input list="history-entities" .value=${this.#entry} @input=${(event: Event) => { this.#entry = (event.target as HTMLInputElement).value; }}>
          <datalist id="history-entities">${[...options].map(([id, label]) => html`<option value=${id} label=${label ?? id}></option>`)}</datalist>
        </label>
        <button type="submit" ?disabled=${this.#ids.length === 12}>Ajouter</button>
      </form>
      <div class="chips">${this.#ids.map((id) => html`<button type="button" aria-label=${`Retirer ${id}`} @click=${() => {
        this.#ids = this.#ids.filter((selected) => selected !== id); this.requestUpdate();
      }}>${id} ×</button>`)}</div>
      <div class="buttons">
        <button class="primary" ?disabled=${this.#busy || !this.#ids.length} @click=${() => void this.#load()}>${this.#busy ? "Chargement…" : "Charger"}</button>
        <button ?disabled=${this.#busy || !this.#ids.length} @click=${() => this.#step(-1)}>Période précédente</button>
        <button ?disabled=${this.#busy || !this.#end || this.#end >= Date.now() - 60_000} @click=${() => this.#step(1)}>Période suivante</button>
      </div>
      ${this.#error ? html`<p class="error" role="alert">${this.#error}</p>` : nothing}
      ${!groups.length && !this.#busy && !this.#error ? html`<p class="muted">Ajoutez les entités à consulter, puis chargez la période.</p>` : nothing}
      ${groups.length ? html`<div class="filters">
        ${hasNumbers ? html`<label>Style du tracé <select .value=${profile.style ?? ""} @change=${(event: Event) => {
          this.#style = ((event.target as HTMLSelectElement).value || undefined) as ChartStyle | undefined;
          this.requestUpdate();
        }}>
          <option value="" ?selected=${!profile.style}>Style du profil</option>
          ${chartStyles.filter((name) => name !== "band" || band).map((name) => html`<option value=${name} ?selected=${name === profile.style}>${name}</option>`)}
        </select></label>` : nothing}
        ${this.#records ? html`<label>Mesure <select .value=${this.#measure ?? ""} @change=${(event: Event) => {
          this.#measure = ((event.target as HTMLSelectElement).value || undefined) as StatisticField | undefined;
          this.#series = statisticSeries(this.#records!, this.#metadata, this.#measure);
          this.requestUpdate();
        }}><option value="">Selon la série</option>
          ${availableStatistics(this.#records).map((field) => html`<option value=${field}>${labels[field]}</option>`)}
        </select></label>` : nothing}
      </div>` : nothing}
      ${style === "band" && !band && groups.length ? html`<p class="muted">Le rendu Band exige des statistiques avec des bornes min/max et un intervalle enregistré.</p>` : nothing}
      ${groups.map((group) => html`<section class="panel"><h3>${group[0]?.unit || (group[0]?.kind === "state" ? group[0].label : "Valeurs sans unité")}</h3>
        <mha-theme-park-plot .series=${group} .profile=${profile} .range=${this.#range}></mha-theme-park-plot></section>`)}
    `;
  }
}
customElements.define("mha-theme-park-history", HistoryView);
