import {test,expect} from "@playwright/test";
import {createServer,type ViteDevServer} from "vite";
import type {AddressInfo} from "node:net";
declare global {interface Window {alertLab:{actions:number;links:string[];calls:unknown[];details:string[];set(v:boolean):void;user(v:string):void;counts(r:number,u:number):void;sync():void;resolve():void;updated(id:string):void;motion(v:boolean):void;subscriptionCount():number}}}
let server:ViteDevServer,url:string;
test.beforeAll(async()=>{server=await createServer({configFile:false,server:{host:"127.0.0.1",port:0},logLevel:"error"});await server.listen();url="http://127.0.0.1:"+(server.httpServer!.address() as AddressInfo).port+"/tests/lab/settings-alerts.html";});
test.afterAll(async()=>{await server?.close();});
test("native alert cards are independent, accessible and reversible",async({page})=>{
  await page.goto(url);
  const card=(kind:string)=>page.locator("ha-config-dashboard [data-mha-alert="+kind+"]");
  const repair=card("repairs"),update=card("updates");
  const toggle=(kind:string)=>card(kind).locator("[data-mha-alert-toggle]");
  const body=(kind:string)=>card(kind).locator("[data-mha-alert-content]");
  await expect(toggle("repairs")).toHaveAttribute("aria-expanded","false");
  await expect(toggle("updates")).toHaveAttribute("aria-expanded","false");
  await expect(body("repairs")).toBeHidden();
  await expect(body("updates")).toBeHidden();
  await expect(repair.locator(".dashboard-alert-title ha-icon-next")).toBeHidden();
  await expect(repair.locator("[data-mha-alert-icon] ha-icon")).toHaveAttribute("icon","mdi:wrench");
  await expect(update.locator("[data-mha-alert-icon] ha-icon")).toHaveAttribute("icon","mdi:update");
  await expect(repair.locator("[data-mha-alert-icon]")).toHaveCSS("width","40px");
  await repair.locator(".dashboard-alert-title a").click();
  expect(await page.evaluate(()=>window.alertLab.links)).toEqual(["/config/repairs?historyBack=1"]);
  await expect(toggle("repairs")).toHaveAttribute("aria-expanded","false");
  await toggle("repairs").focus();await page.keyboard.press("Enter");
  await expect(toggle("repairs")).toHaveAttribute("aria-expanded","true");
  await expect(body("repairs")).toBeVisible();
  await expect(body("updates")).toBeHidden();
  await body("repairs").getByRole("button",{name:"Native item 1"}).click();
  expect(await page.evaluate(()=>window.alertLab.actions)).toBe(1);
  await page.evaluate(()=>window.alertLab.counts(9,10));
  await expect(toggle("repairs")).toHaveAttribute("aria-label","Afficher ou masquer : 9 corrections");
  await expect(toggle("repairs")).toHaveCount(1);
  await page.reload();
  await expect(toggle("repairs")).toHaveAttribute("aria-expanded","false");
  await toggle("repairs").click();
  await expect(toggle("updates")).toHaveAttribute("aria-expanded","false");
  await page.evaluate(()=>window.alertLab.counts(0,8));
  await expect(repair).toHaveCount(0);
  await page.evaluate(()=>window.alertLab.counts(7,8));
  await expect(toggle("repairs")).toHaveAttribute("aria-expanded","true");
  await page.evaluate(()=>window.alertLab.user("other"));
  await expect(toggle("repairs")).toHaveAttribute("aria-expanded","false");
  await page.evaluate(()=>window.alertLab.user("lab"));
  await expect(toggle("repairs")).toHaveAttribute("aria-expanded","true");
  await page.evaluate(()=>window.alertLab.set(false));
  await expect(page.locator("[data-mha-alert-toggle]")).toHaveCount(0);
  await expect(page.locator("ha-config-dashboard ha-config-repairs")).toBeVisible();
  await expect(page.locator("ha-config-dashboard .dashboard-alert-title ha-icon-next")).toHaveCount(2);
  await expect(page.locator("ha-config-dashboard .dashboard-alert-title ha-icon-next").first()).toBeVisible();
  await expect(page.locator("ha-config-dashboard ha-config-repairs")).not.toHaveAttribute("inert","");
});
test("reflow animates without moving native lists and respects reduced motion",async({page})=>{
  await page.goto(url);
  const repair=page.locator("ha-config-dashboard [data-mha-alert=repairs]");
  const toggle=repair.locator("[data-mha-alert-toggle]"),body=repair.locator("[data-mha-alert-content]");
  await expect(toggle).toHaveAttribute("aria-expanded","false");
  const phases=await toggle.evaluate(el=>{
    (el as HTMLButtonElement).click();
    const body=el.closest("ha-card")!.querySelector<HTMLElement>("[data-mha-alert-content]")!;
    const a=body.getAnimations()[0]!;a.pause();a.currentTime=0;
    const start=body.getBoundingClientRect().height;
    a.currentTime=110;const mid=body.getBoundingClientRect().height;
    a.finish();return {start,mid,parent:body.parentElement?.localName};
  });
  expect(phases.start).toBeLessThan(1);
  expect(phases.mid).toBeGreaterThan(0);expect(phases.mid).toBeLessThan(112);
  expect(phases.parent).toBe("ha-card");
  await expect(body).toBeVisible();
  await expect(body).not.toHaveAttribute("data-mha-alert-moving","");
  await page.emulateMedia({reducedMotion:"reduce"});
  await toggle.click();await expect(body).toBeHidden();
  await toggle.click();await expect(body).toBeVisible();
  expect(await body.evaluate(el=>el.getAnimations().length)).toBe(0);
  await page.setViewportSize({width:390,height:844});
  await expect(repair.locator("[data-mha-alert-icon]")).toBeVisible();
  await expect(toggle).toBeVisible();
});
test("one shared surface contains complete compact native lists without inline actions",async({page})=>{
  await page.goto(url+"?full=1");
  const group=page.locator("ha-config-dashboard [data-mha-alert-group]");
  const repair=group.locator("[data-mha-alert=repairs]"),updates=group.locator("[data-mha-alert=updates]");
  await expect(group.locator(":scope > [data-mha-alert-surface]")).toHaveCount(1);
  await expect(group).toHaveCSS("gap","0px");
  await expect(repair).toHaveCSS("border-bottom-width","0px");
  await expect(updates).toHaveCSS("border-top-width","1px");
  await repair.locator("[data-mha-alert-toggle]").click();
  const issues=repair.locator("[data-mha-maintenance] ha-config-repairs button");
  await expect(issues).toHaveCount(7);
  await expect(issues.first()).toHaveText("Issue 6");
  await expect(repair.locator("[data-mha-alert-original]")).toBeHidden();
  await issues.first().click();
  expect(await page.evaluate(()=>window.alertLab.actions)).toBe(1);
  await page.evaluate(()=>window.alertLab.resolve());
  await expect(issues).toHaveCount(6);
  await updates.locator("[data-mha-alert-toggle]").click();
  const list=updates.locator("[data-mha-maintenance] ha-config-updates");
  await expect(list).toHaveCount(1);
  const rows=list.locator("button");
  await expect(rows).toHaveCount(8);
  await expect(rows.first()).toHaveText("Home Assistant Core");
  await expect(list.locator("[data-progress]")).toHaveCount(1);
  await expect(updates.locator("[data-mha-update-actions],[data-mha-update-skip],[data-mha-update-install]")).toHaveCount(0);
  await list.getByRole("button",{name:"Home Assistant Core",exact:true}).click();
  await list.getByRole("button",{name:"Update 1",exact:true}).click();
  expect(await page.evaluate(()=>window.alertLab.details)).toEqual(["update.item_0","update.item_1"]);
  expect(await page.evaluate(()=>window.alertLab.calls)).toEqual([]);
  await page.evaluate(()=>window.alertLab.updated("update.item_1"));
  await expect(rows).toHaveCount(7);
  await page.evaluate(()=>window.alertLab.updated("update.item_2"));
  await expect(rows).toHaveCount(6);
  expect(await page.evaluate(()=>window.alertLab.calls)).toEqual([]);
  await repair.locator("[data-mha-alert-toggle]").click();
  await expect.poll(()=>page.evaluate(()=>window.alertLab.subscriptionCount())).toBe(0);
  await page.evaluate(()=>window.alertLab.counts(0,6));
  await expect(group).toHaveCount(0);
  await expect(page.locator("[data-mha-alert=updates]")).toBeVisible();
  await page.evaluate(()=>window.alertLab.set(false));
  await expect(page.locator("[data-mha-maintenance]")).toHaveCount(0);
  await expect(page.locator("ha-config-dashboard ha-config-updates")).toBeVisible();
});

