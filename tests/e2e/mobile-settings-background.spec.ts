import {expect,test} from "@playwright/test";
import {login,connect} from "../lab/provision.mjs";
import type {Entries} from "../../frontend/src/registry";
import {localLab} from "./local-preferences";

const entry=(value:string|boolean|number,apply:"frontend"|"dashboards"="frontend")=>({value,apply});

test("mobile Settings adds a small clearance above the maintenance tile",async({page})=>{
  const auth=await login(),ws=await connect(auth);
  try {
    const local=await localLab(page,auth,ws);
    const global={"module.global.suspended":entry(false)};
    await local.write(global);
    await page.setViewportSize({width:390,height:844});
    await page.goto("/config");
    const dashboard=page.locator("ha-config-dashboard");
    const toolbar=dashboard.getByRole("banner");
    const tile=dashboard.locator(".dashboard-alerts > ha-card.dashboard-alert-card").first();
    await expect(tile).toBeVisible();
    const gap=async()=>{
      const [card,bar]=await Promise.all([tile.boundingBox(),toolbar.boundingBox()]);
      return card && bar ? Math.round(card.y-bar.y-bar.height) : null;
    };
    for(const inset of [0,34]){
      await page.evaluate(top=>document.documentElement.style.setProperty("--app-safe-area-inset-top",top+"px"),inset);
      await local.write(global);
      const initial=await gap();
      expect(initial).not.toBeNull();
      for(const setting of ["native.settingsCards","native.collapsibleAlerts"]){
        await local.write({...global,[setting]:entry(true)});
        await expect.poll(gap).toBe(initial!+16);
        expect(await gap()).toBeGreaterThanOrEqual(4);
      }
      await local.write(global);
      await expect.poll(gap).toBe(initial);
    }
  } finally {ws.close();}
});

test("mobile Settings clears the toolbar when the first card is navigation",async({page})=>{
  const auth=await login(),ws=await connect(auth);
  try {
    // Keep the lab's repair intact for other tests. HA renders the empty state itself.
    await page.routeWebSocket("**/api/websocket",socket=>{
      const server=socket.connectToServer();
      socket.onMessage(message=>{
        const request=JSON.parse(message.toString());
        if(request.type==="repairs/list_issues"){
          socket.send(JSON.stringify({id:request.id,type:"result",success:true,result:{issues:[]}}));
        }else server.send(message);
      });
    });
    const local=await localLab(page,auth,ws);
    await page.setViewportSize({width:360,height:780});
    await page.goto("/config");
    const dashboard=page.locator("ha-config-dashboard");
    const card=dashboard.locator("ha-config-section > ha-card").first();
    const toolbar=dashboard.getByRole("banner");
    await expect(card).toBeVisible();
    const gap=async()=>{
      const [first,bar]=await Promise.all([card.boundingBox(),toolbar.boundingBox()]);
      return first && bar ? Math.round(first.y-bar.y-bar.height) : null;
    };
    for(const inset of [0,34]){
      await page.evaluate(top=>document.documentElement.style.setProperty("--app-safe-area-inset-top",top+"px"),inset);
      await expect(dashboard.locator(".dashboard-alert-card")).toHaveCount(0);
      const initial=await gap();
      expect(initial).not.toBeNull();
      await local.write({"native.collapsibleAlerts":entry(true)});
      await expect.poll(gap).toBe(initial);
      for(const alerts of [false,true]){
        await local.write({"native.settingsCards":entry(true),"native.collapsibleAlerts":entry(alerts)});
        await expect.poll(gap).toBe(initial!+16);
        expect(await gap()).toBeGreaterThanOrEqual(4);
      }
      if(inset===34)await page.screenshot({path:test.info().outputPath("settings-no-alerts.png")});
      await local.write({});
      await expect.poll(gap).toBe(initial);
    }
  }finally{ws.close();}
});

