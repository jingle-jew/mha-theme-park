import { test, expect, type Page } from "@playwright/test";
import { resolve } from "node:path";
import { PNG } from "pngjs";
import { login, connect } from "../lab/provision.mjs";
import { coreVersion, localLab, writeValues } from "./local-preferences";
import type { Values } from "../../frontend/src/registry";

const appearance: Values = {
  "native.floatingLists": true, "sidebar.floating": true,
  "shape.cards": "24px", "cards.borderWidth": "1px", "cards.shadow": "soft",
  "cards.color": "#fafafa", "cards.opacity": 85, "cards.blur": "8px",
  "background.kind": "solid", "background.color": "#2468a0", "background.dim": 0,
};

// Native page transitions can still be painting after layout has settled.
async function expectWallpaper(
  page: Page, path: string,
  measure: () => Promise<{ x: number; y: number; width?: number }>,
) {
  await expect.poll(async () => {
    const png = PNG.sync.read(await page.screenshot({ scale: "css", animations: "disabled" }));
    // Disabling animations for the screenshot can finish the sidebar transition.
    // Sample the current gap on every attempt, including its final width.
    const { x, y, width } = await measure();
    if (width !== undefined && !(width >= 8)) return { gapWidth: width };
    const offset = (Math.floor(y) * png.width + Math.floor(x)) * 4;
    return [...png.data.subarray(offset, offset + 3)];
  }, { message: `Wallpaper in the floating gap on ${path}` }).toEqual([36, 104, 160]);
}

test.beforeEach(async ({ page }) => {
  if (process.env.MHA_TEST_INSTALLED) return;
  // Test the candidate build without installing it on any HA instance.
  await page.route("**/mha_theme_park/**/*.js*", route => {
    const file = new URL(route.request().url()).pathname.split("/").slice(3).join("/");
    return route.fulfill({ path: resolve("dist/frontend", file), contentType: "text/javascript" });
  });
});

test("native list pages share one full-height surface and restore on suspension", async ({ page }) => {
  test.setTimeout(150_000);
  const auth = await login(), ws = await connect(auth);
  try {
    await localLab(page, auth, ws);
    await writeValues(page, { ...appearance, "cards.shadow": "none", "sidebar.floatingShadow": "none" });
    for (const path of ["/marketplace/browse", "/config/entities", "/config/devices/dashboard", "/config/automation/dashboard", "/config/scene/dashboard", "/config/script/dashboard", "/config/blueprint/dashboard", "/config/voice-assistants/expose"]) {
      await page.goto(path);
      const layout = page.locator("hass-tabs-subpage-data-table");
      await expect(layout).toBeVisible();
      if (path.startsWith("/marketplace")) {
        await expect.poll(() => page.locator("ha-panel-marketplace").evaluate((e:any) => typeof e._info?.warning_accepted)).toBe("boolean");
        if (await page.locator("ha-marketplace-warning").count()) {
          await page.locator("ha-marketplace-warning ha-checkbox").click();
          await page.locator('ha-marketplace-warning ha-button[slot="primaryAction"]').click();
          await expect(page.locator("ha-marketplace-warning")).toHaveCount(0);
        }
      }
      const surface = layout.locator("hass-tabs-subpage > .container");
      await expect(surface).toHaveCSS("border-radius", "24px");
      await expect(surface).toHaveCSS("backdrop-filter", "blur(8px)");
      // Allow one CSS pixel of cross-browser rounding after layout settles.
      await expect(async () => {
        const box = (await surface.boundingBox())!;
        const shell = (await layout.boundingBox())!;
        const toolbar = (await layout.locator("hass-tabs-subpage > .toolbar").boundingBox())!;
        expect(box.height, path).toBeGreaterThan(500);
        expect(box.y + box.height, path).toBeLessThanOrEqual(840);
        expect(box.x - shell.x, `Left gap on ${path}`).toBeGreaterThanOrEqual(7);
        expect(shell.x + shell.width - box.x - box.width, `Right gap on ${path}`).toBeGreaterThanOrEqual(7);
        expect(toolbar.y + toolbar.height, path).toBeLessThanOrEqual(box.y);
      }).toPass({ timeout: 10_000 });
      // The margin really exposes the wallpaper, including through parent shells.
      await expectWallpaper(page, path, async () => {
        const box = (await surface.boundingBox())!;
        return { x: box.x - 4, y: box.y + box.height / 2 };
      });
    }
    await page.goto("/config/entities");
    const surface = page.locator("hass-tabs-subpage > .container");
    await writeValues(page, { ...appearance, "module.global.suspended": true });
    await expect(surface).not.toHaveCSS("border-radius", "24px");
    await writeValues(page, appearance);
    await expect(surface).toHaveCSS("border-radius", "24px");
    await writeValues(page, { ...appearance, "native.floatingLists": false });
    await expect(surface).not.toHaveCSS("border-radius", "24px");
  } finally { ws.close(); }
});

test("mobile lists retain native layout when floating lists are enabled", async ({ page }) => {
  const auth = await login(), ws = await connect(auth);
  try {
    await localLab(page, auth, ws);
    for (const width of [320, 390, 768]) {
      await page.setViewportSize({width, height:840});
      await writeValues(page, {...appearance, "native.floatingLists":false});
      await page.goto("/config/entities");
      const layout = page.locator("hass-tabs-subpage-data-table");
      const surface = layout.locator("hass-tabs-subpage > .container");
      await expect(layout.locator('hass-tabs-subpage > div[slot="header"] .search-toolbar')).toBeVisible();
      const before = await surface.boundingBox();
      await writeValues(page, appearance);
      await expect(layout.locator('ha-data-table > .narrow-header-row[slot="header-row"]')).toBeVisible();
      await expect(layout.locator('[data-mha-list-search], [data-mha-list-tools]')).toHaveCount(0);
      await expect.poll(() => surface.boundingBox()).toEqual(before);
      await expect(surface).not.toHaveCSS("border-radius", "24px");
    }
    await page.setViewportSize({width:1280,height:840});
    await expect(page.locator("hass-tabs-subpage > .container")).toHaveCSS("border-radius", "24px");
  } finally {ws.close();}
});

