import {localLab,writeValues} from "./local-preferences";
import {expect,test,type Page,type Locator} from "@playwright/test";
import {login,connect} from "../lab/provision.mjs";
import { resolve } from "node:path";

test.beforeEach(async ({ page }) => {
  if (process.env.MHA_TEST_INSTALLED) return;
  await page.route("**/mha_theme_park/**/*.js*", route => {
    const file = new URL(route.request().url()).pathname.split("/").slice(3).join("/");
    return route.fulfill({ path: resolve("dist/frontend", file), contentType: "text/javascript" });
  });
});

async function preferences(page:Page,values:Record<string,string|number|boolean>){
  await writeValues(page,values);
}
async function geometry(locator:Locator){return locator.evaluate(e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height,direction:s.direction,radius:s.borderRadius,blur:s.backdropFilter,bg:s.backgroundColor};});}

test("the sidebar divider follows its setting on the native drawer shell", async ({ page }) => {
  await page.addInitScript(auth => localStorage.setItem("hassTokens", JSON.stringify(auth)), await login());
  await page.goto("/lab-main/main");
  const shell = page.locator("home-assistant-main > ha-drawer .sidebar-shell");
  const sidebar = page.locator("home-assistant-main > ha-drawer > ha-sidebar");
  await expect(shell).toHaveCSS("border-inline-end-width", "1px");

  for (const side of [undefined, "left", "right"]) {
    const values = { "sidebar.border": "#225588", ...(side ? { "sidebar.position": side } : {}) };
    await writeValues(page, { ...values, "sidebar.dividers": false });
    await expect(shell).toHaveCSS("border-left-width", "0px");
    await expect(shell).toHaveCSS("border-right-width", "0px");

    const inside = side === "right" ? "left" : "right";
    const outside = inside === "right" ? "left" : "right";
    await writeValues(page, { ...values, "sidebar.dividers": true });
    await expect(shell).toHaveCSS(`border-${inside}-width`, "1px");
    await expect(shell).toHaveCSS(`border-${inside}-color`, "rgb(34, 85, 136)");
    await expect(shell).toHaveCSS(`border-${outside}-width`, "0px");
    await expect(sidebar).toHaveCSS("border-inline-end-width", "0px");
  }

  await writeValues(page, { "sidebar.position": "right", "sidebar.dividers": false,
    "sidebar.floating": true, "sidebar.floatingBorderWidth": "2px" });
  await expect(shell).toHaveCSS("border-left-width", "0px");
  await expect(shell).toHaveCSS("border-right-width", "0px");
  await expect(sidebar).toHaveCSS("outline-width", "2px");
  await writeValues(page, {});
  await expect(shell).toHaveCSS("border-inline-end-width", "1px");
});

