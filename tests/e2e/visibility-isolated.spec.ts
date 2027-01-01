import { gaugesAvailable } from "../../frontend/src/modules/availability";
import {test,expect,type Page} from "@playwright/test";
import {createServer,type ViteDevServer} from "vite";
import type {AddressInfo} from "node:net";
import type {Entries} from "../../frontend/src/registry";

declare global {
  interface Window {
    visibilityLab:{dashboard:()=>void;language:(language:string)=>void;navigate:(id:string)=>void;read:()=>{revision:number;entries:Entries};seed:(entries:Entries)=>void};
  }
}
let server:ViteDevServer,url:string;
test.beforeAll(async()=>{
  server=await createServer({
    configFile:false,
    // The first card-effects render also imports the calendar adapters. Prebundle
    // their lazy Lit directive before the fixture replaces its URL with an editor route.
    optimizeDeps:{include:["lit/directives/repeat.js"]},
    server:{host:"127.0.0.1",port:0,strictPort:true},
    logLevel:"error",
  });
  await server.listen();
  url="http://127.0.0.1:"+(server.httpServer!.address() as AddressInfo).port+"/tests/lab/visibility.html";
});
test.afterAll(async()=>{await server?.close();});
test.beforeEach(()=>{test.setTimeout(90000);});
const setting=(page:Page,key:string)=>page.locator('mha-theme-park-editor [data-setting="'+key+'"]');
const control=(page:Page,key:string)=>page.locator('mha-theme-park-editor [id="'+key+'"]');
const read=(page:Page)=>page.evaluate(()=>window.visibilityLab.read().entries);
const navigate=(page:Page,id:string)=>page.evaluate(id=>window.visibilityLab.navigate(id),id);
const choose=(page:Page,key:string,value:string)=>control(page,key).selectOption(value);
for(const native of [false,true])test("rounded preview tiles share one clipping and selection surface ("+(native?"native parts":"fallback")+")",async({page},info)=>{
  await page.goto(url+"?page=screensaver"+(native?"&nativePresets=1":""));
  await expect(control(page,"module-suspension")).toBeVisible({timeout:30000});
  await page.evaluate(()=>document.documentElement.style.setProperty("--ha-button-border-radius","28px"));
  for(const module of ["screensaver","charts",...(gaugesAvailable?["gauges"]:[]),"palette"]){
    await navigate(page,module);
    const toggle=control(page,"module-suspension");
    if(!(await toggle.isChecked()))await toggle.check();
    const tiles=page.locator("mha-theme-park-editor "+(native?"ha-button.preset":"button.preset"));
    const tile=tiles.nth(1);
    const base=native?tile.locator('[part~="base"]'):tile;
    await expect(base).toBeVisible();
    await base.click();
    await expect(tile).toHaveAttribute(native?"data-selected":"aria-pressed","true");
    const primary=await tile.evaluate(el=>{const probe=document.createElement("span");probe.style.color="var(--primary-color)";el.append(probe);const color=getComputedStyle(probe).color;probe.remove();return color;});
    for(const radius of [0,16,28,80]){
      await page.evaluate(r=>document.documentElement.style.setProperty("--ha-button-border-radius",r+"px"),radius);
      await expect(base).toHaveCSS("border-top-left-radius",radius+"px");
      await expect(base).toHaveCSS("border-top-width","2px");
      await expect(base).toHaveCSS("border-top-style","solid");
      await expect(base).toHaveCSS("border-top-color",primary);
      await expect(base).toHaveCSS("overflow","hidden");
    }
    await page.evaluate(()=>document.documentElement.style.setProperty("--ha-button-border-radius","28px"));
    await (native?tiles.first().locator('[part~="base"]'):tiles.first()).focus();
    await page.keyboard.press("Tab");
    await expect(base).toBeFocused();
    await expect(base).toHaveCSS("outline-style","solid");
    await expect(base).toHaveCSS("outline-width","2px");
    await expect(base).toHaveCSS("outline-offset","2px");
    await tile.screenshot({path:info.outputPath(module+"-rounded.png")});
  }
});
test("suspended module only shows the switch; background preferences survive mode changes and suspension",async({page})=>{
  await page.goto(url+"?page=background");
  const module=control(page,"module-suspension");
  await expect(module).toBeVisible({timeout:30000});
  await expect(setting(page,"background.kind")).toHaveCount(0);
  await module.check();
  await expect(setting(page,"background.kind")).toBeVisible();
  await choose(page,"background.kind","image");
  await expect(setting(page,"background.image")).toBeVisible();
  await expect(setting(page,"background.color")).toHaveCount(0);
  await expect(setting(page,"background.end")).toHaveCount(0);
  const picker=page.locator("mha-image-upload");
  await picker.getByText("Utiliser une URL à la place",{exact:true}).click();
  await picker.getByRole("textbox",{name:"URL de l’image"}).fill("/local/photo.jpg");
  await picker.getByRole("textbox",{name:"URL de l’image"}).press("Tab");
  await expect.poll(async()=> (await read(page))["background.image"]?.value).toBe("/local/photo.jpg");
  await choose(page,"background.kind","solid");
  await expect(setting(page,"background.image")).toHaveCount(0);
  await expect(setting(page,"background.color")).toBeVisible();
  await choose(page,"background.kind","gradient");
  await expect(setting(page,"background.end")).toBeVisible();
  await expect(setting(page,"background.angle")).toBeVisible();
  await choose(page,"background.kind","image");
  await expect(picker).toHaveJSProperty("value","/local/photo.jpg");
  await module.uncheck();
  await expect(setting(page,"background.kind")).toHaveCount(0);
  await expect(page.locator("mha-theme-park-editor [data-preview]")).toHaveCount(0);
  await module.check();
  await expect(picker).toHaveJSProperty("value","/local/photo.jpg");
  await expect.poll(async()=> (await read(page))["background.image"]?.value).toBe("/local/photo.jpg");
});
test("background modes keep separate types and inherit the existing shared settings",async({page})=>{
  await page.goto(url+"?page=background");
  await expect(control(page,"module-suspension")).toBeVisible({timeout:30000});
  await control(page,"module-suspension").check();
  await choose(page,"background.kind","solid");
  await choose(page,"background-mode","dark");
  await choose(page,"background.kind@dark","image");
  await expect(setting(page,"background.image@dark")).toBeVisible();
  await choose(page,"background-mode","light");
  await expect(setting(page,"background.color@light")).toBeVisible();
  await expect(setting(page,"background.image@light")).toHaveCount(0);
  await expect.poll(async()=> (await read(page))["background.kind@dark"]?.value).toBe("image");
  expect((await read(page))["background.kind"]?.value).toBe("solid");
  await choose(page,"background-mode","dark");
  await expect(control(page,"background.kind@dark")).toHaveValue("image");
});
test("clock and artistic background control saver visibility without deleting preferences",async({page})=>{
  await page.goto(url);
  await expect(control(page,"module-suspension")).toBeVisible({timeout:30000});
  await control(page,"module-suspension").check();
  await expect(setting(page,"screensaver.clock")).toBeVisible();
  await expect(control(page,"screensaver.clockAnimated")).toBeChecked();
  await control(page,"screensaver.clockAnimated").uncheck();
  await expect.poll(async()=> (await read(page))["screensaver.clockAnimated"]?.value).toBe(false);
  await choose(page,"screensaver.backgroundMode","image");
  await expect(setting(page,"screensaver.image")).toBeVisible();
  await expect(setting(page,"screensaver.color")).toHaveCount(0);
  await choose(page,"screensaver.backgroundMode","original");
  await expect(setting(page,"screensaver.backgroundMode")).toBeVisible();
  await expect(setting(page,"screensaver.image")).toHaveCount(0);
  await expect(setting(page,"screensaver.backgroundTransparency")).toBeVisible();
  await expect(setting(page,"screensaver.blur")).toBeVisible();
  const background=page.locator('mha-theme-park-editor section[aria-label="Arrière-plan"]');
  await expect(background.locator("[data-setting]").last()).toHaveAttribute("data-setting","screensaver.dim");
  const order=await background.locator("[data-setting]").evaluateAll(els=>els.map(el=>el.getAttribute("data-setting")));
  expect(order.slice(-3)).toEqual(["screensaver.backgroundTransparency","screensaver.blur","screensaver.dim"]);
  const sections=page.locator("mha-theme-park-editor .settings-column > .saver-settings-section");
  expect(await sections.evaluateAll(els=>els.map(el=>el.getAttribute("aria-label")))).toEqual(["Généraux","Cadrans","Arrière-plan","Infos"]);
  await expect(page.locator('mha-theme-park-editor section[aria-label="Infos"] [data-setting="screensaver.clockWeather"]')).toBeVisible();
  const activation=page.locator('mha-theme-park-editor section[aria-label="Généraux"]');
  await expect(activation.locator('[data-setting="screensaver.clockOled"]')).toBeVisible();
  await expect(activation.locator('[data-setting="screensaver.delay"]')).toBeVisible();
  await control(page,"screensaver.clockWeather").check();
  await expect(setting(page,"screensaver.clockWeatherEntity")).toBeVisible();
  await expect(setting(page,"screensaver.clockWeatherEntity").locator('[slot="heading"]')).toHaveCount(0);
  await expect(setting(page,"screensaver.clockWeatherEntity").locator("label")).toHaveCount(1);
  await expect(control(page,"screensaver.clockWeatherEntity")).toHaveAttribute("aria-label","Entité météo");
  await control(page,"screensaver.clock").uncheck();
  await expect(setting(page,"screensaver.clockAnimated")).toHaveCount(0);
  await expect(setting(page,"screensaver.clockWeatherEntity")).toHaveCount(0);
  await expect(page.locator(".clock-gallery")).toHaveCount(0);
  await expect(page.locator('mha-theme-park-editor section[aria-label="Infos"]')).toHaveCount(0);
  await expect(activation.locator('[data-setting="screensaver.clockOled"]')).toHaveCount(0);
  await expect(activation.locator('[data-setting="screensaver.delay"]')).toBeVisible();
  await expect(setting(page,"screensaver.color")).toBeVisible();
  await control(page,"screensaver.clock").check();
  await expect(control(page,"screensaver.clockAnimated")).not.toBeChecked();
  await expect(setting(page,"screensaver.backgroundMode")).toBeVisible();
  await expect(setting(page,"screensaver.clockWeatherEntity")).toBeVisible();
  await choose(page,"screensaver.backgroundMode","image");
  await expect(setting(page,"screensaver.image")).toBeVisible();
  await expect.poll(async()=> (await read(page))["screensaver.backgroundMode"]?.value).toBe("image");
  await choose(page,"screensaver.backgroundMode","solid");
  await expect(setting(page,"screensaver.blur")).toBeVisible();
  await choose(page,"screensaver.backgroundMode","gradient");
  await expect(setting(page,"screensaver.gradientSource")).toBeVisible();
  await expect(setting(page,"screensaver.color")).toHaveCount(0);
  await choose(page,"screensaver.gradientSource","custom");
  await expect(setting(page,"screensaver.end")).toBeVisible();
  await choose(page,"screensaver.clockColorSource","mha");
  await expect(setting(page,"screensaver.clockColor")).toHaveCount(0);
  await choose(page,"screensaver.clockColorSource","custom");
  await expect(setting(page,"screensaver.clockColor")).toBeVisible();
});
test("weather native picker has a single integrated label and preserves the selected entity",async({page})=>{
  await page.goto(url+"?nativeWeather=1");
  await expect(control(page,"module-suspension")).toBeVisible({timeout:30000});
  await control(page,"module-suspension").check();
  await control(page,"screensaver.clockWeather").check();
  const row=setting(page,"screensaver.clockWeatherEntity"),selector=control(page,"screensaver.clockWeatherEntity");
  await expect(selector).toBeVisible();
  const generic=row.locator("ha-generic-picker");
  await expect(generic).toHaveJSProperty("useTopLabel",false);
  await expect(row.locator('[slot="heading"], label')).toHaveCount(0);
  await expect(generic.getByRole("button",{name:"Entité météo"})).toBeVisible();
  await selector.evaluate(el=>el.dispatchEvent(new CustomEvent("value-changed",{detail:{value:"weather.gatineau"},bubbles:true,composed:true})));
  await expect.poll(async()=>(await read(page))["screensaver.clockWeatherEntity"]?.value).toBe("weather.gatineau");
  await expect(generic.locator('[slot="overline"]')).toHaveText("Entité météo");
  await expect(generic.getByRole("button",{name:"Entité météo"})).toContainText("weather.gatineau");
  await control(page,"screensaver.clockWeather").uncheck();
  await expect(row).toHaveCount(0);
  await control(page,"screensaver.clockWeather").check();
  await expect(row.locator("ha-generic-picker")).toHaveJSProperty("useTopLabel",false);
  await expect(row.locator('[slot="overline"]')).toHaveText("Entité météo");
  await expect(control(page,"screensaver.clockWeatherEntity")).toHaveJSProperty("value","weather.gatineau");
});
test("combined modules suspend independently and chart aggregation remains reachable",async({page})=>{
  await page.goto(url+"?page=header");
  await expect(control(page,"module-suspension")).toBeVisible({timeout:30000});
  await control(page,"module-suspension").check();
  await expect(setting(page,"header.sameAsPage")).toBeVisible();
  await expect(setting(page,"tabs.style")).toHaveCount(0);
  await control(page,"tabs-module-suspension").check();
  await choose(page,"tabs.style","hidden");
  await expect(setting(page,"tabs.content")).toHaveCount(0);
  await control(page,"module-suspension").uncheck();
  await expect(setting(page,"header.sameAsPage")).toHaveCount(0);
  await expect(setting(page,"tabs.style")).toBeVisible();
  await navigate(page,"charts");
  await control(page,"module-suspension").check();
  await expect(setting(page,"charts.barMethod")).toBeVisible();
  await choose(page,"charts.barInterval","none");
  await expect(setting(page,"charts.barMethod")).toHaveCount(0);
  await choose(page,"charts.barInterval","auto");
  await expect(setting(page,"charts.barMethod")).toBeVisible();
});

