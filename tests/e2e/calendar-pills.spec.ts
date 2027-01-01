import {coreVersion,localLab,writeValues} from "./local-preferences";
import {expect,test,type Page} from "@playwright/test";
import {login,connect} from "../lab/provision.mjs";

// Match tests/lab/configuration.yaml even when the runner is already on the next UTC day.
const calendarZone="America/Toronto";
test.use({timezoneId:calendarZone});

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
  await expect.poll(async()=>{
    const [current,previous]=await Promise.all([today.boundingBox(),prev.boundingBox()]);
    return !!current && !!previous && current.x<previous.x;
  }).toBe(true);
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
  // FullCalendar can replace the visible event before its native color resolves.
  await expect.poll(()=>token(event,"--fc-event-color")).not.toBe("");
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
  const today=new Intl.DateTimeFormat("sv-SE",{timeZone:calendarZone}).format(new Date());
  // Add calendar days independently of daylight-saving transitions.
  const date=(offset:number)=>new Date(Date.parse(today+"T00:00:00Z")+offset*86400000).toISOString().slice(0,10);
  const ws=await connect(auth);
  try{
    const title="Theme Park palette test";
    const events=await page.request.get(auth.hassUrl+"/api/calendars/"+entity_id,{
      params:{start:date(-1)+"T00:00:00Z",end:date(2)+"T00:00:00Z"},
      headers:{Authorization:"Bearer "+auth.access_token}
    });
    expect(events.ok()).toBeTruthy();
    if(!(await events.json()).some((item:{summary:string;start:{date?:string}})=>
      item.summary===title && item.start.date===today)){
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

async function choosePhoneView(page:Page,index:number){
  const menu=page.locator("ha-dropdown[data-mha-drawer]");
  const trigger=menu.locator('[slot="trigger"]');
  await trigger.click();
  const view=menu.locator('[data-mha-owned="calendar-view"]').nth(index);
  await view.click();
  await expect(view).toBeHidden();
  await expect(view).toHaveAttribute("aria-current","true");
}

test.describe("phone agenda",()=>{
  test.use({userAgent:"Mozilla/5.0 (Linux; Android 16; Mobile)"});
  test("list cards preserve native event buttons and keep the header in place",async({page})=>{
    const auth=await login();
    await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),auth);
    await page.goto("/calendar");
    test.skip((await coreVersion(page)).startsWith("2026.11."),"Legacy lab lacks the calendar fixture.");
    const row=page.locator('ha-panel-calendar [slot="pane"] > ha-list-item-option').first();
    await ensureCalendarEvent(page,auth,await row.evaluate((e:any)=>e.value));
    await page.setViewportSize({width:393,height:852});
    await writeValues(page,{"native.calendar":true});
    const today=page.locator('[data-mha-owned="calendar-today"]');
    await expect(today).toBeVisible();
    const header=await today.boundingBox();
    const calendar=page.locator("ha-full-calendar");
    await choosePhoneView(page,3);
    const event=calendar.locator('[data-mha-owned="continuous-agenda"] button.ha-fc-list-event').first();
    await expect(event).toHaveCSS("background-image",/linear-gradient/);
    expect(await event.evaluate(e=>e.tabIndex)).toBe(0);
    const title=await event.locator(".ha-fc-list-event-title").boundingBox();
    const time=await event.locator(".ha-fc-list-event-time").boundingBox();
    expect(title!.y+title!.height).toBeLessThanOrEqual(time!.y);
    expect(await today.boundingBox()).toEqual(header);
    const card=calendar.locator('[data-mha-owned="continuous-agenda"] ha-card').first();
    await expect.poll(()=>card.evaluate(el=>!!el.shadowRoot)).toBe(true);
    const initial=await card.evaluate(el=>getComputedStyle(el).backgroundColor);
    await writeValues(page,{"native.calendar":true,"cards.borderWidth":"3px","cards.blur":"8px",
      "cards.color":"#123456","cards.border":"#987654","shape.cards":"22px","cards.shadow":"soft"});
    await expect(card).toHaveCSS("border-top-width","3px");
    await expect(card).toHaveCSS("border-top-color","rgb(152, 118, 84)");
    await expect(card).toHaveCSS("backdrop-filter","blur(8px)");
    await expect(card).toHaveCSS("background-color","rgb(18, 52, 86)");
    await expect(card).not.toHaveCSS("box-shadow","none");
    await expect(card).toHaveCSS("border-radius","22px");
    await expect(event).toHaveCSS("border-radius","22px");
    await expect(event).toHaveCSS("background-image",/linear-gradient/);
    await writeValues(page,{"native.calendar":true,"cards.opacity":0});
    await expect(event).toHaveCSS("background-image",/ \/ 0\)/);
    await appearance(page,true);
    await expect(card).toHaveCSS("background-color",initial);
    await writeValues(page,{});
    await expect(event).toHaveCount(0);
    await expect(calendar.locator('#calendar .ha-fc-list-event[role="button"]').first()).toHaveCSS("background-image","none");
    await expect(calendar.locator('[data-mha-owned="calendar-agenda-today"]')).toHaveCount(0);
  });
});