test("sidebar and notification drawer follow the selected physical side and restore native layout",async({page})=>{
  await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),await login());
  await page.setViewportSize({width:1280,height:840});
  await page.goto("/lab-main/main");
  const sidebar=page.locator("home-assistant-main ha-sidebar");
  const shell=page.locator("home-assistant-main > ha-drawer .sidebar-shell");
  const header=page.locator("hui-root .header");
  const panel=page.locator("home-assistant-main partial-panel-resolver");
  const notification=page.locator("notification-drawer wa-drawer [part=dialog]");
  const close=page.locator("notification-drawer ha-icon-button-prev");
  await expect(sidebar).toBeVisible();
  await expect(header).toBeVisible();
  const open=async()=>{await sidebar.locator("ha-list-item-button.notifications").click();await expect(notification).toBeVisible();};
  for(const side of ["right","left"]){
    for(const floating of [false,true]){
      await preferences(page,{"sidebar.position":side,"sidebar.floating":floating,"sidebar.notificationsFloating":floating,"sidebar.radius":"24px","sidebar.floatingBorderWidth":"2px","sidebar.floatingBorder":"#112233","sidebar.color":"#123456","sidebar.opacity":70,"sidebar.blur":"8px"});
      await expect.poll(async()=>{
        const [s,h,p]=await Promise.all([geometry(shell),geometry(header),geometry(panel)]);
        return side==="right"?s.right>=1279&&Math.abs(h.right-s.left)<3&&p.left<2&&Math.abs(p.right-s.left)<3:s.left<2&&Math.abs(h.left-s.right)<3&&p.right>1278;
      }).toBe(true);
      await expect(sidebar).toHaveCSS("direction","ltr");
      if(floating)await expect(sidebar).toHaveCSS("border-radius","24px");
      await open();
      await expect.poll(async()=>{const r=await geometry(notification);return side==="right"?Math.abs(r.right-(floating?1272:1280))<2:Math.abs(r.left-(floating?8:0))<2;}).toBe(true);
      await expect(notification).toHaveCSS("direction","ltr");
      if(floating){
        await expect(notification).toHaveCSS("border-radius","24px");
        await expect(notification).toHaveCSS("backdrop-filter","blur(8px)");
        await expect(notification).toHaveCSS("border-top-width","2px");
        await expect.poll(async()=>Math.round((await geometry(notification)).top)).toBe(8);
        await expect.poll(async()=>Math.round((await geometry(notification)).bottom)).toBe(832);
        await expect(page.locator("notification-drawer .notifications")).toHaveCSS("background-color","rgba(0, 0, 0, 0)");
      }
      await close.click();await expect(notification).toHaveCount(0);
    }
  }
  await preferences(page,{"sidebar.position":"right","sidebar.floating":true,"sidebar.notificationsFloating":true,"sidebar.radius":"24px","frame.enabled":true,"frame.margin":"14px"});
  await expect.poll(async()=>{const [s,h,p]=await Promise.all([geometry(shell),geometry(header),geometry(panel)]);return Math.abs(s.right-1266)<2&&Math.abs(h.right-s.left)<3&&Math.abs(p.left-14)<2;}).toBe(true);
  await sidebar.locator("#sidebar-panel-lab-alt").click();
  await expect(page).toHaveURL(/lab-alt/);
  await page.goto("/logbook");
  await expect.poll(async()=>{const s=await geometry(shell),p=await geometry(panel);return s.right>1260&&p.right<=s.left+2;}).toBe(true);
  await page.setViewportSize({width:390,height:844});
  await preferences(page,{"sidebar.position":"right","sidebar.floating":true,"sidebar.notificationsFloating":true,"sidebar.radius":"24px"});
  const mainDrawer=page.locator("home-assistant-main > ha-drawer");
  await expect(mainDrawer).toHaveAttribute("type","modal");
  await page.locator("ha-panel-logbook ha-menu-button").first().click();
  const sidebarDialog=mainDrawer.locator("wa-drawer [part=dialog]");
  await expect(sidebarDialog).toBeVisible();
  await expect.poll(async()=>Math.round((await geometry(sidebarDialog)).right)).toBe(382);
  await open();
  await expect.poll(async()=>{
    const r=await geometry(notification);
    return {left:Math.round(r.left),right:Math.round(r.right),top:Math.round(r.top),bottom:Math.round(r.bottom)};
  }).toEqual({left:8,right:382,top:8,bottom:836});
  await close.click();await expect(notification).toHaveCount(0);
  await page.setViewportSize({width:1280,height:840});
  await page.goto("/lab-main/main");
  await preferences(page,{});
  await expect.poll(async()=>Math.round((await geometry(shell)).left)).toBe(0);
});

test("sidebar position and floating notifications can be stored independently",async({page})=>{
  const auth=await login(),ws=await connect(auth);
  const {read,write}=await localLab(page,auth,ws);
  try{
    await write({"sidebar.position":{value:"right",apply:"frontend"},"sidebar.notificationsPosition":{value:"left",apply:"frontend"},"sidebar.notificationsFloating":{value:true,apply:"frontend"}});
    await page.goto("/mha-theme-park/sidebar");
    const editor=page.locator("mha-theme-park-editor");
    await expect(editor.locator('[data-setting="sidebar.position"]')).toContainText("Position de la barre latérale");
    await expect(editor.locator('[data-setting="sidebar.notificationsPosition"]')).toContainText("Position du panneau de notifications");
    const toggle=editor.locator('[data-setting="sidebar.notificationsFloating"] ha-switch');
    await expect.poll(()=>toggle.evaluate((e:any)=>e.checked)).toBe(true);
    await toggle.click();
    await expect.poll(async()=> (await read()).entries["sidebar.notificationsFloating"]?.value).toBe(false);
    expect((await read()).entries["sidebar.notificationsPosition"]?.value).toBe("left");
    expect((await read()).entries["sidebar.position"]?.value).toBe("right");
  }finally{
    ws.close();
  }
});