test("HA language switches the complete editor without changing preferences",async({page})=>{
  await page.goto(url+"?page=charts&lang=en-US");
  await expect(control(page,"module-suspension")).toBeVisible({timeout:30000});
  await control(page,"module-suspension").check();
  await expect(setting(page,"charts.grid").locator('[slot="heading"]')).toHaveText("Grid");
  await expect(setting(page,"charts.smooth").locator('[slot="heading"]')).toHaveText("Smooth curve");
  await expect(page.locator("mha-theme-park-editor h1")).toHaveText("Charts");
  await expect.poll(async()=> (await read(page))["module.charts.suspended"]?.value).toBe(false);
  const before=await read(page);
  await page.evaluate(()=>window.visibilityLab.language("fr-CA"));
  await expect(page.locator("mha-theme-park-editor h1")).toHaveText("Graphiques");
  await expect(setting(page,"charts.grid").locator('[slot="heading"]')).toHaveText("Quadrillage");
  await expect(setting(page,"charts.smooth").locator('[slot="heading"]')).toHaveText("Courbe lissée");
  await expect(control(page,"module-suspension")).toBeChecked();
  expect(await read(page)).toEqual(before);
  await page.evaluate(()=>window.visibilityLab.language("de-DE"));
  await expect(page.locator("mha-theme-park-editor h1")).toHaveText("Charts");
  await expect(setting(page,"charts.grid").locator('[slot="heading"]')).toHaveText("Grid");
  expect(await read(page)).toEqual(before);
  await navigate(page,"home");
  await expect(page.locator('mha-theme-park-editor [data-mha-page="screensaver"]')).toContainText("Screensaver");
  await expect(page.locator('mha-theme-park-editor [data-mha-page="sidebar"]')).toContainText("Sidebar");
  await page.evaluate(()=>window.visibilityLab.language("fr-FR"));
  await expect(page.locator('mha-theme-park-editor [data-mha-page="screensaver"]')).toContainText("Écran de veille");
  await expect(page.locator('mha-theme-park-editor [data-mha-page="sidebar"]')).toContainText("Barre latérale");
  await navigate(page,"palette");
  await control(page,"module-suspension").check();
  await expect(page.locator("mha-theme-park-editor h1")).toHaveText("Palette");
  await expect(setting(page,"palette.primary").locator('[slot="heading"]')).toHaveText("Couleur primaire");
  await page.evaluate(()=>window.visibilityLab.language("en-GB"));
  await expect(setting(page,"palette.primary").locator('[slot="heading"]')).toHaveText("Primary color");
});

