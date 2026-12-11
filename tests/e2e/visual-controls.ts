import {expect,type Page,type Locator} from "@playwright/test";
// Independent fixture parser: the browser editor imports localization
// catalogs and is not a Node-side test dependency.
function parseHexColor(value:string){
  if(value==="transparent")return {rgb:[0,0,0],alpha:0};
  const digits=value.match(/^#([0-9a-f]{6}|[0-9a-f]{8})$/i)?.[1];
  if(!digits)throw Error("Invalid fixture color: "+value);
  const bytes=Buffer.from(digits,"hex");
  return {rgb:[bytes[0]!,bytes[1]!,bytes[2]!],alpha:bytes[3]??255};
}
export const swatch=(page:Page,id:string)=>page.locator(`mha-theme-park-editor button.visual-color-swatch[id="${id}"]`);
export const visualSlider=(page:Page,id:string)=>page.locator(`mha-theme-park-editor ha-slider[id="${id}"]`).getByRole("slider").or(page.locator(`mha-theme-park-editor input[type="range"][id="${id}"]`));
export async function setVisualSlider(control:Locator,value:number){
  // Drive the native slider's public input contract, avoiding pixel rounding.
  await control.evaluate((el,v)=>{
    if(el instanceof HTMLInputElement&&el.type==="range"){el.value=String(v);el.dispatchEvent(new Event("input",{bubbles:true,composed:true}));return;}
    let node:Element|null=el;
    while(node&&node.localName!=="ha-slider"){
      const r=node.getRootNode();
      node=node.parentElement??(r instanceof ShadowRoot?r.host:null);
    }
    if(!node)throw Error("Missing native slider");
    (node as any).value=v;
    node.dispatchEvent(new Event("input",{bubbles:true,composed:true}));
  },value);
}
export async function chooseColor(page:Page,id:string,hex:string){
  const channels=parseHexColor(hex)!;
  await swatch(page,id).click();
  const modal=page.locator("mha-theme-park-editor ha-dialog");
  const sliders=modal.locator("mha-color-sliders");
  await expect(sliders).toBeVisible();
  await sliders.evaluate((el,rgb)=>el.dispatchEvent(new CustomEvent("color-changed",{detail:{value:rgb},bubbles:true,composed:true})),channels.rgb);
  if(await visualSlider(page,"advanced-color-alpha").count())await setVisualSlider(visualSlider(page,"advanced-color-alpha"),Math.round(channels.alpha*100/255));
  await modal.getByRole("button",{name:"Appliquer",exact:true}).click();
}
export async function expectSwatch(page:Page,id:string,hex:string){
  const value=await page.evaluate(hex=>{const e=document.createElement("span");e.style.backgroundColor=hex;document.body.append(e);const color=getComputedStyle(e).backgroundColor;e.remove();return color;},hex);
  await expect(swatch(page,id).locator("span")).toHaveCSS("background-color",value);
}
