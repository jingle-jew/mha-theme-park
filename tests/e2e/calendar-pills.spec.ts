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
  const menu=page.locator('ha-panel-calendar ha-dropdown[slot="title"] [slot="trigger"]');
  const stamp=page.locator('[data-mha-owned="calendar-today"]');
  for(const width of [1280,320,393,600,393]){
    const current=width<600?stamp:today;
    await page.setViewportSize({width,height:852});
    await expect.poll(async()=>{
      const [a,b,c]=await Promise.all([prev.boundingBox(),current.boundingBox(),next.boundingBox()]);
      if(width<=600){
        const period=await title.boundingBox(),views=await calendar.locator(".header ha-button-toggle-group").boundingBox();
        if(!a||!b||!c||!period||!views)return false;
        const center=(box:typeof a)=>box.y+box.height/2;
        if(width<600){
          const button=await menu.boundingBox();
          const bar=await page.locator("ha-panel-calendar .top-app-bar").boundingBox();
          if(!button||!bar)return false;
          const heading=await page.locator('[data-mha-owned="calendar-title"]').boundingBox();
          return !!heading && heading.x>=48 && heading.x<85 && heading.x+heading.width<b.x &&
            Math.abs(center(b)-center(bar))<3 && b.x>width-70 && period.y>=bar.y+bar.height &&
            Math.abs(period.x+period.width/2-width/2)<2 && Math.abs(center(a)-center(period))<4 &&
            Math.abs(center(c)-center(period))<4 && a.x+a.width<=period.x && period.x+period.width<=c.x &&
            button.y>=period.y+period.height && button.x+button.width<=views.x && Math.abs(center(button)-center(views))<6 &&
            views.x+views.width<=width;
        }
        return Math.abs(period.x+period.width/2-width/2)<2 && a.x+a.width<=period.x+1 &&
          period.x+period.width<=c.x+1 && Math.abs(center(a)-center(period))<4 &&
          Math.abs(center(c)-center(period))<4 && b.y>=period.y+period.height &&
          b.x+b.width<=views.x+1 && Math.abs(center(b)-center(views))<5 && views.x+views.width<=width;
      }
      return !!a&&!!b&&!!c&&a.x+a.width<=b.x+1&&b.x+b.width<=c.x+1&&Math.abs(a.y+a.height/2-b.y-b.height/2)<3&&Math.abs(c.y+c.height/2-b.y-b.height/2)<3;
    }).toBe(true);
    await current.click();
    const initial=await title.innerText();
    await next.click();
    await expect(title).not.toHaveText(initial);
    await prev.click();
    await expect(title).toHaveText(initial);
    await next.click();
    await current.click();
    await expect(title).toHaveText(initial);
  }
  await appearance(page,false,true);
  await expect(stamp).toHaveCount(0);
  await expect(today).toBeVisible();
  await expect(page.locator('ha-panel-calendar ha-icon-button[slot="actionItems"]')).toBeVisible();
  await page.setViewportSize({width:1280,height:840});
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