test.describe("phone month",()=>{
  test.use({userAgent:"Mozilla/5.0 (Linux; Android 16; Mobile)",hasTouch:true});
  test("keeps the month open, delegates event details and restores native date clicks",async({page})=>{
    const auth=await login();
    await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),auth);
    await page.goto("/calendar");
    test.skip((await coreVersion(page)).startsWith("2026.11."),"Legacy lab lacks the calendar fixture.");
    const row=page.locator('ha-panel-calendar [slot="pane"] > ha-list-item-option').first();
    await ensureCalendarEvent(page,auth,await row.evaluate((e:any)=>e.value));
    await page.setViewportSize({width:393,height:852});
    await appearance(page,true);
    const cal=page.locator("ha-full-calendar");
    const today=page.locator('[data-mha-owned="calendar-today"]');
    await expect(today).toBeVisible();
    const header=await today.boundingBox();
    await choosePhoneView(page,0);
    const agenda=cal.locator('[data-mha-owned="month-agenda"]');
    const dates=cal.locator('[data-mha-owned="month-date"]:visible');
    await expect(agenda).toBeVisible();
    await expect.poll(()=>dates.count()).toBeGreaterThanOrEqual(28);
    expect(await today.boundingBox()).toEqual(header);
    const other=dates.locator('..').filter({hasNot:page.locator('[aria-pressed="true"]')}).first();
    const target=await other.getAttribute("data-date");
    await other.locator("button[data-mha-owned]").tap();
    await expect(agenda.locator("h2")).toContainText(String(Number(target!.slice(-2))));
    await expect(cal.locator(`[data-date="${target}"] button[data-mha-owned]`)).toHaveAttribute("aria-pressed","true");
    await swipePeriod(page,-140);
    await expect(cal.locator(".ha-fc-dayGridMonth")).toBeVisible();
    await today.click();
    await expect(cal.locator('[aria-current="date"] [aria-pressed="true"]')).toBeVisible();
    const fixtureDay=()=>cal.evaluate((h:any)=>h.calendar.getEvents()
      .find((e:any)=>e.title==="Theme Park palette test")?.startStr.slice(0,10));
    await expect.poll(fixtureDay).toBeTruthy();
    const fixture=cal.locator(`[data-date="${await fixtureDay()}"] button[data-mha-owned]`);
    await expect(fixture.locator("i").first()).toBeVisible();
    await fixture.tap();
    const card=agenda.locator("ha-card").filter({hasText:"Theme Park palette test"}).first();
    const event=card.locator("button.ha-fc-list-event");
    await expect(event).toBeVisible();
    const tint=await event.evaluate(el=>getComputedStyle(el).backgroundImage);
    expect(tint).toContain("linear-gradient");
    await writeValues(page,{"native.calendar":true,"shape.cards":"19px","cards.borderWidth":"3px",
      "cards.color":"#123456","cards.blur":"8px","cards.shadow":"soft"});
    await expect(card).toHaveCSS("border-radius","19px");
    await expect(card).toHaveCSS("border-top-width","3px");
    await expect(card).toHaveCSS("background-color","rgb(18, 52, 86)");
    await expect(card).toHaveCSS("backdrop-filter","blur(8px)");
    await expect(card).not.toHaveCSS("box-shadow","none");
    await expect(event).toHaveCSS("background-image",tint);
    await expect(fixture).toHaveAttribute("aria-pressed","true");
    await event.click();
    await expect(page.locator("dialog-calendar-event-detail").getByText("Theme Park palette test")).toBeVisible();
    await page.keyboard.press("Escape");
    await choosePhoneView(page,3);
    await expect(agenda).toHaveCount(0);
    await choosePhoneView(page,0);
    await expect(agenda).toBeVisible();
    await page.setViewportSize({width:1100,height:800});
    await expect(agenda).toHaveCount(0);
    await expect(cal.locator("[data-mha-owned=month-date]")).toHaveCount(0);
    await page.setViewportSize({width:360,height:640});
    await expect(agenda).toBeVisible();
    await expect(cal).toHaveCSS("overflow-y","auto");
    await appearance(page,false);
    await expect(agenda).toHaveCount(0);
    await expect(dates).toHaveCount(0);
    await cal.locator('[role="cell"][data-date]').first().click();
    await expect.poll(()=>cal.evaluate((h:any)=>h.calendar.view.type)).toBe("dayGridDay");
  });
});

