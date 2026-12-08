import {expect,test} from "@playwright/test";
import {login,connect} from "../lab/provision.mjs";

test("native image upload persists dashboard and device backgrounds",async({page})=>{
  const auth=await login(),ws=await connect(auth);
  const read=async()=> (await ws.call<any>({type:"mha_theme_park/get"})).documents.find((d:any)=>d.owner==="personal"&&d.dashboard==="");
  const old=await read();
  const put=async(entries:any)=>ws.call({type:"mha_theme_park/put",owner:"personal",dashboard:"",revision:(await read())?.revision??0,entries});
  const image=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aDioAAAAASUVORK5CYII=","base64");
  const path=/^\/api\/image\/serve\/[a-f0-9]{32}\/original$/;
  const picker=page.locator("mha-image-upload");
  await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),auth);
  try{
    await put({});
    await page.goto("/mha-theme-park/background");
    await expect(picker).toBeVisible();
    await picker.locator('input[type=file]').setInputFiles({name:"invalid.svg",mimeType:"image/svg+xml",buffer:Buffer.from("<svg/>")});
    await expect(picker.getByRole("alert")).toContainText("Format non pris en charge");
    await picker.locator('input[type=file]').setInputFiles({name:"mha-test.png",mimeType:"image/png",buffer:image});
    await expect.poll(async()=> (await read())?.entries["background.image"]?.value).toMatch(path);
    await expect.poll(async()=> (await read())?.entries["background.kind"]?.value).toBe("image");
    const url=(await read()).entries["background.image"].value;
    expect((await page.request.get(url)).ok()).toBe(true);
    await expect(picker.locator("img")).toHaveAttribute("src",url);
    await page.reload();
    await expect(picker.locator("img")).toHaveAttribute("src",url);
    await picker.getByText("Utiliser une URL à la place",{exact:true}).click();
    await expect(picker.getByRole("textbox",{name:"URL de l’image"})).toHaveValue(url);
    await picker.getByRole("button",{name:"Retirer l’image"}).click();
    await expect.poll(async()=> (await read())?.entries["background.image"]).toBeUndefined();
    expect((await page.request.get(url)).ok()).toBe(true);
    await page.goto("/mha-theme-park/screensaver");
    await expect(picker).toBeVisible();
    await picker.locator(".drop").evaluate((el,bytes)=>{
      const data=new DataTransfer();data.items.add(new File([new Uint8Array(bytes)],"mha-saver.png",{type:"image/png"}));
      el.dispatchEvent(new DragEvent("drop",{bubbles:true,cancelable:true,dataTransfer:data}));
    },Array.from(image));
    const device=()=>page.evaluate(()=>{const id=(document.querySelector("home-assistant") as any).hass.user.id;return JSON.parse(localStorage.getItem("mha-theme-park:v1:"+id)??"{}").entries??{};});
    await expect.poll(async()=> (await device())["screensaver.image"]?.value).toMatch(path);
    await expect.poll(async()=> (await device())["screensaver.backgroundMode"]?.value).toBe("image");
    const saverUrl=(await device())["screensaver.image"].value;
    await page.reload();
    await expect(picker.locator("img")).toHaveAttribute("src",saverUrl);
    await page.getByRole("button",{name:"Aperçu de la veille",exact:true}).click();
    await expect(page.locator("dialog[data-mha-saver=preview] [data-mha-saver-background]")).toHaveCSS("background-image",new RegExp(saverUrl));
    await page.locator("dialog[data-mha-saver=preview] button").click();
  }finally{await put(old?.entries??{});ws.close();}
});