test("only leading settings icons translate while text and trailing controls stay fixed",async({page})=>{
  await page.goto(url+"?full=1");
  const transform="matrix(1, 0, 0, 1, 3, 0)";
  for(const tag of ["ha-config-navigation-list","ha-config-info"]){
    const row=page.locator(tag+" ha-list-item-button");
    const leading=row.locator('[part="start"]'),content=row.locator('[part="content"]'),end=row.locator('[part="end"]');
    await row.hover();
    await expect(leading).toHaveCSS("transform",transform);
    await expect(content).toHaveCSS("transform","none");
    await expect(leading).toHaveCSS("transition-duration","0.24s");
    await expect(end).toHaveCSS("transform","none");
    await expect(row.locator('[slot="headline"]')).toHaveCSS("transform","none");
  }
  for(const kind of ["repairs","updates"]){
    const section=page.locator("[data-mha-alert="+kind+"]");
    const link=section.locator(".dashboard-alert-title a"),toggle=section.locator("[data-mha-alert-toggle]");
    const icon=link.locator("[data-mha-alert-icon]");
    await link.hover();
    await expect(icon).toHaveCSS("transform",transform);
    await expect(icon).toHaveCSS("transition-duration","0.24s");
    await expect(link).toHaveCSS("transform","none");
    await expect(toggle).toHaveCSS("transform","none");
    await toggle.hover();
    await expect(icon).toHaveCSS("transform","none");
  }
  const row=page.locator("ha-config-navigation-list ha-list-item-button");
  await row.hover();
  await page.emulateMedia({reducedMotion:"reduce"});
  await expect(row.locator('[part="start"]')).toHaveCSS("transform","none");
  await page.emulateMedia({reducedMotion:"no-preference"});
  await expect(row.locator('[part="start"]')).toHaveCSS("transform",transform);
  await row.evaluate(el=>el.setAttribute("dir","rtl"));
  await expect(row.locator('[part="start"]')).toHaveCSS("transform","matrix(1, 0, 0, 1, -3, 0)");
  await page.evaluate(()=>window.alertLab.motion(false));
  await expect(row.locator('[part="start"]')).toHaveCSS("transform","none");
});

 test("navigation closes both alert cards even when the dashboard stays mounted",async({page})=>{
  await page.goto(url);
  const toggles=page.locator("[data-mha-alert-toggle]");
  await toggles.nth(0).click();await toggles.nth(1).click();
  await page.evaluate(()=>{history.pushState({},"","/other");window.dispatchEvent(new Event("location-changed"));});
  await expect(toggles.nth(0)).toHaveAttribute("aria-expanded","false");
  await expect(toggles.nth(1)).toHaveAttribute("aria-expanded","false");
  await page.evaluate(()=>{history.pushState({},"","/tests/lab/settings-alerts.html");window.dispatchEvent(new Event("location-changed"));});
  await expect(toggles.nth(0)).toHaveAttribute("aria-expanded","false");
  await expect(toggles.nth(1)).toHaveAttribute("aria-expanded","false");
 });

 test("update all confirms and sends eligible updates to Home Assistant",async({page})=>{
  await page.goto(url+"?full");
  await page.locator("[data-mha-alert=updates] [data-mha-alert-toggle]").click();
  // The footer can have a stable box while its parent is still expanding and
  // clipping it. Wait for the real expansion before sending the pointer click.
  const content=page.locator("[data-mha-alert=updates] [data-mha-alert-content]");
  await expect(content).toBeVisible();
  await expect(content).not.toHaveAttribute("data-mha-alert-moving","");
  const button=page.locator("[data-mha-update-all]");
  await expect(button).toHaveText("Tout mettre à jour");
  const confirm = async (accept: boolean) => {
    // EventEmitter does not await async listeners. Finish handling each prompt
    // and its click before registering the next response, including on WebKit.
    const handled = page.waitForEvent("dialog").then(async dialog => {
      expect(dialog.type()).toBe("confirm");
      if (accept) await dialog.accept();
      else await dialog.dismiss();
    });
    await Promise.all([handled, button.click()]);
  };
  await confirm(false);
  expect(await page.evaluate(()=>window.alertLab.calls)).toEqual([]);
  await confirm(true);
  await expect.poll(()=>page.evaluate(()=>window.alertLab.calls.length)).toBe(1);
  const calls=await page.evaluate(()=>window.alertLab.calls) as any[];
  expect(calls[0].domain).toBe("update");expect(calls[0].service).toBe("install");
  expect(calls[0].data.entity_id).not.toContain("update.item_4");
  expect(calls[0].data.entity_id).not.toContain("update.hidden");
  await expect(page.locator("[data-mha-maintenance-status]").last()).toContainText("Impossible de lancer");
 });