test.describe("phone time grid",()=>{
  test.use({userAgent:"Mozilla/5.0 (Linux; Android 16; Mobile)",hasTouch:true});
  test("keeps HA navigation, lays out timed events and restores the native week",async({page})=>{
    const auth=await login();
    await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),auth);
    await page.goto("/calendar");
    test.skip((await coreVersion(page)).startsWith("2026.11."),"Legacy lab lacks the calendar fixture.");
    await page.setViewportSize({width:393,height:852});
    await appearance(page,true);
    const cal=page.locator("ha-full-calendar");
    const today=page.locator('[data-mha-owned="calendar-today"]');
    const grid=cal.locator('[data-mha-owned="time-grid"]');
    await expect(today).toBeVisible();
    const header=await today.boundingBox();
    await choosePhoneView(page,1);
    await expect(grid.locator(".slots")).toHaveCount(7);
    await expect(grid.locator(".now")).toHaveCount(1);
    await expect(cal.locator("#calendar")).toBeHidden();
    expect(await today.boundingBox()).toEqual(header);
    await swipePeriod(page,-140);
    await expect(grid.locator(".now")).toHaveCount(0);
    await today.tap();
    await expect(grid.locator(".now")).toHaveCount(1);
    const date=await grid.locator("time[aria-current=date]").getAttribute("datetime");
    // These exist in the browser's FullCalendar instance only.
    await cal.evaluate((h:any,d)=>{
      for(const [title,start,end] of [["first","09:00","10:30"],["second","10:00","11:00"]]){
        h.calendar.addEvent({title,start:d+"T"+start,end:d+"T"+end,allDay:false,color:"#ffcc00"});
      }
      h.calendar.addEvent({title:"all-day fixture",start:d,allDay:true,color:"#ffcc00"});
    },date);
    await expect(grid.locator(".dates").getByText("all-day fixture")).toHaveCount(1);
    const first=grid.locator(".slots").getByText("first",{exact:true}).locator("..");
    const second=grid.locator(".slots").getByText("second",{exact:true}).locator("..");
    await expect(first).toBeVisible();
    await expect(second).toBeVisible();
    // Read both lanes in one frame while the week may still be sliding.
    const [a,b]=await first.or(second).evaluateAll(buttons=>
      buttons.map(button=>button.getBoundingClientRect().toJSON())
    );
    expect(a!.height).toBeCloseTo(102,0);
    expect(b!.y-a!.y).toBeCloseTo(68,0);
    expect(a!.x+a!.width).toBeLessThanOrEqual(b!.x+1);
    await choosePhoneView(page,2);
    await expect(grid.locator(".slots")).toHaveCount(1);
    await expect(first).toBeVisible();
    expect((await first.boundingBox())!.width).toBeGreaterThan(120);
    expect(await today.boundingBox()).toEqual(header);
    await choosePhoneView(page,3);
    await expect(grid).toHaveCount(0);
    await choosePhoneView(page,1);
    await expect(grid).toBeVisible();
    await page.setViewportSize({width:1100,height:800});
    await expect(grid).toHaveCount(0);
    await page.setViewportSize({width:360,height:640});
    await expect(grid).toBeVisible();
    await appearance(page,false);
    await expect(grid).toHaveCount(0);
    await expect(cal.locator(".ha-fc-dayGridWeek")).toBeVisible();
  });
});