test("custom palette generator stays open and saved palettes persist, rename, reset and delete",async({page})=>{
  const address=url+"?page=palette&lang=en";
  await page.goto(address);
  const editor=page.locator("mha-theme-park-editor");
  const generator=editor.locator(".palette-generator");
  const tiles=editor.locator(".palette-preset");
  const saved=editor.locator("[data-saved-palette]");
  await expect(control(page,"module-suspension")).toBeVisible({timeout:30000});
  await control(page,"module-suspension").check();
  await expect(generator.getByRole("heading",{name:"Create from a color"})).toBeVisible();
  await expect(generator.locator("details,ha-expansion-panel")).toHaveCount(0);
  await expect(tiles).toHaveCount(4);
  await expect(generator.getByRole("button",{name:"Save",exact:true})).toHaveCount(0);
  await control(page,"palette-seed").click();
  await editor.locator("#advanced-color-hue").fill("315");
  await editor.getByRole("button",{name:"Apply",exact:true}).click();
  await generator.getByRole("button",{name:"Generate palette"}).click();
  await expect(generator.getByRole("button",{name:"Save",exact:true})).toBeVisible();
  await generator.getByRole("button",{name:"Save",exact:true}).click();
  const naming=editor.getByRole("region",{name:"Save palette"});
  const nameField=naming.getByRole("textbox",{name:"Palette name"});
  await expect(nameField).toHaveValue("Palette 1");
  await expect(nameField).toBeFocused();
  expect(await nameField.evaluate((el:HTMLInputElement)=>[el.selectionStart,el.selectionEnd])).toEqual([0,9]);
  await expect(tiles).toHaveCount(4);
  await naming.getByRole("button",{name:"Cancel",exact:true}).click();
  await expect(tiles).toHaveCount(4);
  await generator.getByRole("button",{name:"Save",exact:true}).click();
  await nameField.fill("   ");
  await expect(naming.getByRole("button",{name:"Save",exact:true})).toBeDisabled();
  await nameField.fill("Aurora");
  await naming.getByRole("button",{name:"Save",exact:true}).click();
  await expect(tiles).toHaveCount(5);
  await expect(saved.locator(".preset-name")).toHaveText("Aurora");
  await expect(saved.locator(".preset")).toHaveAttribute("aria-pressed","true");
  await expect(generator.getByRole("button",{name:"Save",exact:true})).toHaveCount(0);
  await expect.poll(async()=> (await read(page))["palette.primary@light"]?.value).toBeTruthy();
  const colors=await read(page);
  await generator.getByRole("button",{name:"Generate palette"}).click();
  await expect(generator.getByText("This palette is already saved.")).toBeVisible();
  await expect(tiles).toHaveCount(5);
  const manage=saved.getByRole("button",{name:"Manage palette Aurora"});
  await page.evaluate(()=>document.documentElement.style.setProperty("--ha-button-border-radius","6px"));
  await expect(manage).toHaveCSS("border-top-left-radius","6px");
  await expect(manage).toHaveCSS("height","28px");
  await page.evaluate(()=>document.documentElement.style.setProperty("--ha-button-border-radius","20px"));
  await expect(manage).toHaveCSS("border-top-left-radius","14px");
  await manage.click();
  await control(page,"saved-palette-name").fill("Northern Lights");
  await editor.getByRole("button",{name:"Save",exact:true}).click();
  await expect(saved.locator(".preset-name")).toHaveText("Northern Lights");
  await page.goto(address);
  await expect(tiles).toHaveCount(5);
  await expect(saved.locator(".preset-name")).toHaveText("Northern Lights");
  await editor.getByRole("button",{name:"Reset palette",exact:true}).click();
  await editor.getByRole("button",{name:"Confirm",exact:true}).click();
  await expect.poll(async()=> (await read(page))["palette.primary@light"]).toBeUndefined();
  await expect(saved).toHaveCount(1);
  await saved.locator(".preset").click();
  await expect.poll(async()=> (await read(page))["palette.primary@light"]?.value).toBe(colors["palette.primary@light"]?.value);
  await expect.poll(async()=> (await read(page))["palette.primary@dark"]?.value).toBe(colors["palette.primary@dark"]?.value);
  await page.evaluate(()=>window.visibilityLab.language("fr-CA"));
  await expect(generator.getByRole("heading",{name:"Créer à partir d’une couleur"})).toBeVisible();
  await expect(saved.locator(".preset-name")).toHaveText("Northern Lights");
  await saved.getByRole("button",{name:"Gérer la palette Northern Lights"}).click();
  await editor.getByRole("button",{name:"Supprimer la palette",exact:true}).click();
  await editor.getByRole("button",{name:"Confirmer",exact:true}).click();
  await expect(saved).toHaveCount(0);
  await expect(tiles).toHaveCount(4);
  expect((await read(page))["palette.primary@light"]?.value).toBe(colors["palette.primary@light"]?.value);
  await page.goto(address);
  await expect(tiles).toHaveCount(4);
});

