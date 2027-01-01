import { expect, test, type Page } from "@playwright/test";
import { login } from "../lab/provision.mjs";

async function activate(page:Page){const toggle=page.locator("mha-theme-park-editor #module-suspension");await expect(toggle).toBeVisible();if(!await toggle.evaluate((el:any)=>el.checked))await toggle.click();}
async function verifyRow(page: Page, key: string, layout: "inline"|"stacked") {
  const row=page.locator(`mha-theme-park-editor [data-setting="${key}"]`);
  await expect(row).toBeVisible();
  await expect(row).toHaveAttribute("data-layout",layout);
  await expect.poll(()=>row.evaluate((e,layout)=>{
    const heading=e.querySelector('[slot="heading"]')!.getBoundingClientRect();
    const content=e.querySelector(".native-setting-content")!.getBoundingClientRect();
    const bounds=e.getBoundingClientRect();
    const card=e.closest("ha-card")?.getBoundingClientRect()??bounds;
    const controls=[...e.querySelectorAll("ha-switch,input[role=switch]")].map(n=>n.getBoundingClientRect());
    if(controls.some(r=>r.width<=0||r.right>Math.min(bounds.right,card.right)+1||r.left<bounds.left-1))return false;
    if(content.width<=0)return false;
    return layout==="inline" ?
      content.x>=heading.right-1 && content.right<=bounds.right+1 &&
      content.y<heading.bottom+8 && content.bottom>heading.top-8 :
      content.y>=heading.bottom-1 && content.right<=bounds.right+1;
  },layout)).toBe(true);
}

test("compact settings stay beside labels while long editors retain full width",async({page})=>{
  const auth=await login();
  await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),auth);
  for(const width of [1440,390]){
    await page.setViewportSize({width,height:900});
    await page.goto("/mha-theme-park/global");
    await activate(page);
    for(const key of ["native.activity","native.history","native.todo","native.calendar","native.settingsIcons"]) await verifyRow(page,key,"inline");
    const menuRow = page.locator('.icon-row[data-path="config/integrations"]');
    await expect(menuRow.locator("ha-icon-picker")).toBeVisible();
    const name = await menuRow.locator(":scope > ha-input").boundingBox();
    const icon = await menuRow.locator("ha-icon-picker").boundingBox();
    expect(name!.x + name!.width).toBeLessThan(icon!.x);
    expect(Math.abs(name!.y - icon!.y)).toBeLessThan(8);
    await expect(page.locator("mha-theme-park-editor .setting-tools")).toHaveCount(0);
    await page.goto("/mha-theme-park/shapes");
    await activate(page);
    await verifyRow(page,"shape.fields","inline");
    await verifyRow(page,"buttons.button","inline");
    await page.goto("/mha-theme-park/sidebar");
    await activate(page);
    await verifyRow(page,"sidebar.title","stacked");
    await verifyRow(page,"sidebar.floating","inline");
  }
});
