import {test,expect,type Page} from "@playwright/test";
import {createServer,type ViteDevServer} from "vite";
import type {AddressInfo} from "node:net";
import type {Entries} from "../../frontend/src/registry";

declare global {
  interface Window {
    visibilityLab:{navigate:(id:string)=>void;read:()=>{revision:number;entries:Entries};seed:(entries:Entries)=>void};
  }
}
let server:ViteDevServer,url:string;
test.beforeAll(async()=>{
  server=await createServer({configFile:false,server:{host:"127.0.0.1",port:0,strictPort:true},logLevel:"error"});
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
  await expect(page.locator("mha-theme-park-editor .preview-content")).toHaveCount(0);
  await module.check();
  await expect(picker).toHaveJSProperty("value","/local/photo.jpg");
  await expect.poll(async()=> (await read(page))["background.image"]?.value).toBe("/local/photo.jpg");
});
test("clock and artistic background control saver visibility without deleting preferences",async({page})=>{
  await page.goto(url);
  await expect(control(page,"module-suspension")).toBeVisible({timeout:30000});
  await control(page,"module-suspension").check();
  await expect(setting(page,"screensaver.clock")).toBeVisible();
  await choose(page,"screensaver.kind","image");
  await expect(setting(page,"screensaver.image")).toBeVisible();
  await expect(setting(page,"screensaver.color")).toHaveCount(0);
  await control(page,"screensaver.clockArt").check();
  await expect(setting(page,"screensaver.kind")).toHaveCount(0);
  await expect(setting(page,"screensaver.image")).toHaveCount(0);
  await control(page,"screensaver.clockWeather").check();
  await expect(setting(page,"screensaver.clockWeatherEntity")).toBeVisible();
  await control(page,"screensaver.clock").uncheck();
  await expect(setting(page,"screensaver.clockWeatherEntity")).toHaveCount(0);
  await expect(page.locator(".clock-gallery")).toHaveCount(0);
  await expect(setting(page,"screensaver.image")).toBeVisible();
  await control(page,"screensaver.clock").check();
  await expect(setting(page,"screensaver.kind")).toHaveCount(0);
  await expect(setting(page,"screensaver.clockWeatherEntity")).toBeVisible();
  await control(page,"screensaver.clockArt").uncheck();
  await expect(setting(page,"screensaver.image")).toBeVisible();
  await expect.poll(async()=> (await read(page))["screensaver.kind"]?.value).toBe("image");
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
