import { expect,test,type Page } from "@playwright/test";
import { build } from "vite";
import { resolve } from "node:path";
import { login } from "../lab/provision.mjs";

let bundle:string;
test.beforeAll(async()=>{
  const result=await build({configFile:false,logLevel:"silent",build:{write:false,target:"es2022",minify:false,lib:{entry:resolve("tests/lab/native-ui-fixture.ts"),formats:["es"],fileName:"native-ui-fixture"}}});
  const output=(Array.isArray(result)?result[0]:result) as {output:{type:string;code?:string}[]};
  bundle=output.output.find(chunk=>chunk.type==="chunk")!.code!;
});
async function mount(page:Page,fallback=false){
  const auth=await login();
  await page.addInitScript(tokens=>localStorage.setItem("hassTokens",JSON.stringify(tokens)),auth);
  await page.route("**/native-ui-fixture.js",route=>route.fulfill({contentType:"application/javascript",body:bundle}));
  await page.goto("/mha-theme-park");
  await page.locator("mha-theme-park-editor").evaluate(async(editor,forceFallback)=>{
    const path="/native-ui-fixture.js";
    const fixture=(await import(path)).mount(editor,forceFallback);
    await fixture.updateComplete;
  },fallback);
  return page.locator("mha-native-lab-fixture");
}
test("foundation renders HA components and normalizes edits without persistence",async({page})=>{
  const fixture=await mount(page);
  await expect(fixture.locator("ha-card")).toBeVisible();
  await expect(fixture.locator("ha-settings-row")).toBeVisible();
  await expect(fixture.locator("ha-alert")).toBeVisible();
  await expect(fixture.locator("ha-selector-color_rgb")).toBeAttached();
  await expect(fixture.locator("ha-selector-time")).toBeAttached();
  await expect(fixture.locator("ha-selector-entity")).toBeAttached();
  await expect(fixture.locator("ha-selector-icon")).toBeAttached();
  expect(await fixture.evaluate((e:any)=>e.events)).toEqual([]);
  await fixture.locator("#native-text input").fill("edited");
  await fixture.locator("#native-number input").fill("42");
  await fixture.locator("#native-choice").click();
  await fixture.locator("#native-choice ha-dropdown-item").filter({hasText:"Beta"}).click();
  await fixture.locator("#native-enabled input").press("Space");
  await fixture.locator("#native-check input").press("Space");
  await fixture.locator("#native-slider").getByRole("slider").press("ArrowRight");
  await fixture.locator("#native-rgb input[type=color]").fill("#446688");
  await fixture.locator("#native-multiline textarea").fill("one\ntwo");
  await expect.poll(()=>fixture.evaluate((e:any)=>e.values)).toMatchObject({text:"edited",number:"42",choice:"b",enabled:true,check:true,slider:31,rgb:[68,102,136],multiline:"one\ntwo"});
  const changes=await fixture.evaluate((e:any)=>e.events);
  expect(changes).toContainEqual(["rgb",[68,102,136]]);
  expect(changes.filter((e:unknown[])=>e[0]==="multiline")).toEqual([["multiline","one\ntwo"]]);
  await fixture.evaluate(async(e:any)=>{e.programmatic();await e.updateComplete;});
  await expect(fixture.locator("#native-text input")).toHaveValue("external");
  expect(await fixture.evaluate((e:any)=>e.events)).toEqual(changes);
  await fixture.getByText("Open dialog",{exact:true}).click();
  await expect(fixture.locator("#fixture-dialog-content")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect.poll(()=>fixture.evaluate((e:any)=>e.values.open)).toBe(false);
});
test("foundation fallback preserves typed values and disabled behavior",async({page})=>{
  const fixture=await mount(page,true);
  await expect(fixture.locator("ha-input,ha-select,ha-slider,ha-selector")).toHaveCount(0);
  await fixture.locator("#native-text").fill("edited");
  await fixture.locator("#native-choice").selectOption("b");
  await fixture.locator("#native-enabled").check();
  await fixture.locator("#native-slider").fill("0");
  await fixture.locator("#native-rgb").fill("#446688");
  await fixture.locator("#native-time").fill("08:30");
  await expect.poll(()=>fixture.evaluate((e:any)=>e.values)).toMatchObject({text:"edited",choice:"b",enabled:true,slider:0,rgb:[68,102,136],time:"08:30"});
  await fixture.evaluate(async(e:any)=>{e.disabled=true;e.requestUpdate();await e.updateComplete;});
  await expect(fixture.locator("#native-text")).toBeDisabled();
  await expect(fixture.getByRole("button",{name:"Open dialog"})).toBeDisabled();
});

for (const fallback of [false, true]) test(`text edits survive renders, selection and external replacements (${fallback ? "fallback" : "native"})`, async ({ page }) => {
  const fixture = await mount(page, fallback);
  const field = fixture.locator(fallback ? "#native-text" : "#native-text input");
  const rerender = () => fixture.evaluate(async (e: any) => { e.requestUpdate(); await e.updateComplete; });
  await field.fill("alpha omega");
  await expect.poll(() => fixture.evaluate((e: any) => e.values.text)).toBe("alpha omega");
  await field.evaluate((node: HTMLInputElement) => node.setSelectionRange(6, 11));
  await rerender();
  expect(await field.evaluate((node: HTMLInputElement) => [node.selectionStart, node.selectionEnd])).toEqual([6, 11]);
  await page.keyboard.insertText("beta");
  await expect.poll(() => fixture.evaluate((e: any) => e.values.text)).toBe("alpha beta");
  await field.evaluate((node: HTMLInputElement) => node.setSelectionRange(6, 6));
  for (const char of "new ") {
    await page.keyboard.insertText(char);
    await rerender();
  }
  await expect(field).toHaveValue("alpha new beta");
  expect(await field.evaluate((node: HTMLInputElement) => [node.selectionStart, node.selectionEnd])).toEqual([10, 10]);
  await field.fill("");
  await expect.poll(() => fixture.evaluate((e: any) => e.values.text)).toBe("");
  await rerender();
  await expect(field).toHaveValue("");
  await fixture.evaluate(async (e: any) => { e.programmatic(); await e.updateComplete; });
  await expect(field).toHaveValue("external");
  await fixture.evaluate(async (e: any) => { e.values.text = ""; e.requestUpdate(); await e.updateComplete; });
  await expect(field).toHaveValue("");
});
