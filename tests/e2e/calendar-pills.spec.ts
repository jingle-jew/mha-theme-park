import {coreVersion,localLab,writeValues} from "./local-preferences";
import {expect,test,type Page} from "@playwright/test";
import {login,connect} from "../lab/provision.mjs";

async function appearance(page:Page,enabled:boolean,todo=false){
  await writeValues(page,{"native.calendar":enabled,"native.todo":todo});
}
test("calendar pills retain native selection and use the individual calendar color",async({page})=>{
  await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),await login());
  await page.goto("/calendar");
  test.skip((await coreVersion(page)).startsWith("2026.11."),"Legacy calendar components retain native fallback.");
  const panel=page.locator("ha-panel-calendar");
  const row=panel.locator('ha-list-selectable[slot="pane"] ha-list-item-option').first();
  await expect(row).toBeVisible();
  const checkbox=row.locator('[part="checkbox"]');
  await appearance(page,false);
  await expect(checkbox).toBeVisible();
  const nativeRadius=await row.evaluate(e=>getComputedStyle(e).borderRadius);
  const nativeBaseRadius=await row.locator('[part="base"]').evaluate(e=>getComputedStyle(e).borderRadius);
  const pillRadius=await row.evaluate(e=>{
    const probe=document.createElement("span");
    probe.style.cssText="position:fixed;display:block;visibility:hidden;border-radius:var(--ha-border-radius-pill,9999px)";
    e.shadowRoot!.append(probe);const radius=getComputedStyle(probe).borderTopLeftRadius;probe.remove();return radius;
  });
  const color=await row.locator("ha-state-icon").evaluate(e=>(e as HTMLElement).style.getPropertyValue("--icon-primary-color").trim());
  expect(color).not.toBe("");
  await appearance(page,true);
  await expect(checkbox).toBeHidden();
  await expect(row).toHaveCSS("border-radius",pillRadius);
  await expect(row.locator('[part="base"]')).toHaveCSS("border-radius",pillRadius);
  await expect.poll(()=>row.evaluate(e=>getComputedStyle(e).getPropertyValue("--mha-calendar-color").trim())).toBe(color);
  const expected=await row.evaluate((e,color)=>{
    const probe=document.createElement("span");
    probe.style.color=color;
    probe.style.backgroundColor=`color-mix(in srgb,${color} 15%,transparent)`;
    probe.style.cssText+=";position:fixed;display:block;visibility:hidden";
    e.shadowRoot!.append(probe);
    const s=getComputedStyle(probe),result={color:s.color,bg:s.backgroundColor};
    probe.remove();return result;
  },color);
  const selected=()=>panel.evaluate((e:any)=>e._selectedCalendars.map((c:any)=>c.entity_id));
  const original=await row.getAttribute("aria-selected");
  if(original!=="true")await row.click();
  await page.mouse.move(1100,100);
  await expect(row).toHaveAttribute("aria-selected","true");
  await expect(row).toHaveCSS("background-color",expected.bg);
  await expect(row).toHaveCSS("color",expected.color);
  const before=await selected();
  await row.click();
  await page.mouse.move(1100,100);
  await expect(row).toHaveAttribute("aria-selected","false");
  await expect(row.locator("ha-state-icon")).toHaveCSS("opacity","0.45");
  await expect(row).toHaveCSS("background-color","rgba(0, 0, 0, 0)");
  await expect.poll(async()=>(await selected()).length).toBe(before.length-1);
  await row.click();
  await page.mouse.move(1100,100);
  await expect(row).toHaveAttribute("aria-selected","true");
  await expect(row).toHaveCSS("background-color",expected.bg);
  await expect.poll(selected).toEqual(before);
  if(original!=="true")await row.click();
  await appearance(page,false,true);
  await expect(checkbox).toBeVisible();
  await expect(row).toHaveCSS("border-radius",nativeRadius);
  await expect(row.locator('[part="base"]')).toHaveCSS("border-radius",nativeBaseRadius);
});

