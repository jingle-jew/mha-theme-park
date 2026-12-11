import {localLab} from "./local-preferences";
import {expect,test} from "@playwright/test";
import {login,connect} from "../lab/provision.mjs";
import {visualSlider,setVisualSlider} from "./visual-controls";

test("three-position shape preset slider previews, saves and handles custom radii",async({page})=>{
  const auth=await login(),ws=await connect(auth);
  const before=await ws.call<any>({type:"mha_theme_park/get"});
  const {read}=await localLab(page,auth,ws);
  await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),auth);
  try{
    await page.goto("/mha-theme-park/shapes");
    const editor=page.locator("mha-theme-park-editor");
    await editor.locator("#module-suspension").click();
    const slider=visualSlider(page,"shape-preset");
    const section=editor.locator('section[aria-labelledby="shapes-title"]');
    const status=section.getByRole("status");
    const card=section.locator(".shape-demo-card");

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

    await expect.poll(async()=> (await read()).entries["shape.cards"]?.value).toBe("30px");
    await page.reload();
    await expect(status).toHaveText("Rond");
    await expect(slider).toHaveAttribute("aria-valuenow","2");
  }finally{
    ws.close();
  }
});
