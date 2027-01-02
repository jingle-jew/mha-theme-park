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
          const snap=getComputedStyle(scroller).scrollSnapType;
          const max=scroller.scrollHeight-scroller.clientHeight;
          const positions=[];
          for(const offset of [max/2,max]){
            scroller.scrollTop=offset;
            await frame();await frame();
            const motion=preview.getAnimations();
            await Promise.allSettled(motion.map(animation=>animation.finished));
            await frame();
            const bounds=preview.getBoundingClientRect();
            positions.push({top:bounds.top,bar:scroller.getBoundingClientRect().top,height:bounds.height,scroll:scroller.scrollTop});
          }
          return {snap,initial,max,positions,overflow:preview.scrollWidth-preview.clientWidth,inner:preview.scrollHeight-preview.clientHeight};
        });
        const tag=id+" "+width+" "+JSON.stringify(geometry);
        expect(geometry.snap,tag).toBe("none");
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
        await expect(editor.locator(".settings-column")).toHaveCSS("clip-path","none");
        await expect(editor.locator(".settings-column")).toHaveCSS("mask-image","none");
        await expect(editor.locator(".settings-column ha-card").first()).not.toHaveCSS("clip-path","none");
        if(width===390)await page.screenshot({path:info.outputPath(id+".png")});
        await pinned.evaluate(preview=>{
          const bar=preview.closest("ha-top-app-bar-fixed")?.shadowRoot;
          (bar?.querySelector("slot:not([name])")?.parentElement??preview.closest("main")!).scrollTop=0;
        });
        await expect(editor.locator(".settings-column [style*=mask-image]")).toHaveCount(0);
        await expect.poll(()=>pinned.evaluate(el=>el.getBoundingClientRect().height)).toBeCloseTo(geometry.initial,0);
      }
    }
    expect((await read()).entries).toEqual(entries);
  }finally{ws.close();}
});

test("mobile preview interpolates both ways and honors reduced motion",async({page},info)=>{
  const auth=await login(),ws=await connect(auth);
  try {
    await page.setViewportSize({width:390,height:844});
    const {write}=await localLab(page,auth,ws);
    const id=gaugesAvailable?"gauges":"charts";
    await write({["module."+id+".suspended"]:{value:false,apply:"frontend"}});
    await page.goto("/mha-theme-park/"+id);
    const preview=page.locator("mha-theme-park-editor .sticky-preview");
    await expect(preview).toBeVisible();
    const scroll=async (down:boolean)=>preview.evaluate((el,down)=>{
      const bar=el.closest("ha-top-app-bar-fixed")?.shadowRoot;
      (bar?.querySelector("slot:not([name])")?.parentElement??el.closest("main")!).scrollTop=down?250:0;
    },down);
    const height=()=>preview.evaluate(el=>el.getBoundingClientRect().height);
    const full=await height();
    await preview.evaluate(el=>{
      const observer=new MutationObserver(()=>{
        if(!el.hasAttribute("data-moving"))return;
        observer.disconnect();
        for(const animation of el.getAnimations({subtree:true})){
          animation.pause();
          animation.currentTime=80;
        }
      });
      observer.observe(el,{attributes:true,attributeFilter:["data-moving"]});
    });
    await scroll(true);
    await expect(preview).toHaveAttribute("data-moving","");
    const middle=await height();
    expect(middle).toBeLessThan(full-5);
    await page.screenshot({path:info.outputPath("mid-transition.png")});
    await scroll(false);
    await expect(page.locator(".preview-marker")).not.toHaveAttribute("data-pinned","");
    await expect(preview).not.toHaveAttribute("data-moving","");
    await expect.poll(height).toBeCloseTo(full,0);
    await page.emulateMedia({reducedMotion:"reduce"});
    await scroll(true);
    await expect(page.locator(".preview-marker")).toHaveAttribute("data-pinned","");
    await expect.poll(height).toBeLessThan(full*.85);
    await expect(preview).not.toHaveAttribute("data-moving","");
    expect(await preview.evaluate(el=>el.getAnimations().length)).toBe(0);
  }finally{ws.close();}
});