test("calendar navigation is ordered and independent of task styling",async({page})=>{
  await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),await login());
  await page.goto("/calendar");
  const calendar=page.locator("ha-full-calendar");
  const prev=calendar.locator(".header .prev"),today=calendar.locator(".header .today"),next=calendar.locator(".header .next");
  await expect(today).toBeVisible();
  await appearance(page,true);
  const title=calendar.locator(".header h1");
  for(const width of [1280,320,390]){
    await page.setViewportSize({width,height:840});
    await expect.poll(async()=>{
      const [a,b,c]=await Promise.all([prev.boundingBox(),today.boundingBox(),next.boundingBox()]);
      if(width<600){
        const period=await title.boundingBox(),views=await calendar.locator(".header ha-button-toggle-group").boundingBox();
        if(!a||!b||!c||!period||!views)return false;
        const center=(box:typeof a)=>box.y+box.height/2;
        return Math.abs(period.x+period.width/2-width/2)<2 && a.x+a.width<=period.x+1 &&
          period.x+period.width<=c.x+1 && Math.abs(center(a)-center(period))<4 &&
          Math.abs(center(c)-center(period))<4 && b.y>=period.y+period.height &&
          b.x+b.width<=views.x+1 && Math.abs(center(b)-center(views))<5 && views.x+views.width<=width;
      }
      return !!a&&!!b&&!!c&&a.x+a.width<=b.x+1&&b.x+b.width<=c.x+1&&Math.abs(a.y+a.height/2-b.y-b.height/2)<3&&Math.abs(c.y+c.height/2-b.y-b.height/2)<3;
    }).toBe(true);
    await today.click();
    const initial=await title.innerText();
    await next.click();
    await expect(title).not.toHaveText(initial);
    await prev.click();
    await expect(title).toHaveText(initial);
    await next.click();
    await today.click();
    await expect(title).toHaveText(initial);
  }
  await page.setViewportSize({width:1280,height:840});
  await appearance(page,false,true);
  await expect.poll(async()=> (await today.boundingBox())!.x < (await prev.boundingBox())!.x).toBe(true);
});

test("calendar toggle can be saved independently in Global",async({page})=>{
  const auth=await login(),ws=await connect(auth);
  const {read,write}=await localLab(page,auth,ws);
  try{
    await write({"native.todo":{value:true,apply:"frontend"}});
    await page.goto("/mha-theme-park/global");
    const row=page.locator('mha-theme-park-editor [data-setting="native.calendar"]');
    const toggle=row.locator("ha-switch");
    await expect(row).toContainText("Mise en forme du Calendrier");
    await expect.poll(()=>toggle.evaluate((e:any)=>e.checked)).toBe(true);
    await toggle.click();
    await expect.poll(async()=> (await read()).entries["native.calendar"]?.value).toBe(false);
    await page.goto("/calendar");
    test.skip((await coreVersion(page)).startsWith("2026.11."),"Legacy calendar components retain native fallback.");
    await expect(page.locator('ha-panel-calendar ha-list-item-option [part="checkbox"]').first()).toBeVisible();
  }finally{
    ws.close();
  }
});

test("mobile calendar menu keeps HA selection, color and creation action",async({page})=>{
  await page.setViewportSize({width:360,height:800});
  await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),await login());
  await page.goto("/calendar");
  test.skip((await coreVersion(page)).startsWith("2026.11."),"Legacy calendar components retain native fallback.");
  const menu=page.locator('ha-panel-calendar ha-dropdown[slot="title"]');
  const trigger=menu.locator('[slot="trigger"]');
  const row=menu.locator('ha-dropdown-item[type="checkbox"]').first();
  const check=row.locator('[part="checkmark"]');
  await appearance(page,true);
  await trigger.click();
  await expect(row).toBeVisible();
  await expect(check).toBeHidden();
  await expect(menu.locator('ha-dropdown-item[type="normal"]')).toBeVisible();
  const color=await row.locator("ha-state-icon").evaluate(e=>(e as HTMLElement).style.getPropertyValue("--icon-primary-color"));
  expect(color).toBeTruthy();
  await expect.poll(()=>row.evaluate(e=>getComputedStyle(e).getPropertyValue("--mha-calendar-color").trim())).toBe(color);
  const initial=await row.getAttribute("aria-checked");
  await row.click();
  await expect(row).toHaveAttribute("aria-checked",String(initial!=="true"));
  const icon=row.locator("ha-state-icon");
  await expect(icon).toHaveCSS("opacity",initial==="true"?"0.45":"1");
  if(await trigger.getAttribute("aria-expanded")==="false")await trigger.click();
  await row.press("Enter");
  await expect(row).toHaveAttribute("aria-checked",initial!);
  await expect(icon).toHaveCSS("opacity",initial==="true"?"1":"0.45");
  await appearance(page,false);
  if(await trigger.getAttribute("aria-expanded")==="false")await trigger.click();
  await expect(check).toBeVisible();
});