test("color preview is a native color input synchronized with RGB sliders and alpha",async({page})=>{
  await page.goto(url+"?page=palette&lang=en");
  await expect(control(page,"module-suspension")).toBeVisible({timeout:30000});
  await control(page,"module-suspension").check();
  const editor=page.locator("mha-theme-park-editor");
  const picker=editor.locator(".color-sample input[type=color]");
  const slider=editor.locator("mha-color-sliders");
  await control(page,"palette-seed").click();
  await expect(picker).toHaveValue("#6d8e7a");
  await picker.fill("#ca307e");
  await expect.poll(()=>slider.evaluate((el:any)=>Array.from(el.rgb))).toEqual([202,48,126]);
  await expect(editor.locator(".color-sample > span")).toHaveCSS("background-color","rgb(202, 48, 126)");
  await expect(slider.locator("#advanced-color-alpha")).toHaveCount(0);
  await slider.locator("#advanced-color-hue").fill("180");
  await expect(picker).not.toHaveValue("#ca307e");
  await editor.getByRole("button",{name:"Cancel",exact:true}).click();
  await control(page,"palette-seed").click();
  await expect(picker).toHaveValue("#6d8e7a");
  await editor.getByRole("button",{name:"Cancel",exact:true}).click();
  await setting(page,"palette.primary").locator(".visual-color-swatch").click();
  await slider.locator("#advanced-color-alpha").fill("40");
  await picker.fill("#123456");
  await expect.poll(()=>slider.evaluate((el:any)=>({rgb:Array.from(el.rgb),alpha:el.alpha}))).toEqual({rgb:[18,52,86],alpha:102});
  await expect(editor.locator(".color-sample > span")).toHaveCSS("background-color","rgba(18, 52, 86, 0.4)");
  await editor.getByRole("button",{name:"Apply",exact:true}).click();
  await expect.poll(async()=> (await read(page))["palette.primary"]?.value).toBe("#12345666");
});