test("the compact notification center floats its cards over the page", async ({ page }) => {
  const auth = await login(), ws = await connect(auth);
  const notificationId = `lab_transparent_${crypto.randomUUID()}`;
  const fixtureIds = [notificationId, notificationId + "_second"];
  try {
    const { read } = await localLab(page, auth, ws);
    for (const id of fixtureIds) await ws.call({ type: "call_service", domain: "persistent_notification", service: "create",
      service_data: { notification_id: id, title: id, message: "Theme Park lab notification" } });
    await writeValues(page, { "module.sidebar.suspended": false, "sidebar.notificationsFloating": true });
    await page.goto("/mha-theme-park/sidebar");
    const control = page.locator('mha-theme-park-editor [data-setting="sidebar.notificationsTransparent"]');
    const floatingControl = page.locator('mha-theme-park-editor [data-setting="sidebar.notificationsFloating"] ha-switch');
    await expect(control.getByRole("switch", { name: /Centre de notifications compact|Compact notification center/ })).toBeVisible();
    await expect(floatingControl).toHaveJSProperty("checked", true);
    await control.locator("ha-switch").click({ timeout: 8_000 });
    await expect.poll(async () => (await read()).entries["sidebar.notificationsTransparent"]?.value).toBe(true);
    await expect(floatingControl).toHaveCount(0);
    expect((await read()).entries["sidebar.notificationsFloating"]?.value).toBe(true);
    await page.reload();
    await expect(control.locator("ha-switch")).toHaveJSProperty("checked", true);
    await expect(floatingControl).toHaveCount(0);
    await control.locator("ha-switch").click();
    await expect(floatingControl).toHaveJSProperty("checked", true);

    const open = page.locator("home-assistant-main ha-sidebar ha-list-item-button.notifications");
    const panel = page.locator("notification-drawer");
    const dialog = panel.locator("wa-drawer [part=dialog]");
    const list = panel.locator(".notifications");
    const header = panel.locator("ha-header-bar .header-bar");
    const itemById = (id: string) => panel.locator("notification-item").filter({
      has: page.getByText(id, { exact: true }),
    });
    const item = itemById(notificationId);
    const otherItem = itemById(notificationId + "_second");
    const card = item.locator("ha-card");
    const otherCard = otherItem.locator("ha-card");
    const dismissButton = (item: Locator) => item.getByRole("button", { name: /^(Dismiss|Ignorer)$/ });
    const dismiss = dismissButton(item);
    const actions = panel.locator(".notification-actions ha-button");
    const clear = "rgba(0, 0, 0, 0)";
    for (const floating of [false, true]) {
      const values = { "sidebar.notificationsFloating": floating, "sidebar.color": "#112233",
        "sidebar.notificationsPosition": floating ? "left" : "right", "sidebar.blur": "8px",
        "sidebar.floatingBorderWidth": "2px", "dialog.blur": "6px", "shape.cards": "20px" };
      await writeValues(page, { ...values, "sidebar.notificationsTransparent": false });
      await open.click();
      await expect(card).toBeVisible();
      await expect(dialog).not.toHaveCSS("background-color", clear);
      const normalBounds = await geometry(dialog);
      const normalCardHeight = (await geometry(card)).height;
      const cardPaint = await card.evaluate(el => getComputedStyle(el).backgroundColor);
      expect(cardPaint).not.toBe(clear);
      await writeValues(page, { ...values, "sidebar.notificationsTransparent": true });
      for (const surface of [dialog, list, header]) await expect(surface).toHaveCSS("background-color", clear);
      await expect(dialog).toHaveCSS("backdrop-filter", "none");
      await expect(dialog).toHaveCSS("border-top-width", "0px");
      await expect(dialog).toHaveCSS("box-shadow", "none");
      const body = panel.locator('wa-drawer [part="body"]');
      await expect.poll(() => body.evaluate(el => {
        const veil = getComputedStyle(el, "::before");
        return {
          edge: getComputedStyle(el).getPropertyValue("--mha-notification-veil-edge").trim(),
          blur: veil.backdropFilter,
          gradient: veil.backgroundImage !== "none" && veil.maskImage !== "none",
          pointerEvents: veil.pointerEvents,
          inset: veil.inset,
        };
      })).toEqual({ edge: floating ? "left" : "right", blur: "blur(10px)", gradient: true, pointerEvents: "none", inset: "0px" });
      await expect.poll(() => dialog.evaluate(el => {
        const backdrop = getComputedStyle(el, "::backdrop");
        return { color: backdrop.backgroundColor, filter: backdrop.backdropFilter };
      })).toEqual({ color: clear, filter: "none" });
      await expect(dialog).toHaveCSS("opacity", "1");
      await expect(card).toHaveCSS("background-color", cardPaint);
      await expect(card).toHaveCSS("border-radius", "20px");
      await expect(dismiss.locator('[part="label"]')).toHaveCSS("clip-path", "inset(50%)");
      await expect.poll(() => dismiss.evaluate(el => {
        const disc = getComputedStyle(el, "::before");
        return {
          width: disc.width,
          height: disc.height,
          radius: disc.borderRadius,
          filled: disc.backgroundColor !== "rgba(0, 0, 0, 0)" && disc.backgroundColor !== "transparent",
          glyph: disc.backgroundImage !== "none",
        };
      })).toEqual({ width: "22px", height: "22px", radius: "50%", filled: true, glyph: true });
      await expect(card.locator(".header")).toHaveCSS("padding-right", "44px");
      await expect(card.locator(".actions")).toHaveCSS("border-top-width", "0px");
      await expect.poll(async () => {
        const [button, bounds, scroller] = await Promise.all([
          geometry(dismiss), geometry(card), geometry(panel.locator(".list-container")),
        ]);
        // The 22px disc sits 5px inside the edge of the 32px native button.
        return {
          width: Math.round(button.width),
          overlapsTop: button.top + 5 < bounds.top && button.top + 27 > bounds.top,
          overlapsRight: button.right - 5 > bounds.right && button.right - 27 < bounds.right,
          clearOfClipping: button.top >= scroller.top && button.right <= scroller.right,
          shorter: bounds.height < normalCardHeight,
        };
      }).toEqual({ width: 32, overlapsTop: true, overlapsRight: true, clearOfClipping: true, shorter: true });
      await expect(actions).toBeVisible();
      await expect.poll(async () => {
        const [frame, veilBody, button, cardBounds, otherCardBounds] = await Promise.all([
          geometry(dialog), geometry(body), geometry(actions), geometry(card), geometry(otherCard),
        ]);
        const viewport = page.viewportSize()!;
        const lastCardBottom = Math.max(cardBounds.bottom, otherCardBounds.bottom);
        return {
          width: Math.round(frame.width),
          edge: Math.round(floating ? veilBody.left : viewport.width - veilBody.right),
          top: Math.round(veilBody.top),
          bottomGap: Math.round(viewport.height - veilBody.bottom),
          buttonBelowCards: button.top >= lastCardBottom && button.top - lastCardBottom <= 24,
          buttonAlignedRight: Math.abs(button.right - cardBounds.right) <= 1,
          cardInset: Math.round(floating ? cardBounds.left : viewport.width - cardBounds.right),
        };
      }).toEqual({ width: 392, edge: 0, top: 0, bottomGap: 0, buttonBelowCards: true,
        buttonAlignedRight: true, cardInset: floating ? 16 : 22 });

      if (floating) {
        await page.setViewportSize({ width: 390, height: 840 });
        await expect.poll(async () => Math.round((await geometry(dialog)).width)).toBe(382);
        await expect(actions).toBeVisible();
        await expect(card).toBeVisible();
        await expect(dismiss).toBeInViewport({ ratio: 1 });
        await page.setViewportSize({ width: 1280, height: 840 });
      }
      await writeValues(page, { ...values, "sidebar.notificationsTransparent": false });
      await expect(dialog).not.toHaveCSS("background-color", clear);
      await expect.poll(async () => Math.round((await geometry(dialog)).width)).toBe(Math.round(normalBounds.width));
      await expect(card).toHaveCSS("background-color", cardPaint);
      await expect(dismiss.locator('[part="label"]')).toHaveCSS("clip-path", "none");
      await panel.locator("ha-icon-button-prev").click();
      await expect(dialog).toHaveCount(0);
    }
    await writeValues(page, { "sidebar.notificationsTransparent": true });
    await open.click();
    await dismiss.press("Enter");
    await expect(card).toHaveCount(0);
    await expect(otherCard).toBeVisible();
    // Hit the visible part of the disc that extends past the right edge.
    await dismissButton(otherItem).click({ position: { x: 24, y: 16 } });
    await expect(otherCard).toHaveCount(0);
  } finally {
    try {
      for (const id of fixtureIds) await ws.call({ type: "call_service", domain: "persistent_notification", service: "dismiss",
        service_data: { notification_id: id } });
    } finally { ws.close(); }
  }
});

