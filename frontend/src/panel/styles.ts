import { css } from "lit";

export const panelStyles = css`
  :host{display:block;color:var(--primary-text-color);background:var(--primary-background-color);font-family:var(--paper-font-body1_-_font-family,system-ui,sans-serif);min-width:0}
  *,*::before,*::after{box-sizing:border-box}
  .shell{max-width:1248px;margin-inline:auto;padding:0 clamp(12px,3vw,36px) max(24px,var(--safe-area-inset-bottom,0px))}
  header{display:flex;align-items:center;gap:12px;min-height:64px;border-bottom:1px solid var(--divider-color)}
  header h1{font-size:clamp(1.25rem,2.8vw,1.7rem);line-height:1.12;margin:0;font-weight:650}
  header ha-icon{color:var(--primary-color);--mdc-icon-size:26px}
  ha-menu-button{display:none}
  nav{display:flex;gap:4px;flex-wrap:wrap;border-bottom:1px solid var(--divider-color);padding-block:6px}
  button,input,select,textarea{min-height:40px;border:1px solid var(--divider-color);border-radius:7px;padding:6px 9px;background:var(--ha-card-background,var(--card-background-color));color:var(--primary-text-color);font:inherit;min-width:0;max-width:100%}
  button{cursor:pointer;font-weight:560}button:disabled{cursor:default;opacity:.5}
  button:hover:not(:disabled){border-color:var(--primary-color)}
  button:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible,a:focus-visible{outline:2px solid var(--primary-color);outline-offset:2px}
  nav button{border-color:transparent;background:transparent;padding-inline:12px}
  nav button[aria-current]{background:color-mix(in srgb,var(--primary-color) 15%,var(--primary-background-color));box-shadow:inset 0 -2px var(--primary-color)}
  label{font-weight:550}
  small,.muted{color:var(--secondary-text-color);font-size:.85rem;font-weight:400}
  .error{color:var(--error-color,#b52f3d)}
  .primary{background:color-mix(in srgb,var(--primary-color) 22%,var(--card-background-color));border-color:var(--primary-color);font-weight:650}
  .layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(270px,32%);align-items:start;gap:16px;padding-top:16px}
  .surface{min-width:0;border:1px solid var(--divider-color);border-radius:12px;background:var(--ha-card-background,var(--card-background-color));padding:clamp(12px,2vw,20px)}
  .preview{position:sticky;top:16px;display:grid;gap:12px}
  .preview h2,.surface h2{margin:0;font-size:1.14rem}
  .section-title,.between{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
  .section-title{margin-block:0 12px}
  .form-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr));gap:10px;margin-block:12px}
  .form-grid label{display:grid;gap:4px}
  .description{margin:8px 0 14px;color:var(--secondary-text-color);max-width:62ch}
  .setting{display:grid;grid-template-columns:minmax(112px,1.06fr) minmax(100px,1fr) minmax(34px,auto);align-items:center;gap:8px;padding:10px 0;border-top:1px solid var(--divider-color)}
  .setting-name,.setting-input{display:grid;gap:3px;min-width:0}
  .setting-name small{overflow-wrap:anywhere}
  .setting-input > select,.setting-input textarea{width:100%}
  .setting-input textarea{resize:vertical}
  .setting-input .apply{font-size:.76rem;min-height:29px;width:max-content;max-width:100%;margin-top:2px}
  .input-line{display:flex;align-items:center;gap:5px}
  .input-line input:not(.color){flex:1;width:100%}
  .input-line .color{padding:4px;flex:none;width:32px}
  .reset-one{width:38px;padding-inline:0;align-self:center}
  .setting .check{display:flex;align-items:center;gap:5px}
  .check input{min-height:28px}
  .dashboard-checks{display:grid;gap:3px}
  .actions{display:flex;flex-wrap:wrap;gap:7px;align-items:center}
  .statusbar{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;position:sticky;z-index:1;bottom:0;padding-block:10px;border-top:1px solid var(--divider-color);margin-top:10px;background:var(--ha-card-background,var(--card-background-color))}
  .wide{margin-top:16px}
  .sample{min-width:0;display:grid;grid-template-columns:36px minmax(0,1fr);border:1px solid var(--divider-color);border-radius:10px;overflow:hidden;color:var(--sample-text);background:var(--sample-surface);font-size:.79rem}
  .sample-rail{display:flex;flex-direction:column;align-items:center;gap:14px;padding-block:12px;background:var(--sample-sidebar);border-inline-end:1px solid var(--sample-border)}
  .sample ha-icon{--mdc-icon-size:16px}
  .sample-page{min-width:0;background:var(--sample-page) center/cover}
  .sample-header{display:flex;align-items:center;justify-content:space-between;gap:4px;min-height:38px;padding:6px;color:var(--sample-text);background:var(--sample-header);border-bottom:1px solid var(--sample-border)}
  .sample-tab{display:inline-flex;align-items:center;gap:3px;padding:4px;white-space:nowrap}
  .sample-tab.pills{border-radius:999px;background:color-mix(in srgb,var(--sample-primary) 24%,transparent)}
  .sample-tab.underline{border-bottom:2px solid var(--sample-primary)}
  .sample-card{display:grid;gap:10px;margin:8px;padding:10px;background:var(--sample-card);border:1px solid var(--sample-border);border-radius:var(--sample-radius)}
  .sample-chips,.swatches{display:flex;gap:5px;flex-wrap:wrap}
  .swatches span{width:18px;height:18px;background:var(--sample-primary);border:1px solid var(--sample-border);border-radius:50%}
  .swatches span:nth-child(2){background:var(--sample-accent)}.swatches span:nth-child(3){background:var(--sample-surface)}
  .sample-button,.sample-badge{padding:4px 8px;border-radius:var(--sample-button);background:color-mix(in srgb,var(--sample-primary) 16%,var(--sample-card));border:1px solid var(--sample-border)}
  .sample-badge{background:none}
  .sample-field{padding:6px;border:1px solid var(--sample-border);border-radius:4px;background:var(--sample-card)}
  .sample-field[data-field="soft"],.sample-field[data-field="filled"]{background:color-mix(in srgb,var(--sample-primary) 14%,var(--sample-surface))}
  .sample-field[data-field="outline"]{background:transparent;outline:1px solid var(--sample-border)}
  .gauge-preview{display:grid;justify-items:center;gap:4px}
  .gauge-preview svg{display:block;width:min(100%,250px);height:auto}
  .diag{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:12px 0}
  .diag dt{font-weight:600}.diag dd{margin:0}
  a{color:var(--primary-color)}
  @media(max-width:950px){ha-menu-button{display:block}}
  @media(max-width:700px){
    nav button{padding-inline:7px}.layout{grid-template-columns:1fr}.preview{position:static;order:-1}.preview .sample{max-width:360px}
    .setting{grid-template-columns:minmax(92px,1fr) minmax(99px,1.15fr) 34px;gap:6px}
    .reset-one{width:34px}.actions button{min-height:42px}
  }
`;
