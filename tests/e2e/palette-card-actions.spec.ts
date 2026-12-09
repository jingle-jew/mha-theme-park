import {expect,test} from "@playwright/test";
import {login,connect} from "../lab/provision.mjs";

test("palette tiles are clipped and native card actions stay right aligned",async({page})=>{
  const auth=await login(),ws=await connect(auth);
  const read=async()=> (await ws.call<any>({type:"mha_theme_park/get"})).documents.find((d:any)=>d.owner==="personal"&&d.dashboard==="");
  const old=await read();
  const put=async(entries:any)=>ws.call({type:"mha_theme_park/put",owner:"personal",dashboard:"",revision:(await read())?.revision??0,entries});
  const e=(value:any)=>({value,apply:"frontend"});
  await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),auth);
  const editor=page.locator("mha-theme-park-editor");
  try{
    await put({"palette.primary":e("#123456"),"shape.buttons":e("28px"),"cards.opacity":e(70)});
    for(const width of [1440,390,320]){
      await page.setViewportSize({width,height:900});
      await page.goto("/mha-theme-park/palette");
      const tiles=editor.locator("ha-button.palette-preset");
      await expect(tiles).toHaveCount(4);
      for(const tile of await tiles.all()){
        await expect(tile.locator(".palette-tile")).toBeVisible();
        const style=await tile.evaluate(el=>{
          const base=el.shadowRoot!.querySelector('[part~="base"]')!;
          const content=el.querySelector(".palette-tile")!;
          const sample=el.querySelector(".palette-sample")!;
          return {clip:getComputedStyle(base).overflow,radius:parseFloat(getComputedStyle(base).borderTopLeftRadius),background:getComputedStyle(content).backgroundColor,sample:getComputedStyle(sample).backgroundColor};
        });
        expect(style.clip).toBe("hidden");
        expect(style.radius).toBeGreaterThan(0);
        expect(style.background).not.toBe("rgba(0, 0, 0, 0)");
        expect(style.sample).toBe("rgba(0, 0, 0, 0)");
      }
      await tiles.nth(1).click();
      await expect(tiles.nth(1)).toHaveAttribute("data-selected","true");
      await expect.poll(async()=> (await read()).entries["palette.primary@light"]?.value).toBeTruthy();
      await page.goto("/mha-theme-park/cards");
      await expect(editor.locator(".mha-card-actions").first()).toBeVisible();
      const footers=editor.locator(".mha-card-actions,.mha-module-actions");
      for(const footer of await footers.all()){
        await expect(footer).toHaveCSS("justify-content","flex-end");
        await expect(footer).toHaveCSS("flex-wrap","wrap");
        const geometry=await footer.evaluate(el=>{
          const rect=el.getBoundingClientRect(),s=getComputedStyle(el);
          const buttons=[...el.querySelectorAll("ha-button")];
          return {count:buttons.length,valid:buttons.every(b=>{const r=b.getBoundingClientRect();return r.width<=rect.width+1&&r.right<=rect.right+1&&r.left>=rect.left-1&&b.getAttribute("appearance")==="filled"&&b.getAttribute("variant")==="brand";}),right:Math.max(...buttons.map(b=>b.getBoundingClientRect().right)),edge:rect.right-parseFloat(s.paddingRight)};
        });
        expect(geometry.count).toBeGreaterThan(0);
        expect(geometry.valid).toBe(true);
        expect(Math.abs(geometry.edge-geometry.right)).toBeLessThan(3);
      }
      await expect(editor.getByRole("button",{name:"Essayer sur le dashboard",exact:true})).toHaveCount(0);
      await expect(editor.getByRole("button",{name:"Réinitialiser ce module",exact:true})).toBeVisible();
    }
    await editor.getByRole("button",{name:"Réinitialiser ce module",exact:true}).click();
    await expect(editor.getByRole("button",{name:"Confirmer",exact:true})).toBeVisible();
    await editor.getByRole("button",{name:"Annuler",exact:true}).click();
    expect((await read()).entries["cards.opacity"]).toEqual(e(70));
  }finally{await put(old?.entries??{});ws.close();}
});