test("the right-aligned header clock opens native notifications on their own side", async ({ page }) => {
  const auth = await login(), ws = await connect(auth);
  try {
    const { read } = await localLab(page, auth, ws);
    const values = { "module.header.suspended": false, "header.actions": true,
      "sidebar.position": "left", "sidebar.notificationsPosition": "right" };
    await writeValues(page, values);
    await page.goto("/mha-theme-park/header");
    const editorClock = page.locator("mha-theme-park-editor [data-setting='header.clock']");
    const clock = page.locator("button[data-mha-header-clock]");
    await expect(editorClock).toContainText(/Afficher l’heure dans l’en-tête|Show time in header/);
    await expect(clock).toHaveCount(0);
    await page.clock.install();
    await editorClock.locator("ha-switch").click();
    await expect.poll(async () => (await read()).entries["header.clock"]?.value).toBe(true);
    await expect(clock).toBeVisible();

    await page.locator("ha-sidebar #sidebar-panel-lab-main").click();
    await expect(page).toHaveURL(/\/lab-main/);
    const dashboardClock = page.locator("hui-root .toolbar button[data-mha-header-clock]");
    await expect(dashboardClock).toBeVisible();
    await expect.poll(() => dashboardClock.evaluate(el => {
      const row = el.parentElement!;
      const clock = el.getBoundingClientRect();
      const gap = Math.round(row.getBoundingClientRect().right - clock.right);
      const overlaps = [...row.children].filter(item => {
        if (item === el) return false;
        const bounds = item.getBoundingClientRect();
        return bounds.width && bounds.right > clock.left + 1;
      }).map(item => item.localName);
      return { rightAligned: gap >= 0 && gap <= 24, gap, overlaps };
    })).toMatchObject({ rightAligned: true, overlaps: [] });
    const time = dashboardClock.locator("time");
    const firstMinute = await time.textContent();
    await page.clock.fastForward(60_000);
    await expect(time).not.toHaveText(firstMinute!);

    const sidebar = page.locator("home-assistant-main > ha-drawer .sidebar-shell");
    const drawer = page.locator("notification-drawer wa-drawer [part=dialog]");
    const close = page.locator("notification-drawer ha-icon-button-prev");
    await dashboardClock.press("Enter");
    await expect(drawer).toBeVisible();
    await expect.poll(async () => Math.round((await geometry(drawer)).right)).toBe(1280);
    await expect.poll(async () => Math.round((await geometry(sidebar)).left)).toBe(0);
    await close.click();
    await expect(drawer).toHaveCount(0);

    await writeValues(page, { ...values, "header.clock": true, "sidebar.position": "right",
      "sidebar.notificationsPosition": "left", "sidebar.notificationsFloating": true });
    await dashboardClock.click();
    await expect(drawer).toBeVisible();
    await expect.poll(async () => Math.round((await geometry(drawer)).left)).toBe(8);
    await expect.poll(async () => Math.round((await geometry(sidebar)).right)).toBe(1280);
    await close.click();
    await expect(drawer).toHaveCount(0);

    await writeValues(page, { ...values, "header.clock": true, "module.header.suspended": true });
    await expect(clock).toHaveCount(0);
  } finally { ws.close(); }
});

