import {localLab} from "./local-preferences";
import {expect,test} from "@playwright/test";
import {login,connect} from "../lab/provision.mjs";

test("legacy application scope normalizes on the next local save without losing values",async({page})=>{
  const auth=await login(),ws=await connect(auth);
  const {read,write:put}=await localLab(page,auth,ws);
  const old=await read();
  const values={"sidebar.floating":{value:true,apply:"frontend" as const},"cards.blur":{value:"12px",apply:"dashboards" as const},"palette.primary":{value:"#123456",apply:"frontend" as const},"module.shapes.suspended":{value:false,apply:"frontend" as const}};
  await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),auth);
  const editor=page.locator("mha-theme-park-editor");
  try{
    await put(values);
    for(const width of [1440,390]){
      await page.setViewportSize({width,height:900});
      for(const module of ["sidebar","cards","palette","shapes"]){
        await page.goto("/mha-theme-park/"+module);
        await expect(editor.locator("[data-setting]").first()).toBeVisible();
        await expect(editor.locator(".setting-tools,.setting-scope,.native-apply")).toHaveCount(0);
      }
    }
    expect((await read()).entries).toEqual(values);
    await page.goto("/mha-theme-park/sidebar");
    const toggle=editor.locator('[data-setting="sidebar.floating"] ha-switch');
    await expect(toggle).toBeVisible();
    await toggle.click();
    await expect.poll(async()=> (await read()).entries["sidebar.floating"]).toEqual({value:false,apply:"frontend" as const});
    expect((await read()).entries["cards.blur"]).toEqual({value:"12px",apply:"frontend"});
    await page.goto("/mha-theme-park/scope");
    await expect(editor.locator("#scope-application")).toHaveCount(0);
    await expect(editor.locator('[data-mha-page="charts"]')).toBeVisible();
  }finally{await put(old?.entries??{});ws.close();}
});