test("chart color dialog can return to the active palette without resetting chart styles",async({page})=>{
  await page.goto(url+"?page=charts&lang=en");
  await expect(control(page,"module-suspension")).toBeVisible({timeout:30000});
  await control(page,"module-suspension").check();
  await control(page,"charts.color").click();
  const editor=page.locator("mha-theme-park-editor");
  await editor.locator("#native-color-picker").fill("#bb3344");
  await editor.getByRole("button",{name:"Apply",exact:true}).click();
  await expect.poll(async()=>(await read(page))["charts.color"]?.value).toBe("#bb3344");
  await control(page,"charts.color").click();
  await editor.getByRole("button",{name:"Follow palette",exact:true}).click();
  await expect.poll(async()=>(await read(page))["charts.color"]).toBeUndefined();
  await expect(control(page,"module-suspension")).toBeChecked();
});

test("active charts use deterministic controls and reset to defaults without disabling",async({page})=>{
  await page.goto(url+"?page=charts&lang=en");
  const enabled=control(page,"module-suspension");
  await expect(enabled).toBeVisible({timeout:30000});
  await enabled.check();
  for(const key of ["grid","axisX","axisY","tooltip"])await expect(control(page,"charts."+key)).toBeChecked();
  for(const key of ["points","smooth"])await expect(control(page,"charts."+key)).not.toBeChecked();
  for(const key of ["grid","axisX","axisY","tooltip","points","smooth"])await expect(setting(page,"charts."+key)).toHaveAttribute("data-control-type","boolean");
  await expect(setting(page,"charts.lineWidth").locator("output")).toHaveText("1.5");
  await expect(setting(page,"charts.fill").locator("output")).toHaveText("0 %");
  await expect(control(page,"charts.barInterval").locator("option:checked")).toHaveText("Automatic");
  await expect(control(page,"charts.barMethod").locator("option:checked")).toHaveText("Mean");
  await expect(page.locator("mha-theme-park-editor [data-inheritance=unknown]")).toHaveCount(0);
  await expect.poll(async()=>await read(page)).toEqual({"module.charts.suspended":{value:false,apply:"frontend"}});
  await control(page,"charts.grid").uncheck();
  await control(page,"charts.points").check();
  await expect.poll(async()=>(await read(page))["charts.points"]?.value).toBe(true);
  await page.getByRole("button",{name:"Filled",exact:true}).click();
  await expect(setting(page,"charts.fill").locator("output")).toHaveText("24 %");
  await page.getByRole("button",{name:"Reset this module",exact:true}).click();
  await page.getByRole("button",{name:"Confirm",exact:true}).click();
  await expect(enabled).toBeChecked();
  await expect(control(page,"charts.grid")).toBeChecked();
  await expect(control(page,"charts.points")).not.toBeChecked();
  await expect(setting(page,"charts.fill").locator("output")).toHaveText("0 %");
  await expect.poll(async()=>await read(page)).toEqual({"module.charts.suspended":{value:false,apply:"frontend"}});
  await enabled.uncheck();
  await expect(setting(page,"charts.grid")).toHaveCount(0);
});

test("gauge family styles and manual exceptions are independently saved and rendered",async({page})=>{
 test.skip(!gaugesAvailable,"Gauge module is experimental on dev");
 await page.goto(url+"?page=gauges&lang=en");
 await expect(control(page,"module-suspension")).toBeVisible({timeout:30000});
 await control(page,"module-suspension").check();
 const editor=page.locator("mha-theme-park-editor");
 await expect(control(page,"gauge-family")).toHaveValue("temperature");
 for(const key of ["gauge-family","gauge-exception-family"]){
  await expect(control(page,key).locator("option")).toHaveText(["Battery","Temperature","Generic"]);
 }
 await control(page,"gauge-default").selectOption("auto-horizontal");
 const preview=editor.locator(".visual-live .gauge-sample");
 await expect(preview).toHaveAttribute("data-gauge-style","thermometer");
 await control(page,"gauge-family").selectOption("generic");
 await expect(preview).toHaveAttribute("data-gauge-style","linear");
 await editor.getByRole("button",{name:"Graduated dial",exact:true}).click();
 await expect(preview).toHaveAttribute("data-gauge-style","graduated");
 await editor.getByRole("button",{name:"Use automatic style",exact:true}).click();
 await expect(preview).toHaveAttribute("data-gauge-style","linear");
 await control(page,"gauge-family").selectOption("temperature");
 await editor.getByRole("button",{name:"Thermometer",exact:true}).click();
 await expect(editor.locator(".visual-live .gauge-sample")).toHaveAttribute("data-gauge-style","thermometer");
 await control(page,"gauge-family").selectOption("generic");
 await editor.getByRole("button",{name:"Graduated dial",exact:true}).click();
 await expect(editor.locator(".visual-live .gauge-sample")).toHaveAttribute("data-gauge-style","graduated");
 await control(page,"gauge-exception-entity").selectOption("sensor.fuel_level");
 await control(page,"gauge-exception-family").selectOption("generic");
 await editor.getByRole("button",{name:"Add exception",exact:true}).click();
 await expect.poll(async()=>(await read(page))["gauges.exceptions"]?.value).toEqual({"sensor.fuel_level":"generic"});
 expect((await read(page))["gauges.style.temperature"]?.value).toBe("thermometer");
 expect((await read(page))["gauges.style.generic"]?.value).toBe("graduated");
 await control(page,"gauge-family").selectOption("temperature");
 await expect(editor.locator(".visual-live .gauge-sample")).toHaveAttribute("data-gauge-style","thermometer");
 await page.evaluate(()=>window.visibilityLab.language("fr-CA"));
 await expect(editor.getByRole("button",{name:"Thermomètre",exact:true})).toBeVisible();
 await editor.getByRole("button",{name:"Supprimer l’exception",exact:true}).click();
 await expect.poll(async()=>(await read(page))["gauges.exceptions"]).toBeUndefined();
 await control(page,"module-suspension").uncheck();
 await expect(control(page,"gauge-family")).toHaveCount(0);
});