test("the clock has the same right inset across native header layouts", async ({ page }) => {
  const auth = await login(), ws = await connect(auth);
  try {
    await localLab(page, auth, ws);
    await writeValues(page, {
      "header.clock": true, "native.floatingHeader": true, "sidebar.floating": true,
      "frame.enabled": true, "frame.margin": "14px",
    });
    const time = page.locator("button[data-mha-header-clock] time");
    for (const { width, inset } of [{ width: 1280, inset: 18 }, { width: 390, inset: 10 }]) {
      await page.setViewportSize({ width, height: 840 });
      for (const path of ["/home/overview", "/calendar", "/logbook", "/config/integrations"]) {
        await page.goto(path);
        if(width===390){
          await expect(page.locator("home-assistant-main")).toBeVisible();
          await expect(time).toHaveCount(0);
          continue;
        }
        await expect(time).toBeVisible();
        await expect.poll(() => time.evaluate(el => {
          const app = document.querySelector("home-assistant")!.shadowRoot!.querySelector("home-assistant-main")!;
          const panel = app.shadowRoot!.querySelector("partial-panel-resolver")!;
          return Math.round(panel.getBoundingClientRect().right - el.getBoundingClientRect().right);
        }), { message: `${path} clock inset at ${width}px` }).toBe(inset);
      }
    }
  } finally { ws.close(); }
});

