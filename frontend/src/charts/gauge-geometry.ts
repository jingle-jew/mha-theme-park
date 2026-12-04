export const gaugeStyles = ["ticks", "dial", "ring", "ruler", "liquid", "thermo", "tank", "battery", "pulse", "air", "sun"] as const;
export type GaugeStyle = typeof gaugeStyles[number];
export interface GaugeData {
  value: number;
  min: number;
  max: number;
  unit?: string;
  deviceClass?: string;
  levels?: { level: number; stroke: string }[];
  needle?: boolean;
}

export function gaugeAvailable(style: GaugeStyle, data: GaugeData): boolean {
  if (!Number.isFinite(data.value) || !Number.isFinite(data.min) || !Number.isFinite(data.max) || data.max <= data.min) return false;
  const unit = data.unit?.toLowerCase().trim() ?? "";
  switch (style) {
    case "thermo": return data.deviceClass === "temperature" || ["°c", "°f", "k"].includes(unit);
    case "tank": return ["volume", "volume_storage", "volume_flow_rate", "water"].includes(data.deviceClass ?? "") ||
      ["l", "ml", "gal", "m³", "ft³"].includes(unit);
    case "battery": return data.deviceClass === "battery" && unit === "%";
    case "pulse": return data.deviceClass === "heart_rate" || ["bpm", "beats/min"].includes(unit);
    case "air": return ["aqi", "pm1", "pm25", "pm10", "carbon_dioxide", "carbon_monoxide", "volatile_organic_compounds", "ozone", "nitrogen_dioxide"].includes(data.deviceClass ?? "");
    case "sun": return ["illuminance", "irradiance", "uv_index"].includes(data.deviceClass ?? "") || ["lx", "lux", "w/m²"].includes(unit);
    default: return true;
  }
}

const SVG = "http://www.w3.org/2000/svg";
const muted = "var(--divider-color,#8885)";
const text = "var(--primary-text-color,currentColor)";
type Attrs = Record<string, string | number>;

export function svgElement<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Attrs = {}): SVGElementTagNameMap[K] {
  const element = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, String(value));
  return element;
}

const clamp = (value: number): number => Math.max(0, Math.min(1, value));
const polar = (r: number, turn: number, x = 70, y = 44): [number, number] => [
  x + r * Math.cos(turn), y + r * Math.sin(turn),
];

function arc(r: number, from: number, to: number, x = 70, y = 44): string {
  const first = polar(r, from, x, y);
  const last = polar(r, to, x, y);
  return `M ${first.join(" ")} A ${r} ${r} 0 ${to - from > Math.PI ? 1 : 0} 1 ${last.join(" ")}`;
}

function segment(x1: number, y1: number, x2: number, y2: number, stroke: string, width = 2): SVGLineElement {
  return svgElement("line", { x1, y1, x2, y2, stroke, "stroke-width": width, "stroke-linecap": "round" });
}

function guide(d: string, stroke: string, width: number): SVGPathElement {
  return svgElement("path", { d, fill: "none", stroke, "stroke-width": width, "stroke-linecap": "round" });
}

