import {expect,test} from "@playwright/test";
import {login,connect} from "../lab/provision.mjs";
test("palette border and native clipping share a radius, with keyboard focus",async({page},info)=>{
  const auth=await login(),ws=await connect(auth);
  const read=async()=> (await ws.call<any>({type:"mha_theme_park/get"})).documents.find((d:any)=>d.owner==="personal"&&d.dashboard==="");
  const old=await read();
  const put=async(entries:any)=>ws.call({type:"mha_theme_park/put",owner:"personal",dashboard:"",revision:(await read())?.revision??0,entries});
  const e=(value:any)=>({value,apply:"frontend"});
  await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),auth);
  await page.emulateMedia({colorScheme:"dark"});
  try{
    await put({"shape.buttons":e("28px")});
    await page.goto("/mha-theme-park/palette");
    const tile=page.locator("mha-theme-park-editor ha-button.palette-preset").nth(1);
    await tile.click();
    await expect(tile).toHaveAttribute("data-selected","true");
    await expect.poll(async()=> (await read()).entries["palette.primary@light"]?.value).toBeTruthy();
    const base=tile.locator('[part~="base"]');
    const check=async(radius:number)=>{
      await expect(base).toHaveCSS("border-top-left-radius",radius+"px");
      await expect(base).toHaveCSS("border-top-width","2px");
      await expect(base).toHaveCSS("border-top-style","solid");
      await expect(base).toHaveCSS("overflow","hidden");
      await expect(tile.locator(".palette-tile")).toHaveCSS("border-top-left-radius","0px");
      const color=await tile.evaluate(el=>{const probe=document.createElement("span");probe.style.color="var(--primary-color)";el.append(probe);const color=getComputedStyle(probe).color;probe.remove();return color;});
      await expect(base).toHaveCSS("border-top-color",color);
    };
    for(const width of [1440,390]){
      await page.setViewportSize({width,height:900});
      for(const radius of [0,16,28,80]){
        await put({...((await read()).entries),"shape.buttons":e(radius+"px")});
        await check(radius);
        await page.mouse.move(1,1);
        await page.locator("mha-theme-park-editor .preset-grid").screenshot({path:info.outputPath("palette-"+width+"-"+radius+".png")});
      }
    }
    // Tab from the first preset to the selected one to verify keyboard focus.
    await page.locator("mha-theme-park-editor ha-button.palette-preset").first().locator('[part~="base"]').focus();
    await page.keyboard.press("Tab");
    await expect(base).toBeFocused();
    await expect(base).toHaveCSS("outline-style","solid");
    await expect(base).toHaveCSS("outline-width","2px");
  }finally{await put(old?.entries??{});ws.close();}
});