test("header clock options update the date, separators and hands", async ({ page }) => {
  const auth = await login(), ws = await connect(auth);
  try {
    const { read } = await localLab(page, auth, ws);
    await writeValues(page, { "header.clock": true });
    await page.goto("/mha-theme-park/header");

    const editor = page.locator("mha-theme-park-editor");
    const clock = page.locator("button[data-mha-header-clock]");
    const date = clock.locator(".mha-clock-date");
    const dateToggle = editor.locator('[data-setting="header.clockDate"] ha-switch');
    const weekdayToggle = editor.locator('[data-setting="header.clockWeekday"] ha-switch');
    const blinkToggle = editor.locator('[data-setting="header.clockBlink"] ha-switch');
    const secondsToggle = editor.locator('[data-setting="header.clockSeconds"] ha-switch');
    const style = editor.locator('[data-setting="header.clockStyle"] ha-select');
    await expect(date).toBeHidden();
    await page.clock.install();
    await weekdayToggle.click();
    await expect(date).toBeVisible();
    const weekday = await date.textContent();
    await dateToggle.click();
    await expect(date).not.toHaveText(weekday!);
    await expect(date).toContainText(/\d/);

    await blinkToggle.click();
    const separators = clock.locator(".mha-clock-separator");
    await expect(separators).toHaveCount(1);
    await expect.poll(() => separators.first().evaluate(el => getComputedStyle(el).visibility)).toBe("hidden");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(separators.first()).toHaveCSS("visibility", "visible");
    await secondsToggle.click();
    await expect(separators).toHaveCount(2);
    const digital = clock.locator(".mha-clock-display");
    const first = await digital.textContent();
    await page.clock.fastForward(1_000);
    await expect(digital).not.toHaveText(first!);

    await expect(style.getByRole("button")).toContainText(/Numérique|Digital clock/);
    await style.getByRole("button").click();
    const options = style.locator("ha-dropdown-item");
    const analogIndex = await options.evaluateAll(items =>
      items.findIndex(item => (item as HTMLElement & { value?: string }).value === "analog"));
    expect(analogIndex).toBeGreaterThanOrEqual(0);
    await expect(options.nth(analogIndex)).toContainText(/Analogique|Analog clock/);
    await options.nth(analogIndex).click({ timeout: 8_000 });
    const dial = clock.locator(".mha-clock-dial");
    await expect(dial).toBeVisible();
    await expect(dial.locator(".mha-clock-seconds")).toBeVisible();
    await expect(blinkToggle).toHaveCount(0);
    await expect(separators).toHaveCount(0);
    const angle = await dial.evaluate(el => (el as HTMLElement).style.getPropertyValue("--mha-clock-seconds"));
    await page.clock.fastForward(1_000);
    await expect.poll(() => dial.evaluate(el => (el as HTMLElement).style.getPropertyValue("--mha-clock-seconds"))).not.toBe(angle);
    await expect.poll(async () => (await read()).entries["header.clockStyle"]?.value).toBe("analog");

    await page.locator("ha-sidebar #sidebar-panel-lab-main").click();
    await expect(page).toHaveURL(/\/lab-main/);
    await page.setViewportSize({ width: 390, height: 840 });
    await expect(clock).toHaveCount(0);
    await page.setViewportSize({ width: 1280, height: 840 });
    await expect(dial).toBeVisible();
    await expect(date).toBeVisible();
    await clock.click();
    await expect(page.locator("notification-drawer wa-drawer [part=dialog]")).toBeVisible();
  } finally { ws.close(); }
});

test("the analog clock returns across the compact breakpoint with the same HA toolbar", async ({ page }) => {
  const auth = await login(), ws = await connect(auth);
  try {
    const { write } = await localLab(page, auth, ws);
    await write({
      "header.clock": { value: true, apply: "frontend" },
      "header.clockStyle": { value: "analog", apply: "frontend" },
    });
    // Cross Theme Park's 600px breakpoint while HA keeps its narrow toolbar.
    await page.setViewportSize({ width: 590, height: 840 });
    await page.goto("/lab-main");
    const toolbar = page.locator("hui-root .header .toolbar");
    const clock = toolbar.locator("button[data-mha-header-clock]");
    await expect(toolbar).toBeVisible();
    await expect(page.locator("hui-root ha-card").first()).toBeVisible();
    await expect(clock).toHaveCount(0);
    await page.setViewportSize({ width: 620, height: 840 });
    const dial = clock.locator(".mha-clock-dial");
    await expect(dial).toBeVisible();
    await expect(dial).toHaveCSS("width", "20px");
  } finally { ws.close(); }
});
