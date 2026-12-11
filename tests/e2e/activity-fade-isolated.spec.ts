import {test,expect} from "@playwright/test";
import {createServer,type ViteDevServer} from "vite";
import type {AddressInfo} from "node:net";
let server:ViteDevServer,url:string;
test.beforeAll(async()=>{server=await createServer({configFile:false,server:{host:"127.0.0.1",port:0},logLevel:"error"});await server.listen();url="http://127.0.0.1:"+(server.httpServer!.address() as AddressInfo).port+"/tests/lab/activity-fade.html";});
test.afterAll(async()=>{await server?.close();});
test("only new activity data fades, never historical loads, recycled rows or period changes",async({page})=>{
 await page.goto(url);await page.waitForFunction(()=>!!(window as any).activityLab);
 const calls=()=>page.evaluate(()=>(window as any).activityLab.calls as {id:string;frames:{opacity?:number;translate?:string}[];options:{duration:number}}[]);
 const ids=async()=>(await calls()).filter(c=>c.frames[0]?.opacity===0).map(c=>c.id);
 const act=(expression:string)=>page.evaluate(expression);
 await act("activityLab.set(true,420)");await page.waitForTimeout(80);expect(await calls()).toEqual([]);
 await act("activityLab.append('historical')");await page.waitForTimeout(80);expect(await calls()).toEqual([]);
 await act("activityLab.prepend(['new-1','new-2'])");await expect.poll(ids).toEqual(["new-1","new-2"]);
 const info=(await calls()).filter(c=>c.frames[0]?.opacity===0);expect(info[0]!.frames.map(f=>f.opacity)).toEqual([0,1]);expect(info[0]!.options.duration).toBe(420);
 await expect(page.locator('[data-id="existing"]')).toHaveCSS("opacity","1");
 await act("activityLab.recycle()");await page.waitForTimeout(80);expect(await ids()).toEqual(["new-1","new-2"]);
 await act("activityLab.changePeriod()");await page.waitForTimeout(80);expect(await ids()).toEqual(["new-1","new-2"]);
 await act("activityLab.replace()");await page.waitForTimeout(80);expect(await ids()).toEqual(["new-1","new-2"]);
 await act("activityLab.set(false); activityLab.prepend(['disabled'])");await page.waitForTimeout(80);expect(await ids()).toEqual(["new-1","new-2"]);
 await act("activityLab.set(true,240)");await page.waitForTimeout(80);await act("activityLab.prepend(['enabled'])");await expect.poll(ids).toEqual(["new-1","new-2","enabled"]);
 await page.emulateMedia({reducedMotion:"reduce"});await act("activityLab.set(true);activityLab.prepend(['reduced'])");await page.waitForTimeout(80);expect(await ids()).toEqual(["new-1","new-2","enabled"]);
 await page.emulateMedia({reducedMotion:"no-preference"});await act("activityLab.set(true,160,false);activityLab.prepend(['outside'])");await page.waitForTimeout(80);expect(await ids()).toEqual(["new-1","new-2","enabled"]);
});

test("existing activities glide from their previous positions and never fade",async({page})=>{
 await page.goto(url);await page.waitForFunction(()=>!!(window as any).activityLab);
 const row=page.locator('[data-id="existing"]');
 const top=async()=>(await row.boundingBox())!.y;
 const calls=()=>page.evaluate(()=>(window as any).activityLab.calls as {id:string;frames:{translate?:string;opacity?:number}[];options:{duration:number;easing:string}}[]);
 const moves=async()=>(await calls()).filter(c=>c.frames[0]?.translate!==undefined);
 const act=(expression:string)=>page.evaluate(expression);
 await act("activityLab.freeze(); activityLab.set(true,500)");await page.waitForTimeout(90);
 const initial=await top();
 await act("activityLab.prepend(['one','two'],[125,90])");
 await expect.poll(async()=>(await moves()).filter(c=>c.id==="existing").length).toBe(1);
 const first=(await moves()).find(c=>c.id==="existing")!;
 expect(parseFloat(first.frames[0]!.translate!.split(" ")[1]!)).toBeCloseTo(-215,0);expect(first.frames[1]!.translate).toBe("0px 0px");
 expect(first.options.duration).toBe(500);expect(first.options.easing).toBe("ease-out");
 await expect.poll(top).toBeCloseTo(initial,0);
 await act("activityLab.seek(200)");
 await expect.poll(top).toBeGreaterThan(initial);
 expect(await top()).toBeLessThan(initial+215);
 await expect(row).toHaveCSS("opacity","1");
 // Another batch interrupts the current slide, starting from its visual location.
 await act("activityLab.prepend(['three'])");
 await expect.poll(async()=>(await moves()).filter(c=>c.id==="existing").length).toBe(2);
 expect(await top()).toBeLessThan(initial+269);
 await act("activityLab.finish()");
 await expect.poll(top).toBeCloseTo(initial+269,0);
 await expect(row).toHaveCSS("opacity","1");
 const count=(await moves()).length;
 await act("activityLab.recycle()");await page.waitForTimeout(80);
 await act("activityLab.scroll()");await page.waitForTimeout(80);
 await act("activityLab.append('historical')");await page.waitForTimeout(80);
 expect((await moves()).length).toBe(count);
});

test("a measured resize starts only one synchronized animation and keeps old rows opaque",async({page})=>{
 await page.goto(url);await page.waitForFunction(()=>!!(window as any).activityLab);
 await page.evaluate(()=> (window as any).activityLab.set(true,300));
 await page.waitForTimeout(80);
 const result=await page.evaluate(async()=>{
   const lab=(window as any).activityLab;
   const initial=lab.snapshot().find((r:any)=>r.id==="existing").y;
   const frames:any[]=[];
   lab.prepend(["large"],[125]);
   const start=performance.now();
   await new Promise<void>(resolve=>{
     const tick=()=>{const rows=lab.snapshot();frames.push({old:rows.find((r:any)=>r.id==="existing"),fresh:rows.find((r:any)=>r.id==="large"),count:lab.calls.length});
       if(performance.now()-start<700)requestAnimationFrame(tick);else resolve();};
     requestAnimationFrame(tick);
   });
   return {initial,frames,calls:lab.calls};
 });
 const moves=result.calls.filter((c:any)=>c.id==="existing"&&c.frames[0].translate!==undefined);
 const fades=result.calls.filter((c:any)=>c.id==="large"&&c.frames[0].opacity===0);
 expect(moves).toHaveLength(1);expect(fades).toHaveLength(1);
 expect(parseFloat(moves[0].frames[0].translate.split(" ")[1])).toBeCloseTo(-125,0);
 expect(Math.abs(moves[0].time-fades[0].time)).toBeLessThan(16);
 expect(fades[0].frames[0].clipPath).toContain("125px");
 const before=result.frames.filter((f:any)=>f.count===0&&f.old&&f.fresh);
 for(const f of before){expect(f.old.y).toBeCloseTo(result.initial,0);expect(f.fresh.opacity).toBe(0);}
 const old=result.frames.filter((f:any)=>f.old).map((f:any)=>f.old);
 expect(old.every((r:any)=>r.opacity===1)).toBe(true);
 expect(old.at(-1).y).toBeCloseTo(result.initial+125,0);
 expect(old.at(-1).inlineTranslate).toBe("");
 expect(result.frames.at(-1).fresh.inlineOpacity).toBe("");
 expect(result.frames.at(-1).fresh.opacity).toBe(1);
});
