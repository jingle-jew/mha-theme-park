import { expect, test } from "@playwright/test";
import { gaugesAvailable } from "../../frontend/src/modules/availability";
import { login, connect } from "../lab/provision.mjs";
import { localLab } from "./local-preferences";

test("each active preview is first and stays below the HA bar while scrolling", async ({page},info)=>{
  const auth=await login(),ws=await connect(auth);
  const pages=["palette","cards","shapes","background","charts",...(gaugesAvailable?["gauges"]:[]),"screensaver"];
  try {
    const {write,read}=await localLab(page,auth,ws);
    const entries={
      "background.kind":{value:"image",apply:"frontend" as const},
      "background.image":{value:"/static/icons/favicon-192x192.png",apply:"frontend" as const},
      ...Object.fromEntries(pages.map(id=>["module."+id+".suspended",{value:false,apply:"frontend" as const}])),
    };
    await write(entries);
    const editor=page.locator("mha-theme-park-editor");
    const pinned=editor.locator(".layout > .sticky-preview:first-child");
    for(const id of pages){
      await page.evaluate(id=>{
        history.pushState(null,"","/mha-theme-park/"+id);
        window.dispatchEvent(new CustomEvent("location-changed",{detail:{replace:false}}));
      },id);
      await expect(pinned.locator('[data-preview="'+id+'"]')).toBeVisible();
      await expect(pinned).toHaveCSS("background-image","none");
      await expect(pinned).toHaveCSS("background-color","rgba(0, 0, 0, 0)");
      for(const width of [1280,390,320]){
        await page.setViewportSize({width,height:width===1280?720:844});
        const geometry=await pinned.evaluate(async preview=>{
          const bar=preview.closest("ha-top-app-bar-fixed")?.shadowRoot;
          const scroller=bar?.querySelector("slot:not([name])")?.parentElement??preview.closest("main")!;
          const frame=()=>new Promise<void>(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())));
          scroller.scrollTop=0;
          await frame();await frame();
          const initial=preview.getBoundingClientRect().height;
          const max=scroller.scrollHeight-scroller.clientHeight;
          const positions=[];
          for(const offset of [max/2,max]){
            scroller.scrollTop=offset;
            await frame();await frame();
            const bounds=preview.getBoundingClientRect();
            positions.push({top:bounds.top,bar:scroller.getBoundingClientRect().top,height:bounds.height,scroll:scroller.scrollTop});
          }
          return {initial,max,positions,overflow:preview.scrollWidth-preview.clientWidth,inner:preview.scrollHeight-preview.clientHeight};
        });
        const tag=id+" "+width+" "+JSON.stringify(geometry);
        if(width<600){
          expect(geometry.max,tag).toBeGreaterThan(120);
          expect.soft(geometry.positions[1]!.height,tag).toBeLessThan(geometry.initial*.85);
        }
        if(width>=600)expect.soft(geometry.positions[1]!.height,tag).toBeCloseTo(geometry.initial,0);
        expect.soft(geometry.inner,tag).toBeLessThanOrEqual(2);
        expect(geometry.overflow,tag).toBeLessThanOrEqual(1);
        for(const pos of geometry.positions){
          expect(pos.height,tag).toBeLessThanOrEqual(page.viewportSize()!.height*.36+1);
          expect(pos.top,tag).toBeGreaterThanOrEqual(pos.bar-1);
          if(pos.scroll>=120)expect(pos.top,tag).toBeLessThanOrEqual(pos.bar+1);
        }
        await expect(pinned).toHaveCSS("box-shadow","none");
        await expect(editor.locator(".settings-column")).not.toHaveCSS("clip-path","none");
        if(width===390)await page.screenshot({path:info.outputPath(id+".png")});
        await pinned.evaluate(preview=>{
          const bar=preview.closest("ha-top-app-bar-fixed")?.shadowRoot;
          (bar?.querySelector("slot:not([name])")?.parentElement??preview.closest("main")!).scrollTop=0;
        });
        await expect.poll(()=>pinned.evaluate(el=>el.getBoundingClientRect().height)).toBeCloseTo(geometry.initial,0);
      }
    }
    expect((await read()).entries).toEqual(entries);
  }finally{ws.close();}
});
