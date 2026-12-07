import { expect, test, type Page } from "@playwright/test";
import { login } from "../lab/provision.mjs";

// Probes run inside the real HA context, not a second copy of the frontend.
type Definition = { id: string; tag: string; props?: Record<string, unknown>; hass?: boolean; markup?: string };
async function mount(page: Page, definitions: Definition[]) {
  await page.locator("mha-theme-park-editor").evaluate(async (editor, defs) => {
    const parent = document.createElement("div");
    parent.id = "native-component-lab";
    Object.assign(parent.style, { position: "fixed", inset: "8px", zIndex: "99999", overflow: "auto", display: "grid", gap: "8px", padding: "16px", background: "var(--primary-background-color)" });
    editor.shadowRoot!.append(parent);
    const hass = (document.querySelector("home-assistant") as any).hass;
    const events: any[] = [];
    (parent as any).events = events;
    for (const def of defs) {
      const el = document.createElement(def.tag) as any;
      el.id = def.id;
      Object.assign(el, def.props ?? {});
      if (def.hass) el.hass = hass;
      if (def.markup) el.innerHTML = def.markup;
      for (const type of ["input", "change", "selected", "value-changed", "expanded-changed", "closed", "click"]) {
        el.addEventListener(type, (ev: any) => events.push({ id: def.id, type, value: el.value, checked: el.checked, detail: ev.detail?.value, trusted: ev.isTrusted }));
      }
      parent.append(el);
    }
    await Promise.all(Array.from(parent.children, (e: any) => e.updateComplete));
  }, definitions);
}
const events = (page: Page) => page.locator("#native-component-lab").evaluate((e: any) => e.events);
const has = async (page: Page, event: Record<string, unknown>) => expect.poll(async () => (await events(page)).some((e: any) => Object.entries(event).every(([key, value]) => JSON.stringify(e[key]) === JSON.stringify(value))), {message:JSON.stringify(event)}).toBe(true);

test.beforeEach(async ({ page }) => {
  const tokens = await login();
  await page.addInitScript(auth => localStorage.setItem("hassTokens", JSON.stringify(auth)), tokens);
  await page.goto("/mha-theme-park");
  await expect(page.locator("mha-theme-park-editor")).toBeVisible();
});

test("native controls: initial silence, real interaction and typed values", async ({ page }) => {
  await mount(page, [
    {id:"name-probe",tag:"ha-input",props:{value:"initial",label:"Name"}},
    {id:"number-probe",tag:"ha-input",props:{type:"number",value:"0",min:0,max:100,step:1}},
    {id:"select-probe",tag:"ha-select",props:{value:"a",options:[{value:"a",label:"Alpha"},{value:"b",label:"Beta"}]}},
    {id:"switch-probe",tag:"ha-switch",props:{checked:false}},
    {id:"check-probe",tag:"ha-checkbox",props:{checked:false}},
    {id:"slider-probe",tag:"ha-slider",props:{value:30,min:0,max:100,step:1}},
    {id:"button-probe",tag:"ha-button",markup:"Apply"},
    {id:"expand-probe",tag:"ha-expansion-panel",props:{header:"Details"},markup:"Content"},
  ]);
  await expect(page.locator("#number-probe input")).toHaveValue("0");
  expect((await events(page)).filter((e: any) => ["input","change","selected","value-changed"].includes(e.type))).toEqual([]);
  await page.locator("#name-probe input").fill("updated");
  await has(page,{id:"name-probe",type:"input",value:"updated"});
  await page.locator("#number-probe input").fill("42");
  await has(page,{id:"number-probe",type:"input",value:"42"});
  await page.locator("#select-probe").click();
  await page.locator("#select-probe ha-dropdown-item").filter({hasText:"Beta"}).click();
  await has(page,{id:"select-probe",type:"selected",detail:"b",value:"a"});
  for (const id of ["switch-probe","check-probe"]) {
    await page.locator("#"+id+" input").press("Space");
    await has(page,{id,type:"change",checked:true});
  }
  await page.locator("#slider-probe").getByRole("slider").press("ArrowRight");
  await has(page,{id:"slider-probe",type:"change",value:31});
  await page.locator("#button-probe").click();
  await has(page,{id:"button-probe",type:"click"});
  await page.locator("#expand-probe #summary").click();
  await has(page,{id:"expand-probe",type:"expanded-changed"});
});

test("HA selector loader and native contextual pickers", async ({ page }) => {
  const specs: [string, Record<string, unknown>, unknown, string][] = [
    ["color_rgb",{},[10,20,30],"ha-input"],
    ["time",{},"12:00:00","ha-time-input"],
    ["text",{multiline:true},"initial","ha-textarea"],
    ["number",{min:0,max:100,mode:"slider"},0,"ha-slider"],
    ["select",{options:["a","b"]},"a","ha-radio-group"],
    ["boolean",{},false,"ha-switch"],
    ["icon",{},"mdi:home","ha-icon-picker"],
    ["entity",{},"sensor.lab_temperature","ha-entity-picker"],
    ["file",{accept:".json"},undefined,"ha-file-upload"],
  ];
  await mount(page, specs.map(([kind, config, value])=>({id:"selector-"+kind,tag:"ha-selector",hass:true,props:{selector:{[kind]:config},value,label:kind}})));
  for (const [kind,,,child] of specs) {
    const selector = page.locator("#selector-"+kind);
    await expect(selector.locator("ha-selector-"+kind)).toHaveCount(1);
    await expect(selector.locator(child).first()).toBeAttached();
  }
  await page.locator("#selector-color_rgb input[type=color]").fill("#446688");
  await has(page,{id:"selector-color_rgb",type:"value-changed",detail:[68,102,136]});
  await page.locator("#selector-text textarea").fill("line one\nline two");
  await has(page,{id:"selector-text",type:"value-changed",detail:"line one\nline two"});
  // File input rendering only: no upload or mutation of HA files.
});

test("HA dialog close contract and direct route availability", async ({ page }) => {
  await mount(page, [
    {id:"dialog-probe",tag:"ha-dialog",props:{open:false,headerTitle:"Native lab"},markup:"<div id=dialog-content>Dialog content</div>"},
  ]);
  const dialog = page.locator("#dialog-probe");
  await dialog.evaluate(async (e:any)=>{e.open=true; await e.updateComplete;});
  await expect(page.locator("#dialog-content")).toBeVisible();
  await page.keyboard.press("Escape");
  await has(page,{id:"dialog-probe",type:"closed"});
  await dialog.evaluate((e:any)=>{e.open=false;});
  await page.goto("/mha-theme-park/charts");
  await expect(page.locator("mha-theme-park-editor")).toBeVisible();
  await expect(page).toHaveURL(/\/mha-theme-park\/charts$/);
});
