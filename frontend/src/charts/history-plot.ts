import { css, html, LitElement, nothing, svg } from "lit";
import { chartLineDefaults, seriesColor, type ChartProfile } from "./profile";
import { drawingPoints, segments, supportsBand, type Series } from "./history-data";

const W = 720, LEFT = 64, RIGHT = 16, TOP = 12, PLOT_H = 150;
const palettes = ["var(--primary-color,#1688b3)", "#d16a46", "#7d75c6", "#3c9374", "#c58523", "#b04a83"];
let plotId = 0;

function trace(points: [number, number][], style?: string): string {
  let path = "";
  points.forEach(([x, y], index) => {
    const previous = points[index - 1];
    if (!previous) path += `M${x} ${y}`;
    else if (style === "step") path += `H${x}V${y}`;
    else if (style === "soft") {
      const midpoint = (x + previous[0]) / 2;
      path += `C${midpoint} ${previous[1]} ${midpoint} ${y} ${x} ${y}`;
    } else path += `L${x} ${y}`;
  });
  return path;
}

function position(value: number, low: number, high: number, offset: number, range: number): number {
  return Math.round((offset + (high !== low ? (value - low) / (high - low) : 0.5) * range) * 100) / 100;
}

export class HistoryPlot extends LitElement {
  static properties = {
    series: { attribute: false }, profile: { attribute: false }, range: { attribute: false },
    selected: { state: true }, page: { state: true },
  };

  static styles = css`
    :host{display:block;min-width:0}.chart{width:100%;height:auto;display:block;overflow:visible}
    .chart text{font:12px system-ui;fill:var(--secondary-text-color)}
    .chart line{stroke:var(--divider-color);vector-effect:non-scaling-stroke}
    .trace{vector-effect:non-scaling-stroke}
    p, .legend{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:8px 0}
    .legend span::before{content:"";display:inline-block;margin-inline-end:5px;width:9px;height:9px;border-radius:50%;background:var(--series)}
    .table{max-height:19rem;overflow:auto}table{border-collapse:collapse;width:100%;text-align:start}
    th,td{padding:6px 8px;border-bottom:1px solid var(--divider-color);text-align:start}
    button{min-height:36px;border:1px solid var(--divider-color);border-radius:6px;background:var(--card-background-color);color:var(--primary-text-color);font:inherit}
    summary{padding:6px 0;cursor:pointer}button:focus-visible,summary:focus-visible{outline:2px solid var(--primary-color);outline-offset:2px}
    @media(prefers-reduced-motion:no-preference){.animate .trace{animation:mha-enter 260ms ease-out}@keyframes mha-enter{from{opacity:.35}to{opacity:1}}}
  `;

  declare series: Series[];
  declare profile: ChartProfile;
  declare range: [number, number];
  declare selected?: string;
  declare page: number;
  #identifier = ++plotId;
  #time = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  #label = new Intl.NumberFormat(undefined, { maximumFractionDigits: 3 });

  constructor() {
    super();
    this.series = [];
    this.profile = {};
    this.range = [0, 0];
    this.page = 0;
  }

  connectedCallback(): void {
    super.connectedCallback();
    this.setAttribute("data-mha-owned", "");
  }

  protected willUpdate(changes: Map<PropertyKey, unknown>): void {
    if (changes.has("series")) {
      this.page = 0;
      this.selected = undefined;
    }
  }

