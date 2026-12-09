import {expect,test} from "@playwright/test";
import {localLab} from "./local-preferences";
import {login,connect} from "../lab/provision.mjs";
test("module toggle suspends only effects and restores saved customizations",async({page})=>{
  const auth=await login(),ws=await connect(auth);
  const {read,write}=await localLab(page,auth,ws);
  const prior=await read();
  const entries={"palette.primary":{value:"#123456",apply:"frontend" as const},"palette.accent":{value:"#abcdef",apply:"frontend" as const},"module.palette.suspended":{value:false,apply:"frontend" as const}};
  await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),auth);
  try{
    await write(entries);
    await page.goto("/mha-theme-park/palette");
    const editor=page.locator("mha-theme-park-editor"),state=editor.locator(".module-state"),toggle=state.locator("ha-switch"),title=state.locator("h2");
    const preview=editor.locator('[data-preview="palette"] [data-palette-role="primary"]');
    const active=()=>page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue("--primary-color").trim());
    await expect(title).toHaveText("Palette");
    await expect.poll(()=>toggle.evaluate((e:any)=>e.checked)).toBe(true);
    await expect.poll(active).toBe("#123456");
    await toggle.click();
    await expect(title).toHaveText("Palette");
    await expect(preview).toHaveCount(0);
    await expect.poll(active).not.toBe("#123456");
    await expect.poll(async()=> (await read()).entries["module.palette.suspended"]?.value).toBe(true);
    const suspended=(await read()).entries;
    expect(suspended).toEqual({...entries,"module.palette.suspended":{value:true,apply:"frontend"}});
    await page.reload();
    await expect(title).toHaveText("Palette");
    await page.setViewportSize({width:390,height:844});
    await expect.poll(async()=>{const a=await state.boundingBox(),b=await toggle.boundingBox();return !!a&&!!b&&b.x+b.width<=a.x+a.width+1;}).toBe(true);
    await toggle.click();
    await expect(title).toHaveText("Palette");
    await expect.poll(active).toBe("#123456");
    await expect.poll(async()=> (await read()).entries).toEqual(entries);
    await expect(state.locator("ha-icon-button")).toHaveCount(0);
    await expect(editor.locator('[data-setting="palette.primary"] .setting-tools ha-icon-button')).toHaveCount(0);
  }finally{
    const current=await read();
    if(current)await write(prior.entries);
    ws.close();
  }
});