test("embedded tables retain their native surface and explicit zero overrides stay reversible", async ({ page }) => {
  const auth = await login(), ws = await connect(auth);
  try {
    await localLab(page, auth, ws);
    await writeValues(page, { ...appearance, "cards.opacity": 0, "cards.blur": "0px", "cards.borderWidth": "0px", "cards.shadow": "none", "shape.cards": "0px" });
    await page.goto("/config/entities");
    const layout = page.locator("hass-tabs-subpage-data-table");
    const surface = layout.locator("hass-tabs-subpage > .container");
    await expect(surface).toHaveCSS("background-color", /^(rgba\(0, 0, 0, 0\)|color\(srgb 0 0 0 \/ 0\))$/);
    await expect(surface).toHaveCSS("border-radius", "0px");
    await expect(surface).toHaveCSS("border-top-width", "0px");
    await layout.evaluate(element => {
      const original = element.shadowRoot!.querySelector("ha-data-table") as any;
      for (const tag of ["ha-card", "ha-dialog"]) {
        const parent = document.createElement(tag);
        parent.setAttribute("data-list-exclusion", "");
        const table = document.createElement("ha-data-table") as any;
        table.style.height = "137px";
        table.style.setProperty("--data-table-border-width", "2px");
        table.style.setProperty("--ha-data-table-background", "rgb(1, 2, 3)");
        table.columns = original.columns;
        table.data = original.data.slice(0, 1);
        parent.append(table);
        element.shadowRoot!.append(parent);
      }
    });
    for (const host of await layout.locator("[data-list-exclusion] ha-data-table").all()) await expect(host).toHaveCSS("height", "137px");
    const embedded = layout.locator("[data-list-exclusion] ha-data-table .mdc-data-table");
    await expect(embedded).toHaveCount(2);
    for (const table of await embedded.all()) {
      await expect(table).toHaveCSS("border-top-width", "2px");
      await expect(table).toHaveCSS("background-color", "rgb(1, 2, 3)");
    }
    await layout.evaluate(element => element.shadowRoot!.querySelectorAll("[data-list-exclusion]").forEach(e => e.remove()));
    await writeValues(page, {});
    await expect(surface).toHaveCSS("margin-top", "0px");
    await expect(layout.locator('style[data-mha="shadow"]')).toHaveCount(0);
  } finally { ws.close(); }
});

test("floating list bottom aligns with the sidebar inside the floating frame", async ({ page }) => {
  const auth = await login(), ws = await connect(auth);
  try {
    await localLab(page, auth, ws);
    for (const frame of [false, true]) {
      await writeValues(page, { ...appearance, "frame.enabled": frame, "frame.margin": "14px", "header.opacity": 60, "header.blur": "16px" });
      await page.goto("/config/devices/dashboard");
      const surface = page.locator("hass-tabs-subpage-data-table hass-tabs-subpage > .container");
      const sidebar = page.locator("home-assistant-main ha-sidebar");
      await expect(surface).toBeVisible();
      await expect.poll(async () => {
        const a = await surface.boundingBox(), b = await sidebar.boundingBox();
        return Math.abs((a!.y + a!.height) - (b!.y + b!.height));
      }).toBeLessThanOrEqual(1);
    }
  } finally { ws.close(); }
});

test("closing filters leaves no extra header space inside floating lists", async ({ page }) => {
  test.setTimeout(150_000);
  const auth = await login(), ws = await connect(auth);
  try {
    await localLab(page, auth, ws);
    const headers: Values[] = [{ "header.opacity": 60 }, { "header.blur": "16px" }, { "header.color": "transparent" }];
    for (const header of headers) {
      await writeValues(page, { ...appearance, ...header });
      for (const path of ["/marketplace/installed", "/config/entities", "/config/devices/dashboard"]) {
        await page.goto(path);
        const layout = page.locator("hass-tabs-subpage-data-table");
        const surface = layout.locator("hass-tabs-subpage > .container");
        const content = surface.locator(":scope > .content");
        const table = layout.locator("hass-tabs-subpage > ha-data-table");
        await expect(surface).toHaveCSS("border-radius", "24px");
        for (const open of [false, true, false]) {
          if (await layout.evaluate((element: any) => element.showFilters) !== open) {
            await layout.locator("ha-filter-pane-chip").first().click();
          }
          await expect.poll(() => layout.evaluate((element: any) => element.showFilters)).toBe(open);
          await expect(content).toHaveCSS("padding-top", "0px");
          await expect.poll(async () => {
            const a = await surface.boundingBox(), b = await table.boundingBox();
            return Math.abs(b!.y - a!.y - 1); // One-pixel surface border.
          }).toBeLessThanOrEqual(1);
        }
      }
    }
  } finally { ws.close(); }
});