  #color(series: Series, index: number): string {
    return seriesColor(this.profile, series.id, series.label) ?? palettes[index % palettes.length]!;
  }

  #number(value: number): string { return this.#label.format(value); }
  #date(value: number): string { return this.#time.format(value); }

  #numeric() {
    const style = this.profile.style;
    const preset = chartLineDefaults(style);
    const band = style === "band";
    const column = style === "columns";
    const grid = this.profile.grid ?? preset.grid ?? true;
    const series = this.series;
    let low = Infinity, high = -Infinity;
    for (const item of series) for (const point of item.samples) {
      if (point.value !== null) {
        low = Math.min(low, point.value);
        high = Math.max(high, point.value);
      }
      if (band && point.min !== undefined && point.max !== undefined) {
        low = Math.min(low, point.min);
        high = Math.max(high, point.max);
      }
    }
    if (!Number.isFinite(low) || !Number.isFinite(high)) return html`<p>Aucune valeur numérique enregistrée.</p>`;
    if (column) { low = Math.min(low, 0); high = Math.max(high, 0); }
    const [start, end] = this.range;
    const x = (value: number) => position(Math.min(end, Math.max(start, value)), start, end, LEFT, W - LEFT - RIGHT);
    const y = (value: number) => position(value, high, low, TOP, PLOT_H);
    const fill = (this.profile.fill ?? preset.fill ?? 0) / 100;
    const glow = this.profile.glow ?? preset.glow ?? 0;
    const ticks = low === high ? [low] : [low, (high + low) / 2, high];
    return html`<svg class="chart ${this.profile.animation && this.profile.motion !== false ? "animate" : ""}" role="img" aria-label=${`Historique numérique ${series[0]?.unit ?? ""}`} viewBox="0 0 720 192">
      <defs>${series.map((item, index) => svg`
        <linearGradient id=${`fill-${this.#identifier}-${index}`} x2="0" y2="1" x1="0" y1="0">
          <stop offset="0" stop-color=${this.#color(item, index)}></stop>
          <stop offset="1" stop-color=${this.#color(item, index)} stop-opacity="0"></stop>
        </linearGradient>`)}</defs>
      ${ticks.map((value) => svg`<text x="57" y=${y(value) + 4} text-anchor="end">${this.#number(value)}</text>
        ${grid ? svg`<line x1=${LEFT} x2=${W - RIGHT} y1=${y(value)} y2=${y(value)}></line>` : nothing}`)}
      ${series.map((item, index) => {
        const color = this.#color(item, index);
        const paint = this.profile.gradient ? `url(#fill-${this.#identifier}-${index})` : color;
        const fragments = segments(item.samples).map((part) => drawingPoints(part, column ? 320 : 740));
        const last = fragments.at(-1)?.at(-1);
        const drawn = column ? fragments.flat() : [];
        return svg`<g>
          ${band ? item.samples.filter((point) => point.min !== undefined && point.max !== undefined && point.end !== undefined).map((point) => {
            const left = x(point.time), right = x(point.end!), upper = y(point.max!), lower = y(point.min!);
            if (point.min === point.max) return svg`<path d=${`M${left} ${upper}H${right}`} fill="none" stroke=${color} opacity=${fill}></path>`;
            return svg`<rect x=${left} y=${upper} width=${Math.max(0, right - left)}
              height=${Math.max(0, lower - upper)} fill=${paint} fill-opacity=${fill}></rect>`;
          }) : nothing}
          ${column ? drawn.map((point) => {
            const width = point.end !== undefined && point.end > point.time ? Math.max(1, x(point.end) - x(point.time)) : Math.max(2, 8 / Math.sqrt(drawn.length));
            const baseline = y(0), value = y(point.value!);
            const offset = point.end === undefined ? width / 2 : 0;
            return svg`<rect x=${x(point.time) - offset} y=${Math.min(baseline, value)} width=${width}
                height=${Math.abs(baseline - value)} fill=${paint} rx=${this.profile.rounding ?? 2}><title>${this.#date(point.time)} · ${point.value} ${item.unit}</title></rect>`;
          }) : fragments.map((part) => {
            const points: [number, number][] = part.map((point) => [x(point.time), y(point.value!)]);
            const line = trace(points, style);
            return svg`${fill > 0 && !band && points.length > 1 ? svg`<path d=${`${line}V${TOP + PLOT_H}H${points[0]![0]}Z`} fill=${paint} fill-opacity=${fill}></path>` : nothing}
              ${points.length > 1 ? svg`<path class="trace" d=${line} fill="none" stroke=${color} stroke-width=${this.profile.width ?? preset.width ?? 2}
                style=${glow > 0 ? `filter:drop-shadow(0 0 ${glow / 2}px ${color})` : ""}></path>` :
                svg`<circle cx=${points[0]![0]} cy=${points[0]![1]} r="2.5" fill=${color}></circle>`}`;
          })}
          ${this.profile.endpoints && last ? svg`<circle cx=${x(last.time)} cy=${y(last.value!)} r="4" fill=${color}></circle>` : nothing}
        </g>`;
      })}
      ${this.profile.timeAxis === false ? nothing : svg`<text x=${LEFT} y="185">${this.#date(start)}</text>
        <text x=${W - RIGHT} y="185" text-anchor="end">${this.#date(end)}</text>`}
    </svg>`;
  }

  #bars() {
    const items = this.series.flatMap((item, index) => item.samples.filter(({ value }) => value !== null).slice(-24)
      .map((point) => ({ point, item, index }))).sort((a, b) => b.point.time - a.point.time).slice(0, 24);
    if (!items.length) return nothing;
    let low = 0, high = 0;
    for (const { point } of items) { low = Math.min(low, point.value!); high = Math.max(high, point.value!); }
    const x = (value: number) => position(value, low, high, 158, 468);
    const zero = x(0);
    const height = 20 + items.length * 22;
    return html`<svg class="chart" role="img" aria-label="Barres horizontales des 24 dernières mesures" viewBox=${`0 0 720 ${height}`}>
      ${this.profile.grid === false ? nothing : svg`<line x1=${zero} x2=${zero} y1="8" y2=${height - 8}></line>`}
      ${items.map(({ point, item, index }, i) => {
        const value = x(point.value!);
        const y = 7 + i * 22;
        return svg`<g><title>${item.label} · ${this.#date(point.time)} · ${point.value} ${item.unit}</title>
          ${this.profile.timeAxis === false ? nothing : svg`<text x="0" y=${y + 11}>${this.#date(point.time)}</text>`}
          <rect x=${Math.min(zero, value)} y=${y} width=${Math.abs(zero - value)} height="14" rx=${this.profile.rounding ?? 3} fill=${this.#color(item, index)}></rect>
          <text x="639" y=${y + 11}>${this.#number(point.value!)} ${item.unit}</text></g>`;
      })}
    </svg>`;
  }

  #timeline() {
    const [start, end] = this.range;
    const x = (value: number) => position(Math.min(end, Math.max(start, value)), start, end, 12, 696);
    return html`<svg class="chart" role="img" aria-label="Chronologie des changements d’état" viewBox=${`0 0 720 ${this.series.length * 29 + 22}`}>
      ${this.series.map((item, row) => {
        const states = [...new Set(item.samples.map((sample) => sample.state))];
        return item.samples.map((sample, index) => {
          const next = item.samples[index + 1];
          const position = x(sample.time);
          const width = next ? Math.max(1, x(next.time) - position) : 2;
          const color = sample.state === "unavailable" || sample.state === "unknown" ? "var(--divider-color)" : palettes[states.indexOf(sample.state) % palettes.length]!;
          return svg`<rect x=${position} y=${row * 29 + 3} width=${width} height="20" rx="2" fill=${color}>
            <title>${sample.state} · ${this.#date(sample.time)}${next ? ` – ${this.#date(next.time)}` : ""}</title>
          </rect>`;
        });
      })}
    </svg>`;
  }

  #table() {
    const item = this.series.find((series) => series.id === this.selected) ?? this.series[0];
    if (!item) return nothing;
    const pageSize = 50;
    const maximum = Math.ceil(item.samples.length / pageSize);
    const offset = this.page * pageSize;
    const recent = item.samples.slice(Math.max(0, item.samples.length - offset - pageSize), item.samples.length - offset).reverse();
    return html`<details>
      <summary>Valeurs enregistrées</summary>
      ${this.series.length > 1 ? html`<label>Série <select @change=${(event: Event) => {
        this.selected = (event.target as HTMLSelectElement).value; this.page = 0;
      }}>${this.series.map((series) => html`<option .value=${series.id} ?selected=${series === item}>${series.label}</option>`)}</select></label>` : nothing}
      <div class="table"><table><thead><tr><th scope="col">Date</th><th scope="col">Valeur</th><th scope="col">Bornes enregistrées</th></tr></thead><tbody>
        ${recent.map((point) => html`<tr><td>${this.#date(point.time)}${point.end !== undefined ? ` – ${this.#date(point.end)}` : ""}</td>
          <td>${point.value === null ? point.state ?? "—" : `${this.#number(point.value)} ${item.unit}`}</td>
          <td>${point.min === undefined || point.max === undefined ? "—" : `${this.#number(point.min)} – ${this.#number(point.max)} ${item.unit}`}</td></tr>`)}
      </tbody></table></div>
      ${maximum > 1 ? html`<p><button ?disabled=${!this.page} @click=${() => this.page--}>Plus récentes</button>
        <span>${this.page + 1} / ${maximum}</span><button ?disabled=${this.page + 1 >= maximum} @click=${() => this.page++}>Plus anciennes</button></p>` : nothing}
    </details>`;
  }

  protected render() {
    if (!this.series.length) return nothing;
    const state = this.series[0]?.kind === "state";
    return html`<div class="legend">${this.series.map((item, index) =>
      html`<span style=${`--series:${this.#color(item, index)}`}>${item.label}${item.unit ? ` (${item.unit})` : ""}</span>`)}</div>
      ${state ? this.#timeline() : this.profile.style === "bars" ? this.#bars() : this.#numeric()}
      ${!state && this.profile.style === "band" && !this.series.some(supportsBand) ? html`<p>Bornes min/max absentes pour cette unité. Tracé standard affiché.</p>` : nothing}
      ${this.#table()}`;
  }
}

customElements.define("mha-theme-park-plot", HistoryPlot);
