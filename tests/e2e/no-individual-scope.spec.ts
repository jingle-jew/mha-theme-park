import {expect,test} from "@playwright/test";
import {login,connect} from "../lab/provision.mjs";

test("individual scope controls are removed without rewriting stored scope",async({page})=>{
  const auth=await login(),ws=await connect(auth);
  const read=async()=> (await ws.call<any>({type:"mha_theme_park/get"})).documents.find((d:any)=>d.owner==="personal"&&d.dashboard==="");
  const old=await read();
  const put=async(entries:any)=>ws.call({type:"mha_theme_park/put",owner:"personal",dashboard:"",revision:(await read())?.revision??0,entries});
  const values={"sidebar.floating":{value:true,apply:"frontend"},"cards.blur":{value:"12px",apply:"dashboards"},"palette.primary":{value:"#123456",apply:"frontend"}};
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
    await expect.poll(async()=> (await read()).entries["sidebar.floating"]).toEqual({value:false,apply:"frontend"});
    expect((await read()).entries["cards.blur"]).toEqual(values["cards.blur"]);
    await page.goto("/mha-theme-park/scope");
    await expect(editor.locator("#scope-application")).toBeVisible();
  }finally{await put(old?.entries??{});ws.close();}
});
