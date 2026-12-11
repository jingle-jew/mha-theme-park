import {expect,test} from "@playwright/test";
import {login} from "../lab/provision.mjs";
import {visualSlider,setVisualSlider} from "./visual-controls";

test("screen saver blurs only its background across all three background types",async({page})=>{
  const auth=await login();
  await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),auth);
  await page.goto("/mha-theme-park/screensaver");
  const slider=visualSlider(page,"screensaver.blur");
  await page.locator("mha-theme-park-editor #module-suspension").click();
  await expect(slider).toBeVisible();
  const device=()=>page.evaluate(()=>{
    const id=(document.querySelector("home-assistant") as any).hass.user.id;
    return JSON.parse(localStorage.getItem("mha-theme-park:v2:"+id)??"{}").entries??{};
  });
  const layer=page.locator("dialog[data-mha-saver=preview] [data-mha-saver-background]");
  const clock=page.locator("dialog[data-mha-saver=preview] time");
  const preview=()=>page.getByRole("button",{name:"Aperçu de la veille",exact:true}).click();
  for(const kind of ["solid","gradient","image"]){
    await page.evaluate(kind=>{
      const id=(document.querySelector("home-assistant") as any).hass.user.id;
      const key="mha-theme-park:v2:"+id;
      const old=JSON.parse(localStorage.getItem(key)??"{}");
      const e=(value:any)=>({value,apply:"frontend" as const});
      localStorage.setItem(key,JSON.stringify({revision:(old.revision??0)+1,enabled:true,entries:{"module.screensaver.suspended":e(false),"screensaver.delay":e(7200),"screensaver.clock":e(true),"screensaver.kind":e(kind),"screensaver.color":e("#123456"),"screensaver.end":e("#abcdef"),"screensaver.image":e("/local/test-background.png")}}));
    },kind);
    await page.reload();
    await expect(slider).toBeVisible();
    await preview();
    await expect(layer).toHaveCSS("filter","none");
    await expect(layer).toHaveCSS("top","0px");
    await page.keyboard.press("Escape");
    await expect.poll(()=>page.locator('mha-theme-park-editor ha-slider[id="screensaver.blur"]').evaluate((el:any)=>el.step)).toBe(5);
    await setVisualSlider(slider,5);
    await expect.poll(async()=> (await device())["screensaver.blur"]?.value).toBe("1.6px");
    await expect(page.locator('mha-theme-park-editor [data-setting="screensaver.blur"] output')).toHaveText("5 %");
    await setVisualSlider(slider,50);
    await expect.poll(async()=> (await device())["screensaver.blur"]?.value).toBe("16px");
    await preview();
    await expect(layer).toHaveCSS("filter","blur(16px)");
    await expect(layer).toHaveCSS("top","-48px");
    await expect(clock).toHaveCSS("filter","none");
    await expect(page.locator("dialog[data-mha-saver=preview] button")).toHaveCSS("filter","none");
    if(kind==="solid")await expect(layer).toHaveCSS("background-color","rgb(18, 52, 86)");
    if(kind==="gradient")await expect(layer).toHaveCSS("background-image",/linear-gradient/);
    if(kind==="image")await expect(layer).toHaveCSS("background-image",/test-background\.png/);
    await page.keyboard.press("Escape");
    await page.reload();
    await preview();
    await expect(layer).toHaveCSS("filter","blur(16px)");
    await page.keyboard.press("Escape");
    await setVisualSlider(slider,0);
    await expect.poll(async()=> (await device())["screensaver.blur"]?.value).toBe("0px");
    await preview();
    await expect(layer).toHaveCSS("filter","none");
    await page.keyboard.press("Escape");
  }
});
