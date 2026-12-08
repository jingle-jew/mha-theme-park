import {expect,test} from "@playwright/test";
import {login,connect} from "../lab/provision.mjs";

test("compact colors retain readable labels without inheritance badges at every width",async({page})=>{
  const auth=await login(),ws=await connect(auth);
  const read=async()=> (await ws.call<any>({type:"mha_theme_park/get"})).documents.find((d:any)=>d.owner==="personal"&&d.dashboard==="");
  const old=await read();
  const put=async(entries:any)=>ws.call({type:"mha_theme_park/put",owner:"personal",dashboard:"",revision:(await read())?.revision??0,entries});
  await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),auth);
  const editor=page.locator("mha-theme-park-editor");
  try{
    await put({});
    await page.goto("/mha-theme-park/screensaver");
    for(const width of [320,360,390,768,1440]){
      await page.setViewportSize({width,height:840});
      for(const key of ["screensaver.color","screensaver.end","screensaver.clock"]){
        const row=editor.locator('[data-setting="'+key+'"]');
        await expect(row).toBeVisible();
        await expect.poll(()=>row.evaluate(e=>{
          const heading=e.querySelector('[slot="heading"]')!.getBoundingClientRect();
          const content=e.querySelector(".native-setting-content")!.getBoundingClientRect();
          const box=e.getBoundingClientRect();
          const control=e.querySelector("button.visual-color-swatch,ha-switch")!.getBoundingClientRect();
          return heading.width>=80&&heading.height<160&&control.width>=30&&content.width<=80&&
            content.x>=heading.right-1&&control.right<=box.right+1&&control.left>=heading.right-1;
        })).toBe(true);
      }
      await expect(editor.locator(".inherited-value")).toHaveCount(0);
      await expect(editor.getByText(/Hérité|Héritée/)).toHaveCount(0);
      await expect.poll(()=>editor.evaluate(e=>e.scrollWidth-e.clientWidth)).toBeLessThanOrEqual(2);
    }
    await page.goto("/mha-theme-park");
    await expect(editor.locator(".native-library")).toBeVisible();
    await expect(editor.getByText(/Hérité|Héritée/)).toHaveCount(0);
    await page.goto("/mha-theme-park/sidebar");
    const field=editor.locator('ha-select[id="sidebar.position"]');
    await expect(field).toBeVisible();
    await expect.poll(()=>field.evaluate((e:any)=>e.options.map((o:any)=>o.label))).toEqual(["Gauche","Droite"]);
    expect((await read()).entries).toEqual({});
    await field.evaluate(e=>e.dispatchEvent(new CustomEvent("selected",{detail:{value:"right"},bubbles:true,composed:true})));
    await expect.poll(async()=> (await read()).entries["sidebar.position"]?.value).toBe("right");
    await expect.poll(()=>field.evaluate((e:any)=>e.options.map((o:any)=>o.label))).toEqual(["Par défaut","Gauche","Droite"]);
    await field.evaluate(e=>e.dispatchEvent(new CustomEvent("selected",{detail:{value:"__mha_inherited__"},bubbles:true,composed:true})));
    await expect.poll(async()=> (await read()).entries["sidebar.position"]).toBeUndefined();
  }finally{await put(old?.entries??{});ws.close();}
});
