import { css, html, LitElement, nothing } from "lit";
import { navigate, showEntity, type Hass } from "../ha";
import { actorResolver, type LogEvent, type LogUser } from "./activity-data";
import { dataStyles, periodRange, periods } from "./data-styles";

export class ActivityView extends LitElement {
  static properties = { hass: { attribute: false } };
  static styles = [dataStyles, css`
    ol{list-style:none;padding:0;margin:0}li{display:grid;grid-template-columns:8rem minmax(0,1fr);gap:8px;padding:12px 0;border-block-end:1px solid var(--divider-color)}
    time,.entity{font-size:.88rem;color:var(--secondary-text-color);overflow-wrap:anywhere}
    .actor{display:inline-flex;gap:6px;align-items:center;font-size:.9rem;padding-block-start:5px}
    .actor img{width:24px;height:24px;border-radius:50%;object-fit:cover}
    .entity-link{border:0;background:transparent;padding:0;text-align:start;color:var(--primary-text-color);font-weight:600}
    @media(max-width:500px){li{grid-template-columns:1fr}}
  `];
  declare hass?: Hass;
  #hours = 6;
  #end?: number;
  #entity = "";
  #actor = "";
  #query = "";
  #events: LogEvent[] = [];
  #users: LogUser[] = [];
  #page = 0;
  #loading = false;
  #loaded = false;
  #error = false;
  #epoch = 0;
  #date = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" });

  connectedCallback(): void {
    super.connectedCallback();
    if (this.hass) void this.#load();
  }

  protected firstUpdated(): void {
    if (this.hass && !this.#loading && !this.#loaded) void this.#load();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#epoch++;
  }

  async #load(): Promise<void> {
    const hass = this.hass;
    if (!hass) return;
    const epoch = ++this.#epoch;
    this.#loading = true;
    this.#error = false;
    const [start, end] = periodRange(this.#hours, this.#end);
    const id = this.#entity.trim();
    this.requestUpdate();
    try {
      const [events, users] = await Promise.all([
        hass.callWS<LogEvent[]>({
          type: "logbook/get_events", start_time: new Date(start).toISOString(), end_time: new Date(end).toISOString(),
          ...(/^[a-z0-9_]+\.[a-z0-9_]+$/.test(id) ? { entity_ids: [id] } : {}),
        }),
        hass.user?.is_admin ? hass.callWS<LogUser[]>({ type: "config/auth/list" }).catch(() => []) : Promise.resolve([]),
      ]);
      if (epoch !== this.#epoch) return;
      this.#events = events.filter((event) => Number.isFinite(event.when)).sort((a, b) => b.when - a.when);
      this.#users = users;
      this.#page = 0;
      this.#loaded = true;
    } catch {
      if (epoch === this.#epoch) { this.#error = true; this.#events = []; }
    } finally {
      if (epoch === this.#epoch) { this.#loading = false; this.requestUpdate(); }
    }
  }

  #step(direction: number): void {
    this.#end = Math.min(Date.now(), (this.#end ?? Date.now()) + direction * this.#hours * 3600_000);
    void this.#load();
  }

  protected render() {
    const hass = this.hass;
    if (!hass) return nothing;
    const query = this.#query.trim().toLocaleLowerCase();
    const resolveActor = actorResolver(hass, this.#users);
    const events = this.#events.map((event) => ({ event, actor: resolveActor(event) })).filter(({ event, actor }) =>
      (!this.#actor || actor.kind === this.#actor) && (!query ||
        [event.name, event.entity_id, event.state, event.message, actor.name].some((text) => text?.toLocaleLowerCase().includes(query))));
    const size = 40;
    const offset = this.#page * size;
    return html`
      <div class="spread"><h2>Activité</h2><a href="/logbook" @click=${(event: MouseEvent) => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault(); navigate("/logbook");
      }}>Journal natif</a></div>
      <form class="filters" @submit=${(event: Event) => { event.preventDefault(); void this.#load(); }}>
        <label>Période <select .value=${String(this.#hours)} @change=${(event: Event) => { this.#hours = Number((event.target as HTMLSelectElement).value); }}>
          ${periods.map(([value, label]) => html`<option value=${value}>${label}</option>`)}
        </select></label>
        <label>Entité <input list="activity-entities" .value=${this.#entity} @input=${(event: Event) => { this.#entity = (event.target as HTMLInputElement).value; }}>
          <datalist id="activity-entities">${Object.values(hass.states).map((state) => html`<option value=${state.entity_id} label=${String(state.attributes.friendly_name ?? state.entity_id)}></option>`)}</datalist>
        </label>
        <button class="primary" type="submit" ?disabled=${this.#loading}>${this.#loading ? "Chargement…" : "Charger"}</button>
      </form>
      <div class="filters">
        <label>Qui l’a fait <select .value=${this.#actor} @change=${(event: Event) => { this.#actor = (event.target as HTMLSelectElement).value; this.#page = 0; this.requestUpdate(); }}>
          <option value="">Toutes les attributions</option><option value="person">Utilisateur</option><option value="automation">Automatisation</option>
          <option value="script">Script</option><option value="unknown">Attribution indisponible</option>
        </select></label>
        <label>Rechercher dans les événements
          <input type="search" .value=${this.#query} @input=${(event: Event) => { this.#query = (event.target as HTMLInputElement).value; this.#page = 0; this.requestUpdate(); }}>
        </label>
      </div>
      <div class="buttons">
        <button ?disabled=${this.#loading} @click=${() => this.#step(-1)}>Période précédente</button>
        <button ?disabled=${this.#loading || !this.#end || this.#end >= Date.now() - 60_000} @click=${() => this.#step(1)}>Période suivante</button>
      </div>
      ${this.#error ? html`<p class="error" role="alert">Le journal est indisponible pour cette période ou ce compte.</p>` : nothing}
      ${!events.length && this.#loaded && !this.#loading && !this.#error ? html`<p role="status">Aucun événement pour ces filtres.</p>` : nothing}
      ${events.length ? html`<section class="panel" aria-label="Événements"><ol>
        ${events.slice(offset, offset + size).map(({ event, actor }) => {
          const date = new Date(event.when * 1000);
          const entity = event.entity_id && hass.states[event.entity_id];
          const label = event.name || (entity && String(entity.attributes.friendly_name ?? entity.entity_id)) || event.entity_id || event.domain || "Événement";
          return html`<li><time datetime=${date.toISOString()}>${this.#date.format(date)}</time><div>
            ${entity ? html`<button class="entity-link" @click=${() => showEntity(this, entity.entity_id)}>${label}</button>` : html`<strong>${label}</strong>`}
            <div>${event.message ?? event.state ?? ""}</div>
            ${event.entity_id ? html`<div class="entity">${event.entity_id}</div>` : nothing}
            <span class="actor">${actor.picture ? html`<img src=${actor.picture} alt="" loading="lazy">` : nothing}${actor.name}</span></div></li>`;
        })}
      </ol></section>` : nothing}
      ${events.length > size ? html`<div class="buttons">
        <button ?disabled=${this.#page === 0} @click=${() => { this.#page--; this.requestUpdate(); }}>Plus récents</button>
        <span>${this.#page + 1} / ${Math.ceil(events.length / size)}</span>
        <button ?disabled=${offset + size >= events.length} @click=${() => { this.#page++; this.requestUpdate(); }}>Plus anciens</button>
      </div>` : nothing}
    `;
  }
}
customElements.define("mha-theme-park-activity", ActivityView);
