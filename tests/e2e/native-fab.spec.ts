import {writeValues} from "./local-preferences";
import {expect,test,type Page,type Locator} from "@playwright/test";
import {login} from "../lab/provision.mjs";

async function preferences(page:Page,values:Record<string,string|boolean>){
  await writeValues(page,values);
}
async function alpha(button:Locator,part=false){
  return button.evaluate((e,part)=>{
    const el=part?e.shadowRoot!.querySelector('[part~="base"]')!:e;
    const style=getComputedStyle(el);
    const canvas=document.createElement("canvas");canvas.width=canvas.height=1;
    const ctx=canvas.getContext("2d")!;
    ctx.fillStyle=style.backgroundColor;ctx.fillRect(0,0,1,1);
    return ctx.getImageData(0,0,1,1).data[3];
  },part);
}
test("floating creation buttons have opaque backing in all styles without affecting other buttons",async({page})=>{
  await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),await login());
  await page.setViewportSize({width:1280,height:840});
  for(const path of ["/calendar","/todo"]){
    await page.goto(path);
    test.skip(await page.evaluate(()=>String((document.querySelector("home-assistant") as any)?.hass?.config?.version).startsWith("2026.11.")),"Legacy creation controls retain native fallback.");
    const panel=page.locator("ha-panel-"+path.slice(1));
    const buttons=[panel.locator('ha-button[slot="pane-footer"]'),panel.locator(path==="/calendar"?'ha-full-calendar ha-button[slot="fab"]':'ha-button.fab')];
    for(const b of buttons)await expect(b).toBeVisible();
    const ordinary=path==="/calendar"?panel.locator('ha-full-calendar .today'):null;
    for(const dark of [false,true]){
      const surface=dark?"#202124":"#fafafa";
      await page.emulateMedia({colorScheme:dark?"dark":"light"});
      for(const style of ["native","soft","outline","filled"]){
        await preferences(page,{"native.calendar":true,"native.todo":true,"buttons.button":style,"cards.blur":"0px","palette.background":surface,"shape.buttons":"26px"});
        for(const b of buttons){
          await expect.poll(()=>alpha(b)).toBe(255);
          await expect(b).toHaveCSS("border-radius","26px");
          const base=b.locator('[part~="base"]');
          await expect(base).toHaveCSS("border-radius","26px");
          await expect(base).toHaveCSS("backdrop-filter","none");
          const geometry=await b.evaluate(e=>{
            const r=e.getBoundingClientRect(),p=e.shadowRoot!.querySelector('[part~="base"]')!.getBoundingClientRect();
            return Math.abs(r.width-p.width)<2&&Math.abs(r.height-p.height)<2;
          });
          expect(geometry).toBe(true);
          if(style==="soft"||style==="outline")await expect.poll(()=>alpha(b,true)).toBeLessThan(255);
          await b.hover();
          await expect.poll(()=>alpha(b)).toBe(255);
        }
        if(ordinary)await expect.poll(()=>alpha(ordinary)).toBe(0);
      }
      await preferences(page,{"native.calendar":true,"native.todo":true,"buttons.button":"soft","cards.blur":"0px","palette.background":surface,"buttons.inactive":"#12345666","buttons.hover":"#88442244"});
      for(const b of buttons){
        await page.mouse.move(1200,100);
        await expect.poll(()=>alpha(b,true)).toBe(102);
        await expect.poll(()=>alpha(b)).toBe(255);
        await b.hover();
        await expect.poll(()=>alpha(b,true)).toBe(68);
        await expect.poll(()=>alpha(b)).toBe(255);
      }
    }
    await preferences(page,{"buttons.button":"soft","cards.blur":"0px"});
    for(const b of buttons)await expect.poll(()=>alpha(b)).toBe(255);
    await preferences(page,{"buttons.button":"soft","cards.blur":"8px"});
    for(const b of buttons){
      await expect.poll(()=>alpha(b)).toBe(0);
      await expect(b.locator('[part~="base"]')).toHaveCSS("backdrop-filter","blur(8px)");
    }
    await preferences(page,{});
    for(const b of buttons){
      await expect.poll(()=>alpha(b)).toBe(0);
      await expect(b.locator('[part~="base"]')).toHaveCSS("backdrop-filter","none");
    }
  }
});