for(const native of [false,true])test("transfer and diagnostics use right-aligned card actions ("+(native?"native":"fallback")+")",async({page})=>{
 await page.goto(url+"?page=transfer&lang=en"+(native?"&nativePresets=1":""));
 const editor=page.locator("mha-theme-park-editor");
 await expect(editor.getByRole("button",{name:"Validate preset",exact:true})).toBeVisible({timeout:30000});
 const rows=editor.locator(".native-transfer :is(.transfer-inline-actions,.mha-card-actions)");
 const checkRows=async()=>{
  for(const row of await rows.all()){
   await expect(row).toHaveCSS("display","flex");
   await expect(row).toHaveCSS("justify-content",/^(flex|flow)-end$/);
   const box=await row.boundingBox();
   const last=await row.locator(":scope > :is(button,ha-button)").last().boundingBox();
   const padding=await row.evaluate(e=>parseFloat(getComputedStyle(e).paddingRight));
   expect(Math.abs(box!.x+box!.width-padding-last!.x-last!.width)).toBeLessThan(2);
  }
 };
 await expect(rows).toHaveCount(4);
 for(const width of [1280,390]){
  await page.setViewportSize({width,height:800});
  await checkRows();
 }
 const exportFooter=editor.locator(".native-transfer .mha-card-actions").first();
 await expect(exportFooter.locator(":scope > :is(button,ha-button)").first()).toHaveText("Export YAML");
 await expect(exportFooter.locator(":scope > :is(button,ha-button)").last()).toHaveText("Export JSON preset");
 await editor.getByRole("button",{name:"None",exact:true}).click();
 await expect(control(page,"export-module-charts")).not.toBeChecked();
 await editor.getByRole("button",{name:"Select all",exact:true}).click();
 await expect(control(page,"export-module-charts")).toBeChecked();
 await navigate(page,"diagnostic");
 const footer=editor.locator(".mha-card-actions");
 await expect(footer).toHaveCount(1);
 await expect(footer).toHaveCSS("display","flex");
 await expect(footer).toHaveCSS("justify-content",/^(flex|flow)-end$/);
 await expect(footer.locator(":scope > :is(button,ha-button)")).toHaveCount(3);
 await expect(footer.locator(":scope > :is(button,ha-button)").last()).toHaveText("Reset this device");
});