test("calendar body encloses both panes and controls in one surface", async ({page}) => {
 const auth=await login(),ws=await connect(auth);
 try {
  const states=await ws.call<Array<{entity_id:string}>>({type:"get_states"});
  if (!states.some(e=>e.entity_id.startsWith("calendar."))) {
    const headers={Authorization:`Bearer ${auth.access_token}`};
    const flow=await (await page.request.post(`${auth.hassUrl}/api/config/config_entries/flow`,{headers,data:{handler:"local_calendar"}})).json();
    const created=await (await page.request.post(`${auth.hassUrl}/api/config/config_entries/flow/${flow.flow_id}`,{headers,data:{calendar_name:"MHA Calendar surface lab"}})).json();
    expect(created.type).toBe("create_entry");
  }

  await localLab(page,auth,ws);
  await page.setViewportSize({width:1133,height:744});
  await writeValues(page,{...appearance,"native.calendar":true,"header.opacity":60,"frame.enabled":true,"frame.margin":"14px"});
  await page.goto('/calendar');
  const surface=page.locator('ha-panel-calendar ha-two-pane-top-app-bar-fixed > .top-app-bar-fixed-adjust');
  await expect(surface).toHaveCSS('border-radius','24px');
  const targets = [page.locator('ha-panel-calendar [slot="pane"]'),page.locator('ha-full-calendar .header'),page.locator('ha-full-calendar #calendar')];
  if (!(await coreVersion(page)).startsWith("2026.11.")) {
   targets.push(page.locator('ha-panel-calendar ha-button[slot="pane-footer"]'),page.locator('ha-full-calendar ha-button[slot="fab"]'));
  }
  for(const target of targets) {
   await expect(target).toBeVisible();
   const outer=(await surface.boundingBox())!,inner=(await target.boundingBox())!;
   expect(inner.x).toBeGreaterThanOrEqual(outer.x);
   expect(inner.y).toBeGreaterThanOrEqual(outer.y);
   expect(inner.x+inner.width).toBeLessThanOrEqual(outer.x+outer.width+1);
   expect(inner.y+inner.height).toBeLessThanOrEqual(outer.y+outer.height+1);
  }
  const side=(await page.locator('home-assistant-main ha-sidebar').boundingBox())!,body=(await surface.boundingBox())!;
  expect(Math.abs(side.y+side.height-body.y-body.height)).toBeLessThanOrEqual(1);
  await page.screenshot({path:test.info().outputPath('calendar-container.png')});
  await writeValues(page,{...appearance,"native.calendar":false});
  await expect(surface).not.toHaveCSS('border-radius','24px');
 } finally {ws.close();}
});