test("mobile calendar delegates refresh and keeps today's date when navigating",async({page})=>{
  await page.setViewportSize({width:393,height:852});
  await page.addInitScript(a=>{
    localStorage.setItem("hassTokens",JSON.stringify(a));
    localStorage.setItem("selectedLanguage",JSON.stringify("fr"));
  },await login());
  await page.goto("/calendar");
  await appearance(page,true);
  const panel=page.locator("ha-panel-calendar");
  const stamp=panel.locator('[data-mha-owned="calendar-today"]');
  await expect(panel.locator('[data-mha-owned="calendar-title"]')).toHaveText("Calendrier");
  const day=await panel.evaluate((e:any)=>new Intl.DateTimeFormat("fr",{
    day:"numeric",timeZone:e.hass.locale.time_zone==="server"?e.hass.config.time_zone:undefined
  }).format(new Date()));
  await expect(stamp).toHaveText(day);
  await panel.locator(".header .next").click();
  await expect(stamp).toHaveText(day);
  const native=panel.locator('ha-icon-button[slot="actionItems"]:not([data-mha-owned])');
  await expect(native).toBeHidden();
  await native.evaluate(e=>e.addEventListener("click",()=>e.setAttribute("data-clicked",String(Number(e.getAttribute("data-clicked"))+1))));
  const menu=panel.locator('ha-dropdown[slot="title"]');
  await menu.locator('[slot="trigger"]').click();
  const refresh=menu.locator('[data-mha-owned="calendar-refresh"]');
  await expect(refresh).toHaveText("Actualiser");
  const items=menu.locator("ha-dropdown-item");
  await expect(items.first()).toBeFocused();
  await page.keyboard.press("End");
  await expect(items.last()).toBeFocused();
  if(!await items.last().getAttribute("data-mha-owned"))await page.keyboard.press("ArrowUp");
  await expect(refresh).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(native).toHaveAttribute("data-clicked","1");
  await expect(refresh).toBeHidden();
  await menu.locator('[slot="trigger"]').click();
  await refresh.click();
  await expect(native).toHaveAttribute("data-clicked","2");
  await expect(refresh).toBeHidden();
  await appearance(page,false);
  await expect(refresh).toHaveCount(0);
  await expect(native).toBeVisible();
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
  await expect(menu.locator('ha-dropdown-item[type="normal"]:not([data-mha-owned])')).toBeVisible();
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

test("calendar palette follows native events and restores the original colors",async({page})=>{
  const auth=await login();
  await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),auth);
  await page.goto("/calendar");
  test.skip((await coreVersion(page)).startsWith("2026.11."),"Legacy calendar components retain native fallback.");
  const rows=page.locator('ha-panel-calendar [slot="pane"] > ha-list-item-option');
  await expect(rows.first()).toBeVisible();
  const event=page.locator('ha-full-calendar #calendar [style*="--fc-event-color:"]').filter({hasText:'Theme Park palette test'}).first();
  const colors={"palette.primary":"#122334","palette.accent":"#fedcba"};
  const token=(item:typeof rows,key:string)=>item.evaluate((e,k)=>getComputedStyle(e).getPropertyValue(k).trim(),key);
  const first=rows.first().locator("ha-state-icon");
  const native=await token(first,"--icon-primary-color");
  const entity_id=await rows.first().evaluate((e:any)=>e.value);
  await ensureCalendarEvent(page,auth,entity_id);
  await expect(event).toBeVisible();
  const original=await token(event,"--fc-event-color");
  await writeValues(page,colors);
  await expect.poll(()=>token(first,"--icon-primary-color")).toBe("#122334");
  await expect.poll(()=>token(event,"--fc-event-color")).toBe("#122334");
  await expect.poll(()=>token(event,"--fc-event-contrast-color")).toBe("white");
  await expect(event).toHaveCSS("background-color","rgb(18, 35, 52)");
  await writeValues(page,{...colors,"palette.calendars@light":{[entity_id]:"#ffccbb"}});
  await expect(event).toHaveCSS("background-color","rgb(255, 204, 187)");
  await expect.poll(()=>token(first,"--icon-primary-color")).toBe("#ffccbb");
  await expect.poll(()=>token(event,"--fc-event-contrast-color")).toBe("black");
  await writeValues(page,{...colors,"module.palette.suspended":true});
  await expect.poll(()=>token(event,"--fc-event-color")).toBe(original);
  await expect(event).not.toHaveClass(/mha-calendar-/);
  await writeValues(page,colors);
  await expect(event).toHaveCSS("background-color","rgb(18, 35, 52)");
  await expect(rows.first().locator('[part="checkbox"]')).toBeVisible();
  if(await rows.count()>1){
    const second=rows.nth(1).locator("ha-state-icon");
    await expect.poll(()=>token(second,"--icon-primary-color")).not.toBe("#122334");
    const secondColor=await token(second,"--icon-primary-color");
    await rows.first().click();
    await expect.poll(()=>token(second,"--icon-primary-color")).toBe(secondColor);
    await rows.first().click();
  }
  await writeValues(page,{...colors,"native.calendar":true});
  await expect(rows.first()).toHaveCSS("color","rgb(18, 35, 52)");
  await page.setViewportSize({width:390,height:844});
  const mobile=page.locator('ha-dropdown[slot="title"] ha-dropdown-item[type="checkbox"] ha-state-icon').first();
  await expect.poll(()=>token(mobile,"--icon-primary-color")).toBe("#122334");
  await writeValues(page,{});
  await expect.poll(()=>token(mobile,"--icon-primary-color")).toBe(native);
  await expect.poll(()=>token(event,"--fc-event-color")).toBe(original);
});