export function drawGauge(style: GaugeStyle, data: GaugeData, color: string, motion: boolean): SVGSVGElement {
  const svg = svgElement("svg", { viewBox: "0 0 140 77", "aria-hidden": "true", "data-mha-gauge": style });
  const amount = clamp((data.value - data.min) / (data.max - data.min));
  const thresholds = (data.levels ?? [])
    .filter(({ level, stroke }) => Number.isFinite(level) && level >= data.min && level <= data.max && typeof stroke === "string")
    .map(({ level, stroke }) => ({ at: clamp((level - data.min) / (data.max - data.min)), stroke }));
  const fill = (x: number, y: number, width: number, height: number, rx: number, tone = color) =>
    svgElement("rect", { x, y, width, height, rx, fill: tone });
  const bore = (x: number, y: number, width: number, height: number, rx: number) =>
    svgElement("rect", { x, y, width, height, rx, fill: "none", stroke: muted, "stroke-width": 2 });
  const body = svgElement("g", { class: motion ? "mha-gauge-motion" : "mha-gauge-body" });
  svg.append(body);

  if (style === "ticks" || style === "dial" || style === "ring" || style === "air" || style === "sun") {
    const ring = style === "ring";
    const start = Math.PI * (ring ? 0.71 : 1.03);
    const sweep = Math.PI * (ring ? 1.58 : 0.94);
    const radius = ring ? 32 : 37;
    const centerY = ring ? 38 : 45;
    const current = start + amount * sweep;
    const width = style === "air" ? 3 : style === "ticks" ? 2 : 6;
    body.append(guide(arc(radius, start, start + sweep, 70, centerY), muted, width));
    if (amount > 0) body.append(guide(arc(radius, start, current, 70, centerY), color, width));
    if (style === "ticks" || style === "sun" || style === "dial" || style === "air") {
      const count = style === "ticks" ? 20 : style === "sun" ? 12 : 8;
      for (let i = 0; i <= count; i++) {
        const angle = start + sweep * i / count;
        const inner = polar(radius + 5, angle, 70, centerY);
        const outer = polar(radius + (i % 2 === 0 ? 10 : 8), angle, 70, centerY);
        body.append(segment(...inner, ...outer, angle <= current ? color : muted, style === "sun" ? 2.6 : 1.5));
      }
    }
    if (style === "dial" || data.needle) {
      const inner = polar(14, current, 70, centerY);
      const outer = polar(radius + 1, current, 70, centerY);
      body.append(segment(...inner, ...outer, text, 2));
    }
    for (const { at, stroke } of thresholds) {
      const angle = start + sweep * at;
      body.append(segment(...polar(radius - 4, angle, 70, centerY), ...polar(radius + 4, angle, 70, centerY), stroke, 2));
    }
    return svg;
  }

  if (style === "thermo" || style === "tank") {
    const thermo = style === "thermo";
    const left = thermo ? 64 : 46;
    const width = thermo ? 12 : 48;
    const top = 5;
    const bottom = 42;
    body.append(bore(left, top, width, bottom - top, thermo ? 6 : 5));
    body.append(fill(left + 2, bottom - (bottom - top - 2) * amount - 1, width - 4, (bottom - top - 2) * amount, 2));
    if (thermo) body.append(svgElement("circle", { cx: 70, cy: 44, r: 8, fill: color }));
    for (let index = 0; index <= 4; index++) {
      const y = top + (bottom - top) * index / 4;
      body.append(segment(left + width + 4, y, left + width + 9, y, muted, 1.5));
    }
    for (const { at, stroke } of thresholds) {
      const y = bottom - (bottom - top) * at;
      body.append(segment(left - 5, y, left, y, stroke));
    }
    return svg;
  }

  const left = 17;
  const width = 106;
  const baseline = 32;
  if (style === "ruler") {
    body.append(segment(left, baseline, left + width, baseline, muted, 3));
    for (let i = 0; i <= 20; i++) {
      const x = left + width * i / 20;
      body.append(segment(x, baseline - (i % 5 === 0 ? 12 : 6), x, baseline, muted, 1));
    }
    body.append(svgElement("path", { d: `M${left + width * amount - 5} 11h10l-5 8z`, fill: color }));
  } else if (style === "pulse") {
    const waveform = "M17 32H37L44 24L52 40L62 10L72 43L83 27L92 32H123";
    body.append(guide(waveform, muted, 2));
    const trace = guide(waveform, color, 3);
    trace.setAttribute("pathLength", "1");
    trace.setAttribute("stroke-dasharray", `${amount} 1`);
    body.append(trace);
  } else if (style === "battery") {
    body.append(bore(left, 15, width, 28, 4), fill(125, 23, 5, 12, 2, muted));
    body.append(fill(left + 3, 18, (width - 6) * amount, 22, 2));
  } else {
    body.append(bore(left, 15, width, 28, 12));
    const right = left + 3 + (width - 6) * amount;
    if (amount > 0) body.append(svgElement("path", {
      fill: color, d: `M20 39V23 Q${20 + (right - 20) * 0.25} 15 ${20 + (right - 20) * 0.55} 23 T${right} 23V39Z`,
    }));
  }
  for (const { at, stroke } of thresholds) {
    const x = left + width * at;
    body.append(segment(x, 36, x, 43, stroke));
  }
  return svg;
}

export const gaugeMotionStyles = `
  @keyframes mha-gauge-in {from {opacity:.35} to {opacity:1}}
  @media (prefers-reduced-motion:no-preference) {
    .mha-gauge-motion {animation:mha-gauge-in 220ms ease-out}
  }
`;
