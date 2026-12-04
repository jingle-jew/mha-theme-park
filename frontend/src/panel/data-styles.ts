import { css } from "lit";

export const dataStyles = css`
  :host{display:block;min-width:0}
  .filters,.buttons,.chips{display:flex;align-items:end;flex-wrap:wrap;gap:8px 12px;margin-block:0 12px}
  .filters > label{min-width:9rem;flex:1;display:grid;gap:4px}
  button,input,select{box-sizing:border-box;min-height:42px;border:1px solid var(--divider-color);border-radius:6px;background:var(--card-background-color);color:var(--primary-text-color);font:inherit;padding:6px 9px;max-width:100%}
  button{cursor:pointer}button:disabled{opacity:.55;cursor:default}
  .primary{background:var(--primary-color);color:var(--text-primary-color,#fff);border-color:transparent;font-weight:600}
  button:focus-visible,input:focus-visible,select:focus-visible,a:focus-visible{outline:2px solid var(--primary-color);outline-offset:2px}
  a{color:var(--primary-color)}h2{margin:0 0 8px}h3{margin:0 0 8px}
  .panel{padding:16px;border:1px solid var(--divider-color);border-radius:12px;background:var(--card-background-color);margin-block:12px;min-width:0}
  p{margin-block:8px 12px}.muted{color:var(--secondary-text-color)}
  .error{color:var(--error-color)}
  .spread{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-block:0 12px}
`;

export const periods = [["1", "1 heure"], ["6", "6 heures"], ["24", "24 heures"], ["72", "3 jours"], ["168", "7 jours"]] as const;
export function periodRange(hours: number, end?: number): [number, number] {
  const until = end ?? Date.now();
  return [until - hours * 3600_000, until];
}
