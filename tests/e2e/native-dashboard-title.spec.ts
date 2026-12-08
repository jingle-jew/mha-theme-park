import {expect,test} from "@playwright/test";
import {login,connect} from "../lab/provision.mjs";
import type {Entries} from "../../frontend/src/registry";
import type {Snapshot} from "../../frontend/src/preferences";

test("native dashboard title visibility preserves action alignment",async({page})=>{
  const auth=await login(),ws=await connect(auth);
  const scope={owner:"personal",dashboard:""};
  const read=async()=> (await ws.call<Snapshot>({type:"mha_theme_park/get"})).documents.find(d=>d.owner===scope.owner&&d.dashboard===scope.dashboard);
  const old=(await read())?.entries??{};
  const config=await ws.call<any>({type:"lovelace/config",url_path:"lab-main"});
  const put=async(entries:Entries)=>ws.call({type:"mha_theme_park/put",...scope,revision:(await read())?.revision??0,entries});
  const saveConfig=(config:any)=>ws.call({type:"lovelace/config/save",url_path:"lab-main",config});
  const e=(value:boolean|string)=>({value,apply:"dashboards" as const});
  const toolbar=page.locator("hui-root .toolbar").first();
  const title=toolbar.locator(".main-title");
  const nativeActions=toolbar.locator(".action-items");
  const menu=toolbar.locator("[data-mha-action-trigger]");
  const injected=toolbar.locator("[data-mha-dashboard-title]");
  const rightGap=async(action:typeof menu)=> {
    const a=await action.boundingBox(),b=await toolbar.boundingBox();
    return a&&b?b.x+b.width-a.x-a.width:Infinity;
  };
  await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),auth);
  try{
    // Lab-only temporary single-view config, restored in finally.
    await saveConfig({...config,views:config.views.filter((v:any,i:number)=>i===0||v.subview)});
    await put({"title.visible":e(true)});
    for(const width of [1440,390]){
      await page.setViewportSize({width,height:850});
      await page.goto("/lab-main/main");
      for(const grouped of [false,true]){
        const action=grouped?menu:nativeActions;
        await put({"title.visible":e(true),"header.actions":e(grouped)});
        await expect(title).toHaveCSS("visibility","visible");
        await expect(title).toContainText("Overview lab");
        await expect(action).toBeVisible();
        await expect.poll(()=>rightGap(action)).toBeLessThan(40);
        const x=(await action.boundingBox())!.x;
        const titleWidth=await title.evaluate(el=>el.getBoundingClientRect().width);
        await put({"title.visible":e(false),"header.actions":e(grouped)});
        await expect(title).toHaveCSS("visibility","hidden");
        await expect(title).not.toHaveCSS("display","none");
        await expect.poll(async()=>Math.abs((await action.boundingBox())!.x-x)).toBeLessThan(1.5);
        await expect.poll(async()=>Math.abs(await title.evaluate(el=>el.getBoundingClientRect().width)-titleWidth)).toBeLessThan(1.5);
        await expect(injected).toHaveCount(0);
        await put({"title.visible":e(true),"header.actions":e(grouped)});
        await expect(title).toHaveCSS("visibility","visible");
        await expect.poll(async()=>Math.abs((await action.boundingBox())!.x-x)).toBeLessThan(1.5);
      }
    }
    await put({"title.visible":e(false)});
    await page.goto("/lab-main/sub");
    await expect(title).toHaveCSS("visibility","visible");
    await expect(title).toContainText("Lab subview");
    await page.goto("/lab-main/main");
    await expect(title).toHaveCSS("visibility","hidden");
    await page.goto("/lab-main/main?edit=1");
    await expect(page.locator("hui-root .edit-mode .main-title")).toBeVisible();
    await expect(title).toHaveCSS("visibility","visible");
    await saveConfig(config);
    await page.goto("/lab-main/main");
    await expect(toolbar.locator("ha-tab-group")).toBeVisible();
    for(const visible of [true,false]){
      await put({"title.visible":e(visible),"tabs.style":e("pills")});
      await expect(title).toHaveCount(0);
      await expect(injected).toHaveCount(0);
      await expect.poll(()=>rightGap(nativeActions)).toBeLessThan(40);
    }
    await put({});
    await expect(injected).toHaveCount(0);
  }finally{await saveConfig(config);await put(old);ws.close();}
});
