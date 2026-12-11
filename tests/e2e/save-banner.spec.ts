import {expect,test} from "@playwright/test";
import {login,connect} from "../lab/provision.mjs";
import {localLab} from "./local-preferences";
import {visualSlider,setVisualSlider} from "./visual-controls";

test("autosave status remains bounded on desktop and appears as a mobile error banner",async({page})=>{
 const auth=await login(),ws=await connect(auth);
 const {read,write}=await localLab(page,auth,ws);
 const editor=page.locator("mha-theme-park-editor"),footer=editor.locator(".module-footer");
 try{
  await write({"module.cards.suspended":{value:false,apply:"frontend"}});
  await page.goto("/mha-theme-park/cards");
  const slider=visualSlider(page,"cards.opacity");
  for(const width of [1440,1024,768,390,320]){
   await page.setViewportSize({width,height:840});
   await expect(slider).toBeVisible();
   await expect(footer.getByRole("button",{name:"Enregistrer",exact:true})).toHaveCount(0);
   // Simulate a storage failure only within the isolated browser context.
   await page.evaluate(()=>{
    const original=Storage.prototype.setItem;
    (window as any).__restoreMhaStorage=()=>{Storage.prototype.setItem=original;};
    Storage.prototype.setItem=function(key,value){
     if(key.startsWith("mha-theme-park:v2:"))throw new DOMException("Test quota exceeded","QuotaExceededError");
     original.call(this,key,value);
    };
   });
   const value=width===1440?20:width===1024?35:width===768?50:width===390?65:80;
   await setVisualSlider(slider,value);
   await expect(footer).toHaveAttribute("data-pending","");
   const retry=footer.getByRole("button",{name:"Réessayer",exact:true});
   await expect(retry).toBeVisible();
   if(width<=390){
    await expect(footer).toHaveCSS("position","fixed");
    await expect.poll(async()=>{const r=await footer.boundingBox();return !!r&&r.x>=0&&r.x+r.width<=width+1&&r.y+r.height<=841;}).toBe(true);
   }
   await page.evaluate(()=> (window as any).__restoreMhaStorage());
   await retry.click();
   await expect.poll(async()=> (await read()).entries["cards.opacity"]?.value).toBe(value);
   await expect(footer).not.toHaveAttribute("data-pending","");
   if(width<=390)await expect(footer).toBeHidden();
  }
  await page.goto("/mha-theme-park/transfer");
  await expect(footer).toHaveCount(0);
  await expect(editor.locator(".native-transfer")).toBeVisible();
 }finally{ws.close();}
});