// Dispatch on visible calendar content, including scrollable time columns.
async function swipePeriod(page:Page,dx:number,dy=0){
  await page.locator("ha-full-calendar").evaluate((host,{dx,dy})=>{
    const root=host.shadowRoot!;
    const surface=root.querySelector('.hours,[data-mha-owned="continuous-agenda"]') ?? root.querySelector("#calendar")!;
    const point=(x:number,y:number)=>({clientX:x,clientY:y});
    const start=point(180,300),end=point(180+dx,300+dy);
    for(const type of ["touchstart","touchmove","touchend"]){
      const e=new Event(type,{bubbles:true,cancelable:true,composed:true});
      Object.assign(e,{touches:type==="touchend"?[]:[type==="touchstart"?start:end],changedTouches:[end]});
      surface.dispatchEvent(e);
    }
  },{dx,dy});
}

test.describe("phone period navigation",()=>{
  test.use({userAgent:"Mozilla/5.0 (Linux; Android 16; Mobile)",hasTouch:true,viewport:{width:320,height:720}});
  test("phone drawer inherits only button radius and keeps calendar colors aligned",async({page})=>{
    await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),await login());
    await page.goto("/calendar");
    const values={"native.calendar":true,"shape.buttons":"7px","buttons.button":"outline",
      "buttons.active":"#123456","buttons.inactive":"#abcdef","buttons.hover":"#321654"};
    await appearance(page,true);
    const menu=page.locator("ha-dropdown[data-mha-drawer]");
    await menu.locator('[slot="trigger"]').click();
    const current=menu.locator('[aria-current="true"]');
    const filters=menu.locator('ha-dropdown-item[type="checkbox"]');
    const rows=menu.locator("ha-dropdown-item");
    await expect(current).toBeVisible();
    // CI creates one local calendar. Check every filter, independent of the four view shortcuts.
    await expect(filters.first()).toBeVisible();
    const nativeColors=await filters.evaluateAll(items=>items.map(item=>
      item.querySelector<HTMLElement>("ha-state-icon")?.style.getPropertyValue("--icon-primary-color").trim()
    ));
    expect(nativeColors).toEqual(nativeColors.map(()=>expect.stringMatching(/\S/)));
    await page.mouse.move(315,320);
    const paints=()=>rows.evaluateAll(items=>items.map(item=>{
      const style=getComputedStyle(item);
      return [style.backgroundColor,style.color,style.boxShadow];
    }));
    // Wait for HA hover transitions to finish before capturing the reference colors.
    await rows.evaluateAll(items=>Promise.all(items.flatMap(item=>item.getAnimations().map(a=>a.finished.catch(()=>{})))));
    const original=await paints();
    await writeValues(page,values);
    await expect.poll(()=>rows.evaluateAll(items=>items.every(item=>getComputedStyle(item).borderRadius==="7px"))).toBe(true);
    await expect.poll(paints).toEqual(original);
    await expect.poll(()=>filters.evaluateAll(items=>items.map(item=>
      getComputedStyle(item).getPropertyValue("--mha-calendar-color").trim()
    ))).toEqual(nativeColors);
    await writeValues(page,{...values,"shape.buttons":"0px"});
    await expect(current).toHaveCSS("border-radius","0px");
    await expect.poll(paints).toEqual(original);
    await appearance(page,true);
    await expect(current).not.toHaveCSS("border-radius","0px");
  });
  test("phone drawer keeps filters open and restores the original controls",async({page,browserName})=>{
    await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),await login());
    await page.goto("/calendar");
    await writeValues(page,{"native.calendar":true,"header.blur":"12px"});
    const menu=page.locator("ha-dropdown[data-mha-drawer]");
    const trigger=menu.locator('[slot="trigger"]');
    const group=page.locator("ha-full-calendar .header ha-button-toggle-group");
    await expect(trigger).toBeVisible();
    await expect(group).toBeHidden();
    const box=(await trigger.boundingBox())!;
    expect(box.x).toBeLessThan(30);
    expect(box.y).toBeGreaterThan(620);
    await trigger.tap();
    const views=menu.locator('[data-mha-owned="calendar-view"]');
    await expect(views).toHaveCount(4);
    await expect(views.first()).toBeFocused();
    const filter=menu.locator('[type="checkbox"]').first();
    await expect(filter).toBeVisible();
    // Firefox touch emulation sends pointerup without click even in HA's unstyled dropdown.
    const toggle=()=>browserName==="firefox"?filter.click():filter.tap();
    const initial=await filter.getAttribute("aria-checked");
    await toggle();
    await expect(filter).toHaveAttribute("aria-checked",String(initial!=="true"));
    await expect(filter).toBeVisible();
    await toggle();
    if(browserName==="firefox")await page.mouse.click(312,300);
    else await page.touchscreen.tap(312,300);
    await expect(filter).toBeHidden();
    await trigger.tap();
    await page.keyboard.press("Escape");
    await expect(filter).toBeHidden();
    await appearance(page,false);
    await expect(menu).toHaveCount(0);
    await expect(group).toBeVisible();
  });
  test("moves the localized period into the bar and swipes in all four views",async({page})=>{
    await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),await login());
    await page.goto("/calendar");
    await appearance(page,true);
    const heading=page.locator('[data-mha-owned="calendar-title"]');
    const calendar=page.locator("ha-full-calendar");
    const views=calendar.locator(".header ha-button-toggle-group button");
    const native=calendar.locator(".header h1");
    await expect(heading).toBeVisible();
    for(let i=0;i<4;i++){
      await choosePhoneView(page,i);
      // HA 2026.11 does not expose aria-pressed on the inner button.
      const view=await views.nth(i).evaluate(button=>(button as HTMLButtonElement).value);
      await expect.poll(()=>calendar.evaluate((h:any)=>h.calendar.view.type)).toBe(view);
      await expect(calendar.locator(".header .next")).toBeHidden();
      await expect(calendar.locator(".header .prev")).toBeHidden();
      await expect(native).toBeHidden();
      const title=(await native.textContent())!.trim();
      await expect(heading).toHaveText(title);
      await swipePeriod(page,-20);
      await swipePeriod(page,60,130);
      await expect(heading).toHaveText(title);
      await swipePeriod(page,-140);
      await expect(heading).not.toHaveText(title);
      await expect(heading).toHaveText((await native.textContent())!.trim());
      await swipePeriod(page,140);
      await expect(heading).toHaveText(title);
    }
    await heading.press("ArrowRight");
    await heading.press("ArrowLeft");
    await appearance(page,false);
    await expect(heading).toHaveCount(0);
    await expect(native).toBeVisible();
    await expect(calendar.locator(".header .prev")).toBeVisible();
    await expect(calendar.locator(".header .next")).toBeVisible();
  });
});

