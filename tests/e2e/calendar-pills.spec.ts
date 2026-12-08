import {expect,test,type Page} from "@playwright/test";
import {login,connect} from "../lab/provision.mjs";

async function appearance(page:Page,enabled:boolean,todo=false){
  await page.evaluate(async({enabled,todo,asset})=>{
    const module=await import((document.querySelector("home-assistant") as any).hass.panels["mha-theme-park"].config._panel_custom.module_url || asset);
    const runtime=Object.values(module).find((v:any)=>v&&typeof v==="object"&&"frontendEnabled" in v) as any;
    if(!runtime)throw Error("Missing runtime");
    runtime.snapshot={schema:1,enabled:true,controlRevision:0,documents:[{owner:"personal",dashboard:"",revision:0,entries:{"native.todo":{value:todo,apply:"frontend"},"native.calendar":{value:enabled,apply:"frontend"},...(enabled?{"shape.buttons":{value:"26px",apply:"frontend"}}:{})}}]};
    runtime.loaded=true;runtime.refresh();runtime.changed();
  },{enabled,todo,asset:"/mha_theme_park/0.1.0-beta.14/mha-theme-park.js"});
}
test("calendar pills retain native selection and use the individual calendar color",async({page})=>{
  await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),await login());
  await page.goto("/calendar");
  const panel=page.locator("ha-panel-calendar");
  const row=panel.locator('ha-list-selectable[slot="pane"] ha-list-item-option').first();
  await expect(row).toBeVisible();
  const checkbox=row.locator('[part="checkbox"]');
  await appearance(page,false);
  await expect(checkbox).toBeVisible();
  const color=await row.locator("ha-state-icon").evaluate(e=>(e as HTMLElement).style.getPropertyValue("--icon-primary-color").trim());
  expect(color).not.toBe("");
  await appearance(page,true);
  await expect(checkbox).toBeHidden();
  await expect(row).toHaveCSS("border-radius","26px");
  await expect(row.locator('[part="base"]')).toHaveCSS("border-radius","26px");
  await expect.poll(()=>row.evaluate(e=>getComputedStyle(e).getPropertyValue("--mha-calendar-color").trim())).toBe(color);
  const expected=await row.evaluate((e,color)=>{
    const probe=document.createElement("span");
    probe.style.color=color;
    probe.style.backgroundColor=`color-mix(in srgb,${color} 15%,transparent)`;
    e.append(probe);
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
  await expect(row).not.toHaveCSS("border-radius","26px");
});

test("calendar navigation is ordered and independent of task styling",async({page})=>{
  await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),await login());
  await page.goto("/calendar");
  const calendar=page.locator("ha-full-calendar");
  const prev=calendar.locator(".header .prev"),today=calendar.locator(".header .today"),next=calendar.locator(".header .next");
  await expect(today).toBeVisible();
  await appearance(page,true);
  for(const width of [1280,390]){
    await page.setViewportSize({width,height:840});
    await expect.poll(async()=>{
      const [a,b,c]=await Promise.all([prev.boundingBox(),today.boundingBox(),next.boundingBox()]);
      return !!a&&!!b&&!!c&&a.x+a.width<=b.x+1&&b.x+b.width<=c.x+1&&Math.abs(a.y+a.height/2-b.y-b.height/2)<3&&Math.abs(c.y+c.height/2-b.y-b.height/2)<3;
    }).toBe(true);
    const title=calendar.locator(".header h1");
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
  const snapshot=await ws.call<any>({type:"mha_theme_park/get"});
  const prior=snapshot.documents.find((d:any)=>d.owner==="personal"&&d.dashboard==="");
  await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),auth);
  try{
    const saved=await ws.call<any>({type:"mha_theme_park/put",owner:"personal",dashboard:"",revision:prior?.revision??0,entries:{"native.todo":{value:true,apply:"frontend"}}});
    expect(saved.documents.find((d:any)=>d.owner==="personal"&&d.dashboard==="").entries["native.todo"].value).toBe(true);
    await page.goto("/mha-theme-park/global");
    const row=page.locator('mha-theme-park-editor [data-setting="native.calendar"]');
    const toggle=row.locator("ha-switch");
    await expect(row).toContainText("Mise en forme du Calendrier");
    await expect.poll(()=>toggle.evaluate((e:any)=>e.checked)).toBe(true);
    await toggle.click();
    await page.locator("mha-theme-park-editor").getByRole("button",{name:"Enregistrer",exact:true}).click();
    await expect.poll(async()=> (await ws.call<any>({type:"mha_theme_park/get"})).documents.find((d:any)=>d.owner==="personal"&&d.dashboard==="").entries["native.calendar"]?.value).toBe(false);
    await page.goto("/calendar");
    await expect(page.locator('ha-panel-calendar ha-list-item-option [part="checkbox"]').first()).toBeVisible();
  }finally{
    const current=(await ws.call<any>({type:"mha_theme_park/get"})).documents.find((d:any)=>d.owner==="personal"&&d.dashboard==="");
    if(current)await ws.call({type:"mha_theme_park/put",owner:"personal",dashboard:"",revision:current.revision,entries:prior?.entries??{}});
    ws.close();
  }
});
