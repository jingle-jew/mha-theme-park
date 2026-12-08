import {expect,test} from "@playwright/test";
import {login,connect} from "../lab/provision.mjs";
import {visualSlider,setVisualSlider} from "./visual-controls";

test("three-position shape preset slider previews, saves and handles custom radii",async({page})=>{
  const auth=await login(),ws=await connect(auth);
  const before=await ws.call<any>({type:"mha_theme_park/get"});
  const prior=before.documents.find((d:any)=>d.owner==="personal"&&d.dashboard==="");
  await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),auth);
  try{
    await page.goto("/mha-theme-park/shapes");
    const editor=page.locator("mha-theme-park-editor");
    const slider=visualSlider(page,"shape-preset");
    const section=editor.locator('section[aria-labelledby="shapes-title"]');
    const status=section.getByRole("status");
    const card=section.locator(".shape-demo-card");
    const save=editor.getByRole("button",{name:"Enregistrer",exact:true});
    await expect(slider).toBeVisible();
    await expect(slider).toHaveAttribute("aria-valuemin","0");
    await expect(slider).toHaveAttribute("aria-valuemax","2");
    await expect(section.locator(".shape-marks")).toHaveText("NetÉquilibréRond");
    await slider.press("Home");
    await expect(status).toHaveText("Net");
    await expect(card).toHaveCSS("border-radius","8px");
    await slider.press("ArrowRight");
    await expect(status).toHaveText("Équilibré");
    await expect(card).toHaveCSS("border-radius","20px");
    await slider.press("End");
    await expect(status).toHaveText("Rond");
    await expect(card).toHaveCSS("border-radius","30px");
    await expect(visualSlider(page,"shape.buttons")).toHaveAttribute("aria-valuenow","32");
    expect(await ws.call({type:"mha_theme_park/get"})).toEqual(before);
    await setVisualSlider(visualSlider(page,"shape.cards"),27);
    await expect(status).toHaveText("Personnalisé");
    await expect(card).toHaveCSS("border-radius","27px");
    await expect(section.locator(".shape-marks [data-selected]")).toHaveCount(0);
    await section.getByRole("button",{name:"Appliquer Équilibré"}).click();
    await expect(status).toHaveText("Équilibré");
    await expect(card).toHaveCSS("border-radius","20px");
    await page.setViewportSize({width:390,height:844});
    await slider.press("End");
    await expect(status).toHaveText("Rond");
    await expect(save).toBeVisible();
    await save.click();
    await expect.poll(async()=> (await ws.call<any>({type:"mha_theme_park/get"})).documents.find((d:any)=>d.owner==="personal"&&d.dashboard==="")?.entries["shape.cards"]?.value).toBe("30px");
    await page.reload();
    await expect(status).toHaveText("Rond");
    await expect(slider).toHaveAttribute("aria-valuenow","2");
  }finally{
    const current=(await ws.call<any>({type:"mha_theme_park/get"})).documents.find((d:any)=>d.owner==="personal"&&d.dashboard==="");
    if(current)await ws.call({type:"mha_theme_park/put",owner:"personal",dashboard:"",revision:current.revision,entries:prior?.entries??{}});
    ws.close();
  }
});