test("mobile settings cards opt in through Global and restore native geometry",async({page})=>{
  const auth=await login(),ws=await connect(auth);
  try {
    const local=await localLab(page,auth,ws);
    await local.write({"module.global.suspended":entry(false)});
    await page.setViewportSize({width:390,height:844});
    await page.goto("/config");
    const cards=page.locator("ha-config-dashboard ha-card");
    const first=cards.first();
    await expect(first).toHaveCSS("border-radius","0px");
    const native=await first.evaluate(e=>({radius:getComputedStyle(e).borderRadius,left:e.getBoundingClientRect().left,width:e.getBoundingClientRect().width}));
    await page.goto("/mha-theme-park/global");
    const toggle=page.locator('mha-theme-park-editor ha-switch[id="native.settingsCards"]');
    await page.setViewportSize({width:601,height:844});
    await expect(toggle).toHaveCount(0);
    await page.setViewportSize({width:600,height:844});
    await expect(toggle).toBeVisible();await toggle.click();
    await expect.poll(async()=>(await local.read()).entries["native.settingsCards"]?.value).toBe(true);
    await page.goto("/config");
    for(const width of [320,390,600]){
      await page.setViewportSize({width,height:844});
      await expect(first).not.toHaveCSS("border-radius","0px");
      for(const card of await cards.all()) {
        const box=(await card.boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(12);
        expect(box.x+box.width).toBeLessThanOrEqual(width-11);
        await expect(card).toHaveCSS("border-left-width","1px");
      }
    }
    await page.setViewportSize({width:390,height:844});
    await page.screenshot({path:test.info().outputPath("settings-cards-mobile.png"),fullPage:true});
    await page.getByText(/^(Appareils et services|Devices & services)$/).click();
    await expect(page).toHaveURL(/\/config\/integrations/);
    // Explicit false and module suspension both restore the original layout.
    for(const entries of [
      {"module.global.suspended":entry(false),"native.settingsCards":entry(false)},
      {"module.global.suspended":entry(true),"native.settingsCards":entry(true)},
      {},
    ] as Entries[]){
      await local.write(entries);await page.goto("/config");
      await expect(first).toHaveCSS("border-radius",native.radius);
      await expect.poll(()=>first.evaluate(e=>e.getBoundingClientRect().left)).toBe(native.left);
    }
    await page.setViewportSize({width:1024,height:844});
    // Wait for HA's radius transition after crossing its mobile breakpoint.
    await first.evaluate(async e=>{
      getComputedStyle(e).borderRadius;
      await Promise.all(e.getAnimations().map(a=>a.finished.catch(()=>undefined)));
    });
    const desktop=await first.evaluate(e=>({radius:Math.round(parseFloat(getComputedStyle(e).borderRadius)),width:e.getBoundingClientRect().width}));
    await local.write({"module.global.suspended":entry(false),"native.settingsCards":entry(true)});
    await expect.poll(()=>first.evaluate(e=>({radius:Math.round(parseFloat(getComputedStyle(e).borderRadius)),width:e.getBoundingClientRect().width}))).toEqual(desktop);
  }finally{ws.close();}
});

test("background preview stays inside its card at mobile and desktop widths",async({page})=>{
  const auth=await login(),ws=await connect(auth);
  try {
    const local=await localLab(page,auth,ws);
    const entries={"module.background.suspended":entry(false),"background.kind":entry("gradient"),"background.color":entry("#893cef"),"background.end":entry("#112233"),"background.blur":entry("32px"),"background.dim":entry(0)};
    await local.write(entries);
    await page.goto("/mha-theme-park/background");
    const editor=page.locator("mha-theme-park-editor"),preview=editor.locator('[data-preview="background"]');
    for(const width of [320,360,390,600,768,1024,1440]){
      await page.setViewportSize({width,height:844});await expect(preview).toBeVisible();
      await expect.poll(()=>preview.evaluate(e=>{
        const box=e.getBoundingClientRect(),parent=e.parentElement!.getBoundingClientRect();
        const style=getComputedStyle(e.parentElement!);
        return box.left>=parent.left+parseFloat(style.paddingLeft)-1&&box.right<=parent.right-parseFloat(style.paddingRight)+1;
      })).toBe(true);
      await expect.poll(()=>editor.evaluate(e=>e.scrollWidth-e.clientWidth)).toBeLessThanOrEqual(1);
    }
    await page.setViewportSize({width:390,height:844});
    await page.screenshot({path:test.info().outputPath("background-mobile.png"),fullPage:true});
    expect((await local.read()).entries).toEqual(entries);
  }finally{ws.close();}
});