test.describe("continuous phone agenda",()=>{
  test.use({userAgent:"Mozilla/5.0 (Linux; Android 16; Mobile)",hasTouch:true});
  test("extends both ends, keeps the reading position and returns to today",async({page})=>{
    const auth=await login();
    await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),auth);
    await page.goto("/calendar");
    test.skip((await coreVersion(page)).startsWith("2026.11."),"Legacy lab lacks the calendar fixture.");
    const row=page.locator('ha-panel-calendar [slot="pane"] > ha-list-item-option').first();
    await ensureCalendarEvent(page,auth,await row.evaluate((e:any)=>e.value));
    await page.setViewportSize({width:393,height:852});
    await appearance(page,true);
    const cal=page.locator("ha-full-calendar");
    await choosePhoneView(page,3);
    const list=cal.locator('[data-mha-owned="continuous-agenda"]');
    const week=list.locator("[data-week]");
    const title=page.locator('[data-mha-owned="calendar-title"]');
    const today=page.locator('[data-mha-owned="calendar-today"]');
    const event=list.getByText("Theme Park palette test").first();
    await expect(event).toBeVisible();
    const badge=list.locator('ha-badge[data-mha-owned="calendar-agenda-today"]');
    await expect(badge).toBeVisible();
    expect(await badge.evaluate(el=>{
      const date=document.createRange();
      date.selectNodeContents(el.parentElement!);
      date.setEndBefore(el);
      return date.getBoundingClientRect().right<=el.getBoundingClientRect().left;
    })).toBe(true);
    await expect.poll(()=>badge.evaluate(el=>!!el.shadowRoot)).toBe(true);
    await expect(badge).toHaveText((await cal.locator(".header .today").textContent())!.trim());
    await expect(week).toHaveCount(17);
    const original=await title.innerText();
    const visible=()=>list.evaluate(el=>{
      const top=el.getBoundingClientRect().top;
      return [...el.querySelectorAll<HTMLElement>("[data-week]")].find(w=>w.getBoundingClientRect().bottom>top+1)?.dataset.week;
    });
    const initial=await visible();
    const first=await week.first().getAttribute("data-week");
    await list.evaluate(e=>e.scrollTop=0);
    await expect(week.first()).not.toHaveAttribute("data-week",first!);
    await expect.poll(visible).toBe(first);
    await expect(title).not.toHaveText(original);
    for(let i=0;i<5;i++){
      const last=await week.last().getAttribute("data-week");
      await list.evaluate(e=>e.scrollTop=e.scrollHeight);
      await expect(week.last()).not.toHaveAttribute("data-week",last!);
      await expect(week).toHaveCount(17);
    }
    expect((await visible())!>initial!).toBe(true);
    await today.tap();
    await expect.poll(visible).toBe(initial);
    await expect(title).toHaveText(original);
    await event.tap();
    await expect(page.locator("dialog-calendar-event-detail").getByText("Theme Park palette test")).toBeVisible();
    await page.keyboard.press("Escape");
    await choosePhoneView(page,0);
    await expect(list).toHaveCount(0);
    await choosePhoneView(page,3);
    await expect(list).toBeVisible();
    await appearance(page,false);
    await expect(list).toHaveCount(0);
    await expect(cal.locator("#calendar")).toBeVisible();
  });
});