test("contextual demos replace the dashboard mockup and never store demonstration values",async({page})=>{
  await page.goto(url+"?page=cards&lang=en");
  await page.waitForFunction(()=>!!window.visibilityLab);
  const editor=page.locator("mha-theme-park-editor");
  const enable=async(id:string)=>{
    await navigate(page,id);
    const toggle=control(page,"module-suspension");
    await expect(toggle).toBeVisible();
    if(!(await toggle.isChecked()))await toggle.check();
  };
  await enable("cards");
  const demo=editor.locator('[data-preview="cards"]');
  await expect(demo.locator(".demo-card")).toHaveCount(2);
  const before=await read(page);
  await control(page,"demo-tile-slider").fill("35");
  await expect(demo).toContainText("35 %");
  expect(await read(page)).toEqual(before);
  await control(page,"cards.opacity").fill("50");
  await expect.poll(async()=> (await read(page))["cards.opacity"]?.value).toBe(50);
  await expect(demo.locator(".demo-card").first()).toHaveCSS("background-color",/color\(srgb .*\/ 0.5\)|rgba\(.*0.5\)/);
  await enable("shapes");
  await expect(editor.locator(".shape-sample")).toBeVisible();
  await expect(editor.locator('[data-preview="controls"]')).toBeVisible();
  const controlBefore=await read(page);
  await control(page,"demo-control-input").fill("Local demo only");
  await control(page,"demo-control-slider").fill("20");
  await editor.locator('[data-preview="controls"]').getByRole("button",{name:"Button",exact:true}).click();
  expect(await read(page)).toEqual(controlBefore);
  await editor.getByRole("button",{name:"Test a dialog",exact:true}).click();
  await expect(editor.locator('[data-preview="dialog"]')).toBeVisible();
  await editor.getByRole("button",{name:"Close",exact:true}).click();
  await expect(editor.locator('[data-preview="dialog"]')).toHaveCount(0);
  for(const [id,selector] of [["palette","palette"],["background","background"],["charts","charts"],...(gaugesAvailable?[["gauges","gauges"]]:[])]){
    await enable(id!);
    await expect(editor.locator(`[data-preview="${selector}"]`)).toHaveCount(1);
  }
  for(const id of ["sidebar","header","tabs","global","animations","advanced"]){
    await enable(id);
    await expect(editor.locator("[data-preview],.sample-stage,.preview")).toHaveCount(0);
  }
  await enable("screensaver");
  await expect(editor.locator(".clock-catalog")).toBeVisible();
  await expect(editor.getByRole("button",{name:"Screensaver preview",exact:true})).toBeVisible();
  for(const width of [1280,390,320]){
    await page.setViewportSize({width,height:840});
    await enable("cards");
    await expect.poll(()=>editor.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(2);
  }
});

test("sidebar settings keep a stable module title and meaningful nested groups",async({page})=>{
 await page.goto(url+"?page=sidebar");
 const editor=page.locator("mha-theme-park-editor"),title=editor.locator(".module-state h2"),toggle=control(page,"module-suspension");
 await expect(title).toHaveText("Barre latérale");
 await expect(toggle).not.toBeChecked();
 await toggle.check();
 await expect(title).toHaveText("Barre latérale");
 const groups=editor.locator('section[aria-label="Barre latérale"] .settings-subsection h3');
 await expect(groups).toHaveText(["Généraux","Forme","Apparence","Couleurs"]);
 const seed=async(entries:Entries)=>page.evaluate(entries=>window.visibilityLab.seed(entries),entries);
 const base={"module.sidebar.suspended":{value:false,apply:"frontend" as const},"sidebar.floating":{value:false,apply:"frontend" as const},"sidebar.notificationsFloating":{value:false,apply:"frontend" as const},"sidebar.dividers":{value:false,apply:"frontend" as const},"sidebar.radius":{value:"24px",apply:"frontend" as const},"sidebar.floatingBorderWidth":{value:"2px",apply:"frontend" as const},"sidebar.floatingBorder":{value:"#123456",apply:"frontend" as const}};
 await seed(base);
 await expect(setting(page,"sidebar.radius")).toHaveCount(0);
 await expect(setting(page,"sidebar.border")).toHaveCount(0);
 await control(page,"sidebar.notificationsFloating").check();
 await expect(setting(page,"sidebar.radius")).toBeVisible();
 await expect(setting(page,"sidebar.radius").locator('..')).toHaveAttribute("data-child","");
 await expect(setting(page,"sidebar.floatingBorder")).toBeVisible();
 await expect.poll(async()=> (await read(page))["sidebar.radius"]?.value).toBe("24px");
 await control(page,"sidebar.floatingBorderWidth").fill("0");
 await expect(setting(page,"sidebar.floatingBorder")).toHaveCount(0);
 await expect.poll(async()=> (await read(page))["sidebar.floatingBorder"]?.value).toBe("#123456");
 await control(page,"sidebar.notificationsFloating").uncheck();
 await control(page,"sidebar.floating").check();
 await expect(setting(page,"sidebar.radius")).toBeVisible();
 for(const width of [1440,390,320]){
  await page.setViewportSize({width,height:840});
  await expect.poll(()=>editor.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(2);
 }
 await toggle.uncheck();
 await expect(title).toHaveText("Barre latérale");
 await expect(groups).toHaveCount(0);
});

for(const native of [false,true])test("tile demo follows variant changes without dashboard effects ("+(native?"native":"fallback")+")",async({page})=>{
 await page.goto(url+"?page=cards&lang=en"+(native?"&nativeTileSlider=1":""));
 await expect(control(page,"module-suspension")).toBeVisible();
 await control(page,"module-suspension").check();
 const demo=page.locator("mha-theme-park-editor mha-demo-tile-slider");
 const target=native?demo.locator("ha-control-slider"):demo;
 const slider=target.locator("#slider"),track=slider.locator(".slider-track-background"),style=target.locator("style[data-mha-demo-slider]");
 await expect(slider).toHaveCSS("height","40px");
 await expect(style).toHaveCount(0);
 await choose(page,"tiles.slider","oneui");
 await expect(slider).toHaveCSS("border-radius","999px");
 await expect(track).toHaveCSS("height","40px");
 await choose(page,"tiles.slider","material");
 await expect(track).toHaveCSS("height","16px");
 await expect.poll(()=>slider.evaluate(el=>getComputedStyle(el,"::before").content)).toBe('\"\"');
 await expect.poll(async()=> (await read(page))["tiles.slider"]?.value).toBe("material");
 const before=await read(page);
 if(native)await slider.press("ArrowRight");else await control(page,"demo-tile-slider").fill("40");
 await expect(demo).toHaveJSProperty("value",native?66:40);
 expect(await read(page)).toEqual(before);
 await choose(page,"tiles.slider","native");
 await expect(style).toHaveCount(0);
 await expect(track).toHaveCSS("height","40px");
 await expect(slider).not.toHaveCSS("border-radius","999px");
 await expect.poll(()=>slider.evaluate(el=>getComputedStyle(el,"::before").content)).toBe("none");
});

test("confirmation dialog prose aligns at the start without moving footer actions",async({page})=>{
 await page.goto(url+"?page=cards&lang=en");
 await expect(control(page,"module-suspension")).toBeVisible();
 await control(page,"module-suspension").check();
 await choose(page,"tiles.slider","oneui");
 await page.locator("mha-theme-park-editor").getByRole("button",{name:"Reset this group",exact:true}).click();
 const dialog=page.locator("mha-theme-park-editor .confirmation-dialog");
 await expect(dialog).toBeVisible();
 await expect(dialog.locator("p")).toHaveCSS("text-align","start");
 await page.locator("mha-theme-park-editor").getByRole("button",{name:"Cancel",exact:true}).click();
 await expect(dialog).toHaveCount(0);
});

test("suspending cards restores actual surfaces without suspending palette or shapes",async({page})=>{
 await page.goto(url+"?page=cards&lang=en&cardEffects=1&nativeTileSlider=1");
 await page.waitForFunction(()=>!!window.visibilityLab);
 const editor=page.locator("mha-theme-park-editor");
 const card=page.locator("#effect-card"),tile=page.locator("#effect-tile"),module=control(page,"module-suspension");
 const entries:Entries={
  "module.cards.suspended":{value:false,apply:"frontend"},
  "module.palette.suspended":{value:false,apply:"frontend"},
  "module.shapes.suspended":{value:false,apply:"frontend"},
  "palette.card":{value:"#f0e0d0",apply:"frontend"},
  "shape.cards":{value:"26px",apply:"frontend"},
  "cards.color":{value:"#224466",apply:"frontend"},
  "cards.opacity":{value:60,apply:"frontend"},
  "cards.blur":{value:"8px",apply:"frontend"},
  "cards.border":{value:"#aa3300",apply:"frontend"},
  "cards.borderWidth":{value:"4px",apply:"frontend"},
  "cards.shadow":{value:"lifted",apply:"frontend"},
  "shape.tiles":{value:"4px",apply:"frontend"},
  "tiles.slider":{value:"material",apply:"dashboards"}
 };
 await page.evaluate(entries=>window.visibilityLab.seed(entries),entries);
 await expect(module).toBeChecked();
 for(const item of [card,tile]){
  await expect(item).toHaveCSS("background-color",/color\(srgb .*\/ 0.6\)|rgba\(.*0.6\)/);
  await expect(item).toHaveCSS("backdrop-filter","blur(8px)");
  await expect(item).toHaveCSS("border-top-width","4px");
  await expect(item).toHaveCSS("border-top-color","rgb(170, 51, 0)");
  await expect(item).not.toHaveCSS("box-shadow","none");
 }
 await expect(tile).toHaveCSS("border-top-left-radius","4px");
 await expect(card).toHaveCSS("border-top-left-radius","26px");
 const track=page.locator("#effect-slider .slider-track-background");
 await page.evaluate(()=>window.visibilityLab.dashboard());
 await expect(track).toHaveCSS("height","16px");
 await navigate(page,"cards");
 await module.uncheck();
 await expect.poll(async()=> (await read(page))["module.cards.suspended"]?.value).toBe(true);
 for(const item of [card,tile]){
  await expect(item).toHaveCSS("background-color","rgb(240, 224, 208)");
  await expect(item).toHaveCSS("backdrop-filter","none");
  await expect(item).toHaveCSS("border-top-width","1px");
  await expect(item).toHaveCSS("border-top-color","rgb(204, 204, 204)");
  await expect(item).toHaveCSS("box-shadow","none");
  await expect(item).toHaveCSS("border-top-left-radius","26px");
 }
 await expect(editor.locator("[data-preview=cards]")).toHaveCount(0);
 expect(await read(page)).toEqual({...entries,"module.cards.suspended":{value:true,apply:"frontend"}});
 await page.evaluate(()=>window.visibilityLab.dashboard());
 await expect(track).toHaveCSS("height","40px");
 await expect(tile).toHaveCSS("border-top-left-radius","26px");
 await navigate(page,"cards");
 await module.check();
 await expect(card).toHaveCSS("backdrop-filter","blur(8px)");
 await expect(tile).toHaveCSS("border-top-left-radius","4px");
 expect(await read(page)).toEqual(entries);
 await page.evaluate(()=>window.visibilityLab.dashboard());
 await expect(track).toHaveCSS("height","16px");
});

test("dashboard trial controls are removed while saved settings and contextual demos still work",async({page})=>{
 await page.goto(url+"?page=cards&lang=en&cardEffects=1&nativeTileSlider=1");
 await page.waitForFunction(()=>!!window.visibilityLab);
 const editor=page.locator("mha-theme-park-editor");
 for(const id of ["cards","shapes","background","charts",...(gaugesAvailable?["gauges"]:[]),"global","screensaver"]){
  await navigate(page,id);
  const toggle=control(page,"module-suspension");
  await expect(toggle).toBeVisible();
  if(!(await toggle.isChecked()))await toggle.check();
  await expect(editor.locator("#preview-dashboard,.module-test-actions")).toHaveCount(0);
  await expect(editor.getByRole("button",{name:/Try on dashboard|Try in Activity|Try in History/})).toHaveCount(0);
 }
 await expect(editor.getByRole("button",{name:"Screensaver preview",exact:true})).toBeVisible();
 await navigate(page,"cards");
 await expect(editor.locator('[data-preview="cards"]')).toBeVisible();
 await choose(page,"tiles.slider","material");
 await expect.poll(async()=> (await read(page))["tiles.slider"]?.value).toBe("material");
 await page.evaluate(()=>window.visibilityLab.dashboard());
 await expect(page.locator("#effect-slider .slider-track-background")).toHaveCSS("height","16px");
 await expect(page.getByRole("button",{name:"End MHA preview",exact:true})).toHaveCount(0);
 await navigate(page,"cards");
 await expect(editor.locator('[data-preview="cards"]')).toBeVisible();
 await expect(control(page,"tiles.slider")).toHaveValue("material");
});

test("floating media player is a device preference owned by Global",async({page})=>{
 await page.goto(url+"?page=global&lang=en");await page.waitForFunction(()=>!!window.visibilityLab);
 const module=control(page,"module-suspension");await expect(module).toBeVisible();
 if(!(await module.isChecked()))await module.check();
 const toggle=control(page,"native.mediaFloating");await expect(toggle).toBeVisible();await expect(toggle).not.toBeChecked();
 await toggle.check();await expect.poll(async()=> (await read(page))["native.mediaFloating"]?.value).toBe(true);
 await module.uncheck();await expect(toggle).toHaveCount(0);expect((await read(page))["native.mediaFloating"]?.value).toBe(true);
 await module.check();await expect(toggle).toBeChecked();await toggle.uncheck();await expect.poll(async()=> (await read(page))["native.mediaFloating"]?.value).toBe(false);
});