test("calendar colors are editable below States and can follow the palette again",async({page})=>{
  const auth=await login(),ws=await connect(auth);
  try{
    const {read}=await localLab(page,auth,ws);
    await writeValues(page,{"palette.primary":"#123456"});
    await page.goto("/mha-theme-park/palette");
    const editor=page.locator("mha-theme-park-editor");
    const section=editor.locator('[data-section="section.states"] + [data-section="section.calendars"]');
    await expect(section.locator("h3")).toHaveText("Calendriers");
    const row=section.locator("[data-setting]").first();
    const id=(await row.getAttribute("data-setting"))!;
    const swatch=row.locator("button.visual-color-swatch");
    await expect(swatch.locator("span")).toHaveCSS("background-color","rgb(18, 52, 86)");
    await swatch.click();
    await expect(editor.getByRole("group",{name:"Calendriers",exact:true}).locator(".color-palette-swatch")).toHaveCount(12);
    await editor.locator("#native-color-picker").fill("#bb3344");
    await editor.getByRole("button",{name:"Appliquer",exact:true}).click();
    for(const mode of ["light","dark"])
      await expect.poll(async()=>(await read()).entries["palette.calendars@"+mode]?.value).toEqual({[id]:"#bb3344"});
    await page.goto("/calendar");
    if(!(await coreVersion(page)).startsWith("2026.11.")){
      const icon=page.locator('ha-panel-calendar [slot="pane"] > ha-list-item-option ha-state-icon');
      await expect.poll(()=>icon.evaluateAll((icons,key)=>{
        const match=icons.find((i:any)=>i.stateObj.entity_id===key);
        return match && getComputedStyle(match).getPropertyValue("--icon-primary-color").trim();
      },id)).toBe("#bb3344");
    }
    await page.goto("/mha-theme-park/palette");
    await page.setViewportSize({width:390,height:844});
    await swatch.click();
    await editor.getByRole("button",{name:"Suivre la palette",exact:true}).click();
    await expect.poll(async()=>(await read()).entries["palette.calendars@light"]).toBeUndefined();
    await expect(swatch.locator("span")).toHaveCSS("background-color","rgb(18, 52, 86)");
  }finally{ws.close();}
});

async function ensureCalendarEvent(page:Page,auth:Awaited<ReturnType<typeof login>>,entity_id:string){
  const date=(offset:number)=>new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Toronto"}).format(Date.now()+offset*86400000);
  const ws=await connect(auth);
  try{
    const title="Theme Park palette test";
    const events=await page.request.get(auth.hassUrl+"/api/calendars/"+entity_id,{
      params:{start:date(-1)+"T00:00:00Z",end:date(2)+"T00:00:00Z"},
      headers:{Authorization:"Bearer "+auth.access_token}
    });
    if(!(await events.json()).some((item:{summary:string})=>item.summary===title)){
      await ws.call({type:"call_service",domain:"calendar",service:"create_event",
        service_data:{entity_id,start_date:date(0),end_date:date(1),summary:title}});
      await page.reload();
    }
  }finally{ws.close();}
}

test("mobile calendar days inherit card surfaces and clear overrides",async({page})=>{
  const auth=await login();
  await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),auth);
  await page.goto("/calendar");
  test.skip((await coreVersion(page)).startsWith("2026.11."),"Legacy lab lacks the calendar fixture.");
  const row=page.locator('ha-panel-calendar [slot="pane"] > ha-list-item-option').first();
  await ensureCalendarEvent(page,auth,await row.evaluate((e:any)=>e.value));
  await page.setViewportSize({width:393,height:852});
  await writeValues(page,{"native.calendar":true});
  const calendar=page.locator("ha-full-calendar");
  await calendar.locator(".header ha-button-toggle-group button").last().click();
  const day=calendar.locator(".ha-fc-list-day").first();
  await expect(day).toBeVisible();
  const initial=await day.evaluate(e=>getComputedStyle(e).backgroundColor);
  await writeValues(page,{"native.calendar":true,"cards.color":"#123456","cards.opacity":50,
    "cards.blur":"8px","cards.shadow":"soft","cards.borderWidth":"3px","cards.border":"#abcdef"});
  await expect(day).toHaveCSS("backdrop-filter","blur(8px)");
  await expect(day).toHaveCSS("border-top-width","3px");
  await expect(day).toHaveCSS("border-top-color","rgb(171, 205, 239)");
  await expect(day).not.toHaveCSS("box-shadow","none");
  await expect(day).not.toHaveCSS("background-color",initial);
  await writeValues(page,{"native.calendar":true,"cards.opacity":0,"cards.blur":"0px","cards.shadow":"none","cards.borderWidth":"0px"});
  await expect(day).toHaveCSS("border-top-width","0px");
  await expect(day).toHaveCSS("box-shadow","none");
  await expect(day).toHaveCSS("backdrop-filter","blur(0px)");
  await writeValues(page,{"native.calendar":true});
  await expect(day).toHaveCSS("background-color",initial);
});
