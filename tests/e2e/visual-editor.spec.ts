import {localLab} from "./local-preferences";
import {expect,test} from "@playwright/test";
import {login,connect} from "../lab/provision.mjs";
import {swatch,visualSlider,expectSwatch,setVisualSlider} from "./visual-controls";

test("native color sliders and integer sliders persist correct local units",async({page})=>{
  const auth=await login(),ws=await connect(auth);
  await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),auth);
  const before=await ws.call<any>({type:"mha_theme_park/get"});
  const {read}=await localLab(page,auth,ws);
  const editor=page.locator("mha-theme-park-editor");
  const activate=()=>editor.locator("#module-suspension").click();
  try{
    await page.goto("/mha-theme-park/cards");
    await activate();
    const blur=visualSlider(page,"cards.blur"),opacity=visualSlider(page,"cards.opacity");
    await expect(blur).toBeVisible();
    await expect(blur).toHaveAttribute("aria-valuemax","100");
    await expect(opacity).toHaveAttribute("aria-valuemin","0");
    await setVisualSlider(blur,50);
    await expect(editor.locator('[data-setting="cards.blur"] output')).toHaveText("50 %");
    await setVisualSlider(opacity,75);
    await expect(editor.locator('[data-setting="cards.opacity"] output')).toHaveText("75 %");
    expect(await ws.call({type:"mha_theme_park/get"})).toEqual(before);
    await expect.poll(async()=> (await read()).entries["cards.blur"]?.value).toBe("16px");
    await expect.poll(async()=> (await read()).entries["cards.opacity"]?.value).toBe(75);
    await page.goto("/mha-theme-park/palette");
    await activate();
    const color=swatch(page,"palette.primary");
    await expect(color).toBeVisible();
    await expect(editor.locator('ha-dialog input[type="color"]')).toHaveCount(0);
    await color.click();
    const modal=editor.locator("ha-dialog");
    const hue=visualSlider(page,"advanced-color-hue"),tone=visualSlider(page,"advanced-color-tone");
    await expect(hue).toBeVisible();
    await setVisualSlider(hue,120);
    await tone.press("Home");
    await expect(modal.locator(".color-sample span")).toHaveCSS("background-color","rgb(0, 0, 0)");
    await tone.press("End");
    await expect(modal.locator(".color-sample span")).toHaveCSS("background-color","rgb(255, 255, 255)");
    await setVisualSlider(visualSlider(page,"advanced-color-alpha"),0);
    await expect(modal.locator('label[for="advanced-color-alpha"] output')).toHaveText("0 %");
    await modal.getByRole("button",{name:"Appliquer",exact:true}).click();
    await expectSwatch(page,"palette.primary","#ffffff00");
    await expect.poll(async()=> (await read()).entries["palette.primary"]?.value).toBe("#ffffff00");
    await page.goto("/mha-theme-park/shapes");
    await activate();
    const radius=visualSlider(page,"shape.cards");
    await expect(radius).toHaveAttribute("aria-valuemax","80");
    await radius.press("End");
    await expect(editor.locator('[data-setting="shape.cards"] output')).toHaveText("80");
    await radius.press("ArrowLeft");
    await expect(editor.locator('[data-setting="shape.cards"] output')).toHaveText("79");
    await expect.poll(async()=> (await read()).entries["shape.cards"]?.value).toBe("79px");
    expect(await ws.call({type:"mha_theme_park/get"})).toEqual(before);
  }finally{
    ws.close();
  }
});