test("energy uses dashboard header settings, native action menu and transparent background",async({page})=>{
 const auth=await login(),ws=await connect(auth);
 try {
  await ws.call({type:"energy/save_prefs",energy_sources:[],device_consumption:[{stat_consumption:"sensor.lab_energy"}]});
  await localLab(page,auth,ws);
  await page.setViewportSize({width:1133,height:744});
  await writeValues(page,{...appearance,"header.actions":true,"header.opacity":60,"header.color":"#224466","header.blur":"12px","frame.enabled":true,"frame.margin":"14px"});
  await page.goto('/energy/electricity');
  const root=page.locator('ha-panel-energy hui-root');
  const header=root.locator('.header').first();
  await expect.poll(()=>header.evaluate(e=>getComputedStyle(e,'::before').backdropFilter)).toBe('blur(12px)');
  await expect.poll(()=>header.evaluate(e=>getComputedStyle(e,'::before').left)).toBe('8px');
  await expect(root.locator('[data-mha-action-menu]')).toBeVisible();
  const body=root.locator('hui-view-container');
  await expect(body).not.toHaveCSS('border-radius','24px');
  await expect(root.locator('hui-view-background')).toHaveCSS('opacity','0');
  const card=root.locator('ha-card').first();
  await expect(card).toBeVisible();
  const box=(await card.boundingBox())!;
  const png=PNG.sync.read(await page.screenshot({scale:"css"}));
  const i=(Math.floor(box.y+20)*png.width+Math.floor(box.x-8))*4;
  expect(png.data[i+2]! - png.data[i]!).toBeGreaterThan(80);
  await root.locator('[data-mha-action-trigger]').click();
  await expect(root.locator('[data-mha-action-menu] ha-dropdown-item').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await page.screenshot({path:test.info().outputPath('energy-container.png')});
  await writeValues(page,{});
  await expect(root.locator('[data-mha-action-menu]')).toHaveCount(0);
  await expect(body).not.toHaveCSS('border-radius','24px');
 } finally {ws.close();}
});

test("new surfaces receive saved styling before their first animation frame",async({page})=>{
 const auth=await login(),ws=await connect(auth);
 try {
  await localLab(page,auth,ws);
  await writeValues(page,{...appearance,"cards.blur":"8px","cards.borderWidth":"3px"});
  await page.goto('/config/entities');
  await expect(page.locator('hass-tabs-subpage > .container')).toHaveCSS('border-radius','24px');
  const result=await page.locator('ha-config-entities').evaluate(async element=>{
    const host=document.createElement('ha-first-paint-probe');
    const shadow=host.attachShadow({mode:'open'});
    element.shadowRoot!.append(host);
    await new Promise(requestAnimationFrame);
    const card=document.createElement('ha-card');card.textContent='First paint';
    const loading=document.createElement('hass-loading-screen');
    shadow.append(card,loading);
    await new Promise(requestAnimationFrame);
    const a=getComputedStyle(card),b=getComputedStyle(loading);
    const result={blur:a.backdropFilter,border:a.borderTopWidth,radius:a.borderRadius,loading:b.backgroundColor};
    host.remove();return result;
  });
  expect(result).toEqual({blur:'blur(8px)',border:'3px',radius:'24px',loading:'rgba(0, 0, 0, 0)'});
 }finally{ws.close();}
});

test("Marketplace loading screen exposes wallpaper while native requests are pending",async({page})=>{
 const auth=await login(),ws=await connect(auth);
 const pending:Array<()=>void>=[];let hold=true;
 await page.routeWebSocket('**/api/websocket',socket=>{
  const server=socket.connectToServer(),ids=new Set<number>();
  socket.onMessage(message=>{
   const request=JSON.parse(message.toString());
   if(request.type?.startsWith('marketplace/'))ids.add(request.id);
   server.send(message);
  });
  server.onMessage(message=>{
   const parsed=JSON.parse(message.toString());
   for(const response of (Array.isArray(parsed)?parsed:[parsed])) {
    const data=JSON.stringify(response);
    if(hold&&response.type==='result'&&ids.has(response.id))pending.push(()=>socket.send(data));
    else socket.send(data);
   }
  });
 });
 try {
  await localLab(page,auth,ws);await writeValues(page,appearance);
  await page.goto('/marketplace/browse');
  const loading=page.locator('ha-panel-marketplace hass-loading-screen');
  await expect(loading).toBeVisible();
  await expect(loading).toHaveCSS('background-color','rgba(0, 0, 0, 0)');
  // HA's own route fade may briefly blend the whole page; keep the loading
  // response held while measuring the final wallpaper behind the spinner.
  await expect.poll(async()=>{
   const png=PNG.sync.read(await page.screenshot({scale:'css'}));
   const i=(400*png.width+700)*4;
   return [...png.data.subarray(i,i+3)];
  }).toEqual([36,104,160]);
  hold=false;for(const release of pending)release();
  await expect(loading).toHaveCount(0);
  await expect(page.locator('ha-marketplace-dashboard')).toBeVisible();
 }finally{ws.close();}
});

test("floating sidebar and page header have separate painted surfaces",async({page})=>{
 const auth=await login(),ws=await connect(auth);
 try {
  await localLab(page,auth,ws);
  await writeValues(page,{...appearance,"native.calendar":true,"sidebar.floatingShadow":"none","sidebar.color":"#ffffff","sidebar.opacity":100,"header.color":"#112233","header.sameAsPage":false,"header.opacity":100,"header.blur":"12px","header.shadow":"none","frame.enabled":true,"frame.margin":"14px"});
  for(const path of ['/calendar','/config/entities','/energy/electricity','/lab-main/main']) {
   await page.goto(path);
   const header=page.locator('ha-two-pane-top-app-bar-fixed .top-app-bar, hass-tabs-subpage > .toolbar, hui-root .header').filter({visible:true}).first();
   await expect(header).toBeVisible();
   await expect.poll(()=>header.evaluate(e=>getComputedStyle(e,'::before').backdropFilter)).toBe('blur(12px)');
   const sidebar = page.locator("home-assistant-main ha-sidebar");
   const measureGap = async () => {
    const side = (await sidebar.boundingBox())!;
    const band = await header.evaluate(e => {
     const box = e.getBoundingClientRect();
     const style = getComputedStyle(e, "::before");
     return { left: box.left + parseFloat(style.left), y: box.top + parseFloat(style.top) + parseFloat(style.height) / 2 };
    });
    const right = side.x + side.width;
    return { width: band.left - right, x: (right + band.left) / 2, y: band.y };
   };
   await expectWallpaper(page, path, measureGap);
   await expect(page.locator('[data-mha-native-header-band]')).toHaveCount(0);
   await page.screenshot({path:test.info().outputPath('separate-'+path.split('/')[1]+'.png')});
  }
 }finally{ws.close();}
});

test("Home shortcut views expose the wallpaper and restore their native background", async ({ page }) => {
  const auth = await login(), ws = await connect(auth);
  try {
    await localLab(page, auth, ws);
    await writeValues(page, appearance);
    for (const path of ["light", "security", "maintenance", "climate"]) {
      await page.goto("/" + path);
      const panel = page.locator("ha-panel-" + path);
      const background = panel.locator("hui-view-background");
      await expect(background).toBeAttached();
      await expect(background).toHaveCSS("opacity", "0");
      await expect(panel.locator("hui-view")).toBeVisible();
      await writeValues(page, { ...appearance, "module.background.suspended": true });
      await expect(background).not.toHaveCSS("opacity", "0");
      await writeValues(page, appearance);
      await expect(background).toHaveCSS("opacity", "0");
    }
    await page.screenshot({ path: test.info().outputPath("home-shortcut.png") });
  } finally { ws.close(); }
});

test("native map keeps its controls inside a floating container and restores native bleed", async ({ page }) => {
  const auth = await login(), ws = await connect(auth);
  try {
    await localLab(page, auth, ws);
    await writeValues(page, { ...appearance, "native.floatingHeader": false });
    // The native Zones tab needs a location to display.
    await page.waitForFunction(() => {
      const zone = (document.querySelector("home-assistant") as any)?.hass?.states?.["zone.home"];
      return typeof zone?.attributes.latitude === "number" && typeof zone?.attributes.longitude === "number";
    });
    const sidebarLinks = page.locator("ha-sidebar");
    const mapLink = sidebarLinks.getByRole("link", { name: /^(Map|Carte)$/ });
    await mapLink.click();
    await expect(page).toHaveURL(url => /^\/map(?:\/0)?$/.test(url.pathname));
    const map = page.locator("hui-map-card"), card = map.locator("#card");
    await expect(card).toHaveCSS("border-radius", "24px");
    await expect(card).toHaveCSS("overflow", "hidden");
    const surface = (await card.boundingBox())!;
    const sidebar = (await page.locator("ha-sidebar").boundingBox())!;
    const header = (await page.locator("hui-root .header").boundingBox())!;
    expect(surface.x).toBeGreaterThan(sidebar.x + sidebar.width);
    expect(surface.y).toBeGreaterThanOrEqual(header.y + header.height + 8);
    expect(surface.x + surface.width).toBeLessThanOrEqual(1272);
    expect(surface.y + surface.height).toBeLessThanOrEqual(832);
    expect(surface.height).toBeGreaterThan(500);
    const nativeMap = map.locator("ha-map");
    const zoom = nativeMap.locator(".leaflet-control-zoom-in,.maplibregl-ctrl-zoom-in");
    await expect(nativeMap).toBeVisible();
    await expect(nativeMap.locator("#map")).toBeVisible();
    await expect(zoom).toBeVisible({timeout:30_000});
    expect(await nativeMap.boundingBox()).toEqual(await map.locator("#root").boundingBox());
    // On a cold visit HA can render a classless map without its overview.
    // Keep the geometry checks above on that first visit, then test the
    // overview on a newly mounted card with the native components loaded.
    await sidebarLinks.getByRole("link", { name: "Theme Park", exact: true }).click();
    await expect(map).toHaveCount(0);
    await mapLink.click();
    const overview = map.locator("hui-map-overview#overview");
    await expect(overview).toBeVisible();
    const tabs = overview.locator(".tabs button");
    await tabs.nth(1).click();
    await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
    await expect(zoom).toBeVisible({timeout:30_000});
    // Emulate the classless root and inline padding observed in the CI failure.
    const root = map.locator("#root");
    const panelBounds = await root.boundingBox();
    const mapInsets = () => nativeMap.evaluate((el) => {
      const style = getComputedStyle(el);
      return ["--ha-map-left-inset", "--ha-map-right-inset", "--ha-map-bottom-inset"]
        .map((key) => style.getPropertyValue(key).trim());
    });
    const buttons = map.locator("#buttons");
    const panelZoom = await zoom.boundingBox();
    const panelButtons = await buttons.boundingBox();
    expect(panelZoom).not.toBeNull();
    expect(panelButtons).not.toBeNull();
    const panelInsets = await mapInsets();
    expect(panelInsets[0]).not.toBe("");
    await root.evaluate((el: HTMLElement) => {
      el.classList.remove("panel-layout");
      el.style.paddingBottom = "100%";
    });
    await expect(root).not.toHaveClass(/panel-layout/);
    await expect(root).toHaveCSS("padding-bottom", "0px");
    await expect.poll(() => root.boundingBox()).toEqual(panelBounds);
    await expect.poll(mapInsets).toEqual(panelInsets);
    await expect.poll(() => zoom.boundingBox()).toEqual(panelZoom);
    await expect.poll(() => buttons.boundingBox()).toEqual(panelButtons);
    await expect(card).toHaveCSS("border-radius", "24px");
    await expect(card).toHaveCSS("overflow", "hidden");
    await expect.poll(async () => await nativeMap.boundingBox()).toEqual(await root.boundingBox());
    // The fallback also preserves HA's mirrored control insets in RTL.
    await root.evaluate((el: HTMLElement) => {
      el.classList.add("panel-layout", "rtl");
      el.setAttribute("dir", "rtl");
      el.style.removeProperty("padding-bottom");
    });
    const rtlInsets = await mapInsets();
    expect(rtlInsets[0]).toBe(panelInsets[1]);
    expect(rtlInsets[1]).toBe(panelInsets[0]);
    await root.evaluate((el: HTMLElement) => {
      el.classList.remove("panel-layout");
      el.style.paddingBottom = "100%";
    });
    await expect.poll(mapInsets).toEqual(rtlInsets);
    await root.evaluate((el: HTMLElement) => {
      el.classList.remove("rtl");
      el.removeAttribute("dir");
      el.classList.add("panel-layout");
      el.style.removeProperty("padding-bottom");
    });
    await page.screenshot({ path: test.info().outputPath("map-container.png") });
    await writeValues(page, { ...appearance, "native.floatingHeader": true });
    await expect(page.locator("[data-mha-native-header-band]")).toHaveCount(0);
    await expect(card).toHaveCSS("overflow", "hidden");
    await writeValues(page, { ...appearance, "sidebar.floating": false, "native.floatingHeader": true });
    await expect(card).not.toHaveCSS("overflow", "hidden");
    await writeValues(page, appearance);
    await expect(card).toHaveCSS("overflow", "hidden");
    await writeValues(page, { ...appearance, "frame.enabled":true, "frame.margin":"14px" });
    await expect.poll(async () => {
      const bounds = (await card.boundingBox())!;
      return bounds.x + bounds.width;
    }).toBeLessThanOrEqual(1258);
    const framed = (await card.boundingBox())!;
    expect(framed.y + framed.height).toBeLessThanOrEqual(818);
    await page.setViewportSize({width:390,height:840});
    await expect(card).not.toHaveCSS("overflow", "hidden");
  } finally { ws.close(); }
});

test("self-contained panels keep the frame and native layouts keep their own surface", async ({ page }) => {
  const auth = await login(), ws = await connect(auth);
  const customPath = "lab-custom-panel", appPath = "lab-integrated-app";
  const plainPath = "lab-plain-panel";
  const embeddedPath = "lab-embedded-panel", websitePath = "lab-website-panel";
  const customConfig = { name: "lab-custom-panel", module_url: "/local/lab-custom-panel.js" };
  const plainConfig = { ...customConfig, name: "lab-plain-panel" };
  const embeddedUrl = "/api/hassio_ingress/lab-fixture/";
  let loadPlainAsEntry = false;
  const panels = Object.fromEntries([
    [customPath, "custom", "Custom panel", { _panel_custom: customConfig }],
    [plainPath, "custom", "Self-contained panel", { _panel_custom: plainConfig }],
    [embeddedPath, "custom", "Embedded panel", { _panel_custom: { ...plainConfig, embed_iframe: true } }],
    [websitePath, "iframe", "Website panel", { url: embeddedUrl }],
    [appPath, "app", "Integrated app", { addon: appPath }],
  ].map(([path, component, title, config]) => [path, {
    component_name: component, url_path: path, title, config, icon: "mdi:test-tube", show_in_sidebar: true,
  }]));
  await page.route(customConfig.module_url, route => route.fulfill({
    contentType: "text/javascript",
    body: `
      // Simulate panels such as Browser Mod that load HA dependencies before
      // defining the element HA has already mounted.
      window.addEventListener("lab-define-native-panel", () => {
        customElements.define("lab-custom-panel", class extends HTMLElement {
          connectedCallback() {
            const root = this.shadowRoot ?? this.attachShadow({ mode: "open" });
            root.innerHTML = '<ha-top-app-bar-fixed><span slot="title">Custom panel</span>' +
              '<div style="height:1100px"></div><button>Bottom action</button></ha-top-app-bar-fixed>';
          }
        });
      }, { once: true });
      customElements.define("lab-plain-panel", class extends HTMLElement {
        connectedCallback() {
          const root = this.shadowRoot ?? this.attachShadow({ mode: "open" });
          root.innerHTML = '<header>Self-contained panel</header><ha-card><div style="height:1100px"></div></ha-card>' +
            '<ha-dialog><ha-top-app-bar-fixed></ha-top-app-bar-fixed></ha-dialog><button>Bottom action</button>';
        }
      });`,
  }));
  await page.route(embeddedUrl, route => route.fulfill({
    contentType: "text/html",
    body: '<!doctype html><body style="background:white"><label><input type="checkbox"> App setting</label></body>',
  }));
  // Let the native router and app component run on the Core lab. Substitute
  // panel registration, the Supervisor replies and the app document only.
  await page.routeWebSocket("**/api/websocket", socket => {
    const server = socket.connectToServer();
    const panelRequests = new Set<number>();
    socket.onMessage(message => {
      const request = JSON.parse(message.toString());
      if (request.type === "get_panels") panelRequests.add(request.id);
      if (request.type === "supervisor/ingress/info" && request.slug === appPath) {
        socket.send(JSON.stringify({ id: request.id, type: "result", success: true, result: {
          name: "Integrated app", slug: appPath, version: "1.0", state: "started", ingress_url: embeddedUrl,
        } }));
      } else if (request.type === "supervisor/ingress/session" && request.slug === appPath) {
        socket.send(JSON.stringify({ id: request.id, type: "result", success: true, result: { session: "lab-fixture" } }));
      } else server.send(message);
    });
    server.onMessage(message => {
      const data = JSON.parse(message.toString());
      for (const reply of Array.isArray(data) ? data : [data]) {
        if (reply.success && panelRequests.delete(reply.id)) {
          Object.assign(reply.result, panels);
          if (loadPlainAsEntry) {
            // Core already serves the shell here on a full page load.
            reply.result["mha-theme-park"] = { ...reply.result[plainPath], url_path: "mha-theme-park" };
          }
        }
        socket.send(JSON.stringify(reply));
      }
    });
  });
  try {
    await localLab(page, auth, ws);
    const values: Values = {
      "sidebar.floating": true, "frame.enabled": true, "frame.margin": "14px",
      "shape.cards": "24px", "cards.color": "#f8f4ef", "cards.borderWidth": "3px", "cards.blur": "8px",
      "background.kind": "solid", "background.color": "#2468a0",
    };
    await writeValues(page, values);
    const resolver = page.locator("home-assistant-main partial-panel-resolver");
    const sidebar = page.locator("home-assistant-main ha-sidebar");
    const header = page.locator("ha-drawer > ha-top-app-bar-fixed[data-mha-panel-header]");
    const back = header.getByRole("button", { name: /^(Back|Retour)$/ });
    const expectBackHeader = async () => {
      await expect(back).toBeVisible();
      await expect(header.getByRole("button")).toHaveCount(1);
      await expect(header.locator("ha-icon-button-arrow-prev")).toHaveCount(1);
    };
    const expectSurface = async (panel: ReturnType<Page["locator"]>) => {
      await expect(panel).toHaveCSS("border-radius", "24px");
      await expect(panel).toHaveCSS("border-top-width", "3px");
      await expect(panel).toHaveCSS("backdrop-filter", "blur(8px)");
      await expect(panel).toHaveCSS("background-color", "rgb(248, 244, 239)");
      await expect.poll(() => panel.evaluate(el => {
        const outer = el.parentElement!.getBoundingClientRect(), inner = el.getBoundingClientRect();
        return [inner.left - outer.left, inner.top - outer.top, outer.right - inner.right, outer.bottom - inner.bottom];
      })).toEqual([8, 8, 8, 8]);
    };
    const custom = resolver.locator("> ha-panel-custom");
    const editorBody = custom.locator("mha-theme-park-editor .top-app-bar-fixed-adjust");
    await expect(editorBody).toBeVisible();
    await expect(editorBody).toHaveCSS("border-radius", "0px");
    await expect(editorBody).toHaveCSS("backdrop-filter", "none");
    await expect(resolver).toHaveCSS("padding-top", "0px");
    await expect(header).toHaveCount(0);

    await sidebar.getByRole("link", { name: "Custom panel", exact: true }).click();
    await expect(custom.locator("lab-custom-panel")).toBeAttached();
    await expectSurface(custom);
    await page.evaluate(() => window.dispatchEvent(new Event("lab-define-native-panel")));
    const appBar = custom.locator("lab-custom-panel ha-top-app-bar-fixed");
    await expect(appBar.locator('[slot="title"]')).toHaveText("Custom panel");
    await expect(resolver).toHaveCSS("padding-top", "0px");
    await expect(custom).toHaveCSS("border-radius", "0px");
    await expect(custom).toHaveCSS("backdrop-filter", "none");
    await expect.poll(async () => (await appBar.boundingBox())?.height).toBe(812);
    await expect(header).toHaveCount(0);
    await page.screenshot({ path: test.info().outputPath("native-custom-panel.png") });
    await custom.getByRole("button", { name: "Bottom action" }).focus();
    await expect.poll(() => appBar.locator(".top-app-bar-fixed-adjust").evaluate(el => el.scrollTop)).toBeGreaterThan(0);
    await expect.poll(() => custom.evaluate(el => el.scrollTop)).toBe(0);

    await sidebar.getByRole("link", { name: "Self-contained panel", exact: true }).click();
    await expect(custom.locator("lab-plain-panel > header")).toHaveText("Self-contained panel");
    await expectSurface(custom);
    await expectBackHeader();
    const headerBounds = await header.boundingBox();
    await expect.poll(async () => (await resolver.boundingBox())?.y).toBe(headerBounds!.y + headerBounds!.height);
    await custom.getByRole("button", { name: "Bottom action" }).focus();
    await expect.poll(() => custom.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
    await expect.poll(() => header.boundingBox()).toEqual(headerBounds);
    await writeValues(page, { ...values, "native.floatingHeader": false });
    await expect(page.locator("[data-mha-native-header-band]")).toBeVisible();
    await expectBackHeader();
    await writeValues(page, values);
    await expect(page.locator("[data-mha-native-header-band]")).toHaveCount(0);

    await sidebar.getByRole("link", { name: "Embedded panel", exact: true }).click();
    await expectSurface(custom);
    const customFrame = custom.locator("iframe");
    await expect(customFrame).toHaveClass(/loaded/);
    await expectBackHeader();
    await expect.poll(() => customFrame.evaluate(el => el.clientHeight - el.parentElement!.clientHeight)).toBe(0);

    await sidebar.getByRole("link", { name: "Website panel", exact: true }).click();
    const website = resolver.locator("> ha-panel-iframe");
    await expectSurface(website);
    await expect(website.locator("iframe").contentFrame().getByRole("checkbox")).toBeVisible();
    await expect(header).toHaveCount(0);

    await sidebar.getByRole("link", { name: "Integrated app", exact: true }).click();
    const app = resolver.locator("> ha-panel-app");
    await expectSurface(app);
    const iframe = app.locator("iframe");
    await expect(iframe).toHaveClass(/loaded/);
    const setting = iframe.contentFrame().getByRole("checkbox", { name: "App setting" });
    await setting.check();
    await expectBackHeader();
    await expect.poll(async () => (await iframe.boundingBox())?.height).toBe((await app.boundingBox())!.height - 6);
    await page.screenshot({ path: test.info().outputPath("integrated-app.png") });

    await writeValues(page, { ...values, "header.clock": true });
    const clock = header.locator("button[data-mha-header-clock]");
    await expect(clock).toBeVisible();
    await expect.poll(() => clock.locator("time").evaluate(el => {
      const row = el.parentElement!.parentElement!;
      return Math.round(row.getBoundingClientRect().right - el.getBoundingClientRect().right);
    })).toBe(18);
    await clock.click();
    await expect(page.locator("notification-drawer wa-drawer [part=dialog]")).toBeVisible();
    await page.locator("notification-drawer ha-icon-button-prev").click();
    await expect(page.locator("notification-drawer wa-drawer [part=dialog]")).toHaveCount(0);

    await writeValues(page, { ...values, "sidebar.floating": false });
    await expect(app).not.toHaveCSS("border-radius", "24px");
    await expect(resolver).toHaveCSS("padding-top", "0px");
    await expect(header).toHaveCount(0);
    await expect(setting).toBeChecked();
    await writeValues(page, values);
    await expectSurface(app);
    await page.setViewportSize({ width: 390, height: 840 });
    await expect(resolver).toHaveCSS("padding-top", "0px");
    await expect(app.locator(".header ha-icon-button")).toBeVisible();
    await expect(header).toHaveCount(0);
    await expect(setting).toBeChecked();

    await page.setViewportSize({ width: 1280, height: 840 });
    await expectBackHeader();
    await back.click();
    await expect(page).toHaveURL(new RegExp(`/${websitePath}$`));
    await expect(header).toHaveCount(0);

    loadPlainAsEntry = true;
    await page.goto("/mha-theme-park");
    await expect(custom.locator("lab-plain-panel > header")).toHaveText("Self-contained panel");
    await expectBackHeader();
  } finally { ws.close(); }
});

test("Detached header can change independently of the floating sidebar", async ({page}) => {
  test.setTimeout(120_000);
  // This test checks the final layout after navigation, independently of HA's entrance animations.
  await page.emulateMedia({reducedMotion:"reduce"});
  const auth = await login(), ws = await connect(auth);
  try {
    await localLab(page, auth, ws);
    const values = {...appearance, "header.color":"#112233", "frame.enabled":true, "frame.margin":"14px"};
    const sidebar = page.locator("home-assistant-main ha-sidebar");
    const band = page.locator("[data-mha-native-header-band]");
    for (const path of ["/mha-theme-park/global", "/config/entities", "/lab-main/main", "/calendar", "/energy/electricity"]) {
      await writeValues(page, {...values, "native.floatingHeader":false});
      await page.goto(path);
      const header = page.locator("ha-top-app-bar-fixed .top-app-bar, ha-two-pane-top-app-bar-fixed .top-app-bar, hass-tabs-subpage > .toolbar, hui-root .header").filter({visible:true}).first();
      await expect(header).toBeVisible();
      await expect(band).toBeVisible();
      await expect(band).toHaveCSS("background-color","rgb(17, 34, 51)");
      await expect(async () => {
        // Read all four rectangles in the same frame, even if HA is still laying out the drawer.
        const elements = await Promise.all([
          header.elementHandle(), band.elementHandle(), sidebar.elementHandle(), sidebar.locator(".menu").elementHandle(),
        ]);
        const {h, b, s, menu} = await page.evaluate(([header, band, sidebar, menu]) => {
          const rect = (element: Element) => {
            const bounds = element.getBoundingClientRect();
            if (!bounds.width || !bounds.height) throw new Error("Header or sidebar layout is not ready");
            return {left:bounds.left, right:bounds.right, top:bounds.top, bottom:bounds.bottom, height:bounds.height};
          };
          return {h:rect(header), b:rect(band), s:rect(sidebar), menu:rect(menu)};
        }, elements);
        expect(Math.abs(h.left - b.right), path + ": band/header horizontal alignment").toBeLessThan(1);
        expect(Math.abs(h.height - b.height), path + ": band/header height difference").toBeLessThan(1);
        expect(Math.abs(s.top - h.top - 8), path + ": sidebar top offset").toBeLessThan(1);
        expect(Math.abs(menu.bottom - h.bottom), path + ": menu/header bottom alignment").toBeLessThan(2);
      }).toPass({timeout:12_000});
      await sidebar.locator(".menu ha-icon-button").first().click({trial:true});
      await page.screenshot({path:test.info().outputPath("attached-"+path.split("/")[1]+".png")});
      await writeValues(page, {...values, "native.floatingHeader":true});
      await expect(band).toHaveCount(0);
      await expect.poll(async () => (await sidebar.boundingBox())!.y).toBeLessThan(30);
    }
    for (const detached of [true,false]) {
      await writeValues(page, {...values, "sidebar.floating":false, "native.floatingHeader":detached});
      await expect(band).toHaveCount(0);
      await expect.poll(() => page.locator("hui-root .header").first().evaluate(e =>
        getComputedStyle(e,"::before").content !== "none")).toBe(detached);
    }
  } finally { ws.close(); }
});

test("Header and tabs stores an explicit attached header without changing the sidebar", async ({page}) => {
  const auth = await login(), ws = await connect(auth);
  try {
    const {read} = await localLab(page, auth, ws);
    await writeValues(page, {"sidebar.floating":true});
    await page.goto("/mha-theme-park/global");
    await page.locator("mha-theme-park-editor #module-suspension").click();
    await expect(page.locator('[data-setting="native.floatingHeader"]')).toHaveCount(0);
    await page.goto("/mha-theme-park/header");
    await page.locator("mha-theme-park-editor #module-suspension").click();
    const row = page.locator('mha-theme-park-editor [data-setting="native.floatingHeader"]');
    await expect(row).toContainText(/En-tête détachée|Detached header/);
    const toggle = row.locator("ha-switch");
    await expect.poll(() => toggle.evaluate((e:any) => e.checked)).toBe(true);
    await toggle.click();
    await expect.poll(async () => (await read()).entries["native.floatingHeader"]?.value).toBe(false);
    expect((await read()).entries["sidebar.floating"]?.value).toBe(true);
    await page.reload();
    await expect.poll(() => toggle.evaluate((e:any) => e.checked)).toBe(false);
  } finally { ws.close(); }
});

test("suspending Header restores the attached bar with a floating sidebar", async ({ page }) => {
  const auth = await login(), ws = await connect(auth);
  try {
    const { read } = await localLab(page, auth, ws);
    const values = { ...appearance, "native.floatingHeader": false, "header.color": "#112233", "header.clock": true };
    await writeValues(page, values);
    await page.goto("/mha-theme-park/header");

    const editor = page.locator("mha-theme-park-editor");
    const moduleToggle = editor.locator("#module-suspension");
    const detachToggle = editor.locator('[data-setting="native.floatingHeader"] ha-switch');
    const header = editor.locator("ha-top-app-bar-fixed .top-app-bar");
    const band = page.locator("[data-mha-native-header-band]");
    const sidebar = page.locator("home-assistant-main ha-sidebar");
    const clock = editor.locator("[data-mha-header-clock]");
    const detachedSurface = () => header.evaluate(el => getComputedStyle(el, "::before").content !== "none");

    for (const detached of [false, true]) {
      await expect(clock).toBeVisible();
      if (detached) await detachToggle.click();
      await expect.poll(detachedSurface).toBe(detached);
      await moduleToggle.click();
      await expect(clock).toHaveCount(0);
      await expect(band).toBeVisible();
      expect(await detachedSurface()).toBe(false);
      await expect(header).not.toHaveCSS("background-color", "rgb(17, 34, 51)");
      await expect(sidebar).toHaveCSS("border-radius", "24px");
      const entries = (await read()).entries;
      expect(entries["native.floatingHeader"]?.value).toBe(detached);
      expect(entries["sidebar.floating"]?.value).toBe(true);

      await moduleToggle.click();
      await expect(clock).toBeVisible();
      await expect.poll(detachedSurface).toBe(detached);
    }
  } finally { ws.close(); }
});