test("compact preview fades the crossing surface without isolating card blur",async({page},info)=>{
  const auth=await login(),ws=await connect(auth);
  try {
    await page.setViewportSize({width:390,height:844});
    const {write}=await localLab(page,auth,ws);
    await write({
      "module.shapes.suspended":{value:false,apply:"frontend"},
      "module.cards.suspended":{value:false,apply:"frontend"},
      "cards.opacity":{value:45,apply:"frontend"},
      "cards.blur":{value:"12px",apply:"frontend"},
    });
    await page.goto("/mha-theme-park/shapes");
    const editor=page.locator("mha-theme-park-editor");
    const preview=editor.locator(".sticky-preview");
    const card=editor.locator(".settings-column > .module-section > ha-card").nth(1);
    await expect(card).toHaveCSS("backdrop-filter","blur(12px)");
    await preview.evaluate(el=>{
      el.parentElement!.style.background="repeating-linear-gradient(90deg,#18294b 0 8px,#5ed5bc 8px 16px)";
    });
    await page.screenshot({path:info.outputPath("expanded.png")});
    await preview.evaluate(el=>{
      const bar=el.closest("ha-top-app-bar-fixed")?.shadowRoot;
      (bar?.querySelector("slot:not([name])")?.parentElement??el.closest("main")!).scrollTop=150;
    });
    await expect(editor.locator(".preview-marker")).toHaveAttribute("data-pinned","");
    await expect(preview).not.toHaveAttribute("data-moving","");
    await card.evaluate(el=>{
      const bar=el.closest("ha-top-app-bar-fixed")?.shadowRoot;
      const scroller=bar?.querySelector("slot:not([name])")?.parentElement??el.closest("main")!;
      scroller.scrollTop+=el.getBoundingClientRect().top-el.closest(".layout")!.querySelector(".sticky-preview")!.getBoundingClientRect().bottom+50;
    });
    await expect(card).toHaveCSS("mask-image",/^linear-gradient/);
    await expect(card).toHaveCSS("backdrop-filter","blur(12px)");
    await expect(editor.locator(".settings-column")).toHaveCSS("clip-path","none");
    await expect(editor.locator(".settings-column")).toHaveCSS("mask-image","none");
    const shot=await page.screenshot({path:info.outputPath("blur.png"),scale:"css"});
    // Chromium can report the correct computed blur while painting sharp stripes.
    if(info.project.name==="chromium"){
      const y=Math.round((await preview.boundingBox())!.y+(await preview.boundingBox())!.height)+38;
      const contrast=await page.evaluate(async({data,y})=>{
        const image=new Image();
        image.src="data:image/png;base64,"+data;
        await image.decode();
        const canvas=document.createElement("canvas");
        canvas.width=image.width;
        canvas.height=image.height;
        const ctx=canvas.getContext("2d")!;
        ctx.drawImage(image,0,0);
        const pixels=ctx.getImageData(90,y,200,1).data;
        const green=pixels.filter((_,index)=>index%4===1);
        return Math.max(...green)-Math.min(...green);
      },{data:shot.toString("base64"),y});
      expect(contrast).toBeLessThan(12);
    }
  }finally{ws.close();}
});

test("continuous scroll keeps the fade aligned without rewriting card styles",async({page},info)=>{
  const auth=await login(),ws=await connect(auth);
  try {
    await page.setViewportSize({width:390,height:844});
    const {write}=await localLab(page,auth,ws);
    await write({"module.shapes.suspended":{value:false,apply:"frontend"}});
    await page.goto("/mha-theme-park/shapes");
    const preview=page.locator("mha-theme-park-editor .sticky-preview");
    await expect(preview).toBeVisible();
    await preview.evaluate(el=>{
      const bar=el.closest("ha-top-app-bar-fixed")?.shadowRoot;
      (bar?.querySelector("slot:not([name])")?.parentElement??el.closest("main")!).scrollTop=160;
    });
    await expect(page.locator(".preview-marker")).toHaveAttribute("data-pinned","");
    await expect(preview).not.toHaveAttribute("data-moving","");
    const result=await preview.evaluate(async el=>{
      const bar=el.closest("ha-top-app-bar-fixed")?.shadowRoot;
      const scroller=bar?.querySelector("slot:not([name])")?.parentElement??el.closest("main")!;
      const cards=Array.from(el.parentElement!.querySelectorAll(".settings-column > .module-section > ha-card"));
      let writes=0, samples=0, error=0, interpolated=0;
      const observer=new MutationObserver(records=>writes+=records.length);
      for(const card of cards) observer.observe(card,{attributes:true,attributeFilter:["style"]});
      for(let i=0;i<60;i++){
        scroller.scrollTop=160+Math.min(i,60-i)*17;
        await new Promise(requestAnimationFrame);
        const edge=el.getBoundingClientRect().bottom;
        for(const card of cards){
          const rect=card.getBoundingClientRect();
          if(rect.top>=edge || rect.bottom<=edge) continue;
          const clip=getComputedStyle(card).clipPath;
          const match=clip.match(/^inset\(([-.\d]+)(px|%)/);
          const calc=clip.match(/^inset\(calc\(([.\d]+)% ([-+]) ([.\d]+)px\)/);
          if(!match && !calc) {interpolated++;continue;}
          const top=calc?Number(calc[1])*rect.height/100+Number(calc[2]!+calc[3]!):Number(match![1])*(match![2]==="%"?rect.height/100:1);
          error=Math.max(error,Math.abs(rect.top+top-edge));
          samples++;
        }
      }
      observer.disconnect();
      return {writes,samples,error,interpolated,transition:getComputedStyle(cards[0]!).transition};
    });
    console.log(info.project.name,result);
    expect(result.interpolated).toBe(0);
    expect(result.samples).toBeGreaterThan(35);
    expect(result.error).toBeLessThan(2);
    if(info.project.name==="chromium") expect(result.writes).toBe(0);
  }finally{ws.close();}
});