test.describe("calendar slide",()=>{
  test.use({userAgent:"Mozilla/5.0 (Linux; Android 16; Mobile)",hasTouch:true,viewport:{width:393,height:852}});
  test("tracks a drag, springs back, slides both ways and honors reduced motion",async({page})=>{
    await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),await login());
    await page.goto("/calendar");
    await appearance(page,true);
    const calendar=page.locator("ha-full-calendar");
    const heading=page.locator('[data-mha-owned="calendar-title"]');
    await expect(heading).toBeVisible();
    await choosePhoneView(page,0);
    await expect(calendar.locator("[data-mha-month]")).toBeVisible();
    const original=await heading.innerText();
    const snapshot=calendar.locator('[data-mha-owned="calendar-slide"]');
    const moving=page.locator('ha-full-calendar[data-mha-sliding]');
    const drag=()=>calendar.evaluate(el=>{
      const root=el.shadowRoot!;
      const grid=root.querySelector<HTMLElement>("#calendar")!;
      const fire=(type:string,x:number)=>{
        const e=new Event(type,{bubbles:true,cancelable:true,composed:true});
        const points=[{clientX:x,clientY:300}];
        Object.assign(e,{touches:type==="touchend"?[]:points,changedTouches:points});
        grid.dispatchEvent(e);
      };
      const left=grid.getBoundingClientRect().left;
      const bar=root.querySelector(".header")!;
      const fixed=bar.getBoundingClientRect().left;
      fire("touchstart",170);
      fire("touchmove",140);
      const delta=grid.getBoundingClientRect().left-left;
      const headerDelta=bar.getBoundingClientRect().left-fixed;
      fire("touchend",140);
      return {delta,headerDelta};
    });
    expect(await drag()).toEqual({delta:-30,headerDelta:0});
    await expect(moving).toHaveCount(0);
    await expect(heading).toHaveText(original);
    for(const dx of [-120,120]){
      await swipePeriod(page,dx);
      await expect(snapshot).toHaveAttribute("aria-hidden","true");
      await expect(snapshot).toHaveCount(0);
      await expect(moving).toHaveCount(0);
    }
    await expect(heading).toHaveText(original);
    await page.emulateMedia({reducedMotion:"reduce"});
    expect(await drag()).toEqual({delta:0,headerDelta:0});
    await swipePeriod(page,-120);
    await expect(heading).not.toHaveText(original);
    await expect(snapshot).toHaveCount(0);
    await expect(moving).toHaveCount(0);
  });
});
