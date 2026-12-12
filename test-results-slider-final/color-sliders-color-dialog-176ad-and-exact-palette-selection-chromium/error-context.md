# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: color-sliders.spec.ts >> color dialog centers preview and sliders, native footer and exact palette selection
- Location: tests/e2e/color-sliders.spec.ts:4:1

# Error details

```
Error: expect(locator).toHaveCSS(expected) failed

Locator: locator('mha-theme-park-editor').locator('ha-dialog').locator('[slot="footer"]')
Expected: "flex-end"
Error: strict mode violation: locator('mha-theme-park-editor').locator('ha-dialog').locator('[slot="footer"]') resolved to 2 elements:
    1) <div slot="footer" class="mha-dialog-actions">…</div> aka getByText('Annuler Confirmer')
    2) <slot name="footer" slot="footer"></slot> aka locator('wa-dialog > slot:nth-child(3)')

Call log:
  - Expect "toHaveCSS" with timeout 12000ms
  - waiting for locator('mha-theme-park-editor').locator('ha-dialog').locator('[slot="footer"]')

```

# Page snapshot

```yaml
- generic [ref=e9]:
  - generic [ref=e10]:
    - banner [ref=e11]:
      - generic [ref=e12]:
        - generic [ref=e13]:
          - button "Retour à MHA Theme Park" [ref=e16] [cursor=pointer]:
            - generic [ref=e20]:
              - img
          - heading "Cartes" [level=1] [ref=e22]
        - toolbar [ref=e23]:
          - button "Portée actuelle · Mes préférences" [ref=e25] [cursor=pointer]:
            - generic:
              - generic:
                - generic:
                  - img
    - main "Réglages de MHA Theme Park" [ref=e27]:
      - paragraph [ref=e28]: Surfaces, contours et tuiles
      - generic [ref=e29]:
        - generic [ref=e30]:
          - region "État du module" [ref=e31]:
            - generic [ref=e34]:
              - heading "Activer ce module" [level=2] [ref=e35]
              - generic [ref=e38] [cursor=pointer]:
                - switch "Cartes"
          - region "Cartes" [ref=e41]:
            - generic [ref=e43]:
              - heading "Cartes" [level=2] [ref=e44]
              - generic [ref=e45]:
                - generic [ref=e46]:
                  - generic [ref=e49]: Fond des cartes
                  - button "Fond des cartes" [ref=e53] [cursor=pointer]
                - generic [ref=e55]:
                  - generic [ref=e58]: Transparence du fond des cartes
                  - generic [ref=e62]:
                    - slider "Transparence du fond des cartes" [ref=e64]
                    - status [ref=e67]: 0 %
                - generic [ref=e68]:
                  - generic [ref=e71]: Flou derrière les cartes
                  - generic [ref=e75]:
                    - slider "Flou derrière les cartes" [ref=e77]
                    - status [ref=e80]: 0 %
                - generic [ref=e81]:
                  - generic [ref=e84]: Couleur de bordure des cartes
                  - button "Couleur de bordure des cartes" [ref=e88] [cursor=pointer]
                - generic [ref=e90]:
                  - generic [ref=e93]: Largeur de bordure des cartes
                  - generic [ref=e97]:
                    - slider "Largeur de bordure des cartes" [ref=e99]
                    - status [ref=e103]: "1"
                - generic [ref=e104]:
                  - generic [ref=e107]: Ombre des cartes
                  - generic [ref=e113] [cursor=pointer]:
                    - button "Ombre des cartes none" [ref=e114]:
                      - generic [ref=e117]:
                        - generic [ref=e118]: Ombre des cartes
                        - generic [ref=e119]: none
                    - generic [ref=e120]:
                      - img
                - generic [ref=e121]:
                  - generic [ref=e123]:
                    - generic [ref=e124]: Style des curseurs de tuile
                    - generic [ref=e126]: OneUI arrondit le curseur de Home Assistant. Material applique le style Material Design 3 aux curseurs à piste simple.
                  - generic [ref=e132] [cursor=pointer]:
                    - button "Style des curseurs de tuile Natif" [ref=e133]:
                      - generic [ref=e136]:
                        - generic [ref=e137]: Style des curseurs de tuile
                        - generic [ref=e138]: Natif
                    - generic [ref=e139]:
                      - img
          - region "Rayons individuels" [ref=e140]:
            - generic [ref=e142]:
              - heading "Rayons individuels" [level=2] [ref=e143]
              - generic [ref=e145]:
                - generic [ref=e148]: Rayon des tuiles
                - generic [ref=e152]:
                  - slider "Rayon des tuiles" [ref=e154]
                  - status [ref=e158]: "12"
        - complementary "Aperçu et enregistrement" [ref=e159]:
          - region "Aperçu des réglages" [ref=e160]:
            - generic [ref=e161]:
              - generic:
                - generic [ref=e162]:
                  - generic [ref=e163]:
                    - heading "Aperçu" [level=2] [ref=e164]
                    - generic [ref=e165]: Exemple · Clair
                  - figure "Aperçu d’exemple du tableau de bord" [ref=e166]:
                    - generic [ref=e167]:
                      - generic [ref=e168]:
                        - generic [ref=e171]:
                          - img
                        - generic [ref=e174]:
                          - img
                        - generic [ref=e177]:
                          - img
                        - generic [ref=e180]:
                          - img
                      - generic [ref=e181]:
                        - generic [ref=e182]:
                          - strong [ref=e183]: Maison
                          - generic [ref=e184]: Accueil
                          - generic [ref=e187]:
                            - img
                        - generic [ref=e188]:
                          - generic [ref=e189]:
                            - strong [ref=e190]: Séjour
                            - generic [ref=e191]: Vue d’ensemble
                          - generic [ref=e193]:
                            - generic [ref=e196]:
                              - img
                            - generic [ref=e197]:
                              - generic [ref=e198]: Température
                              - strong [ref=e199]: 21,5 °C
                          - generic [ref=e216]:
                            - generic [ref=e217]:
                              - generic [ref=e219]:
                                - img
                              - text: Lumières
                            - generic [ref=e220]:
                              - generic [ref=e222]:
                                - img
                              - text: 46 %
                  - generic [ref=e226] [cursor=pointer]:
                    - button "Dashboard d’essai Overview" [ref=e227]:
                      - generic [ref=e230]:
                        - generic [ref=e231]: Dashboard d’essai
                        - generic [ref=e232]: Overview
                    - generic [ref=e233]:
                      - img
                - generic [ref=e234]:
                  - button "Essayer sur le dashboard" [ref=e236] [cursor=pointer]:
                    - generic [ref=e237]: Essayer sur le dashboard
                  - button "Essayer dans Activité" [ref=e239] [cursor=pointer]:
                    - generic [ref=e240]: Essayer dans Activité
                  - button "Essayer dans Historique" [ref=e242] [cursor=pointer]:
                    - generic [ref=e243]: Essayer dans Historique
  - dialog "Réinitialiser ce module" [ref=e244]:
    - generic [ref=e245]:
      - generic:
        - banner [ref=e248]:
          - generic [ref=e249]:
            - button "Close" [ref=e254] [cursor=pointer]:
              - generic [ref=e256]:
                - img
            - generic [ref=e259]: Réinitialiser ce module
        - paragraph [ref=e263]: Les réglages de cette section seront réinitialisés.
    - generic [ref=e265]:
      - button "Annuler" [ref=e267] [cursor=pointer]:
        - generic [ref=e268]: Annuler
      - button "Confirmer" [ref=e270] [cursor=pointer]:
        - generic [ref=e271]: Confirmer
```

# Test source

```ts
  1  | import {expect,test} from "@playwright/test";
  2  | import {login,connect} from "../lab/provision.mjs";
  3  | import {swatch,visualSlider,setVisualSlider} from "./visual-controls";
  4  | test("color dialog centers preview and sliders, native footer and exact palette selection",async({page},info)=>{
  5  |   const auth=await login(),ws=await connect(auth);
  6  |   const read=async()=> (await ws.call<any>({type:"mha_theme_park/get"})).documents.find((d:any)=>d.owner==="personal"&&d.dashboard==="");
  7  |   const old=await read();
  8  |   const put=async(entries:any)=>ws.call({type:"mha_theme_park/put",owner:"personal",dashboard:"",revision:(await read())?.revision??0,entries});
  9  |   const e=(value:any)=>({value,apply:"frontend"});
  10 |   const initial={"palette.primary":e("#98b0d0"),"palette.accent":e("#804020"),"cards.color":e("#12345680")};
  11 |   await page.addInitScript(a=>localStorage.setItem("hassTokens",JSON.stringify(a)),auth);
  12 |   const editor=page.locator("mha-theme-park-editor");
  13 |   const modal=editor.locator("ha-dialog");
  14 |   const footer=modal.locator('[slot="footer"]');
  15 |   const preview=modal.locator(".color-sample span");
  16 |   const hue=visualSlider(page,"advanced-color-hue"),tone=visualSlider(page,"advanced-color-tone"),opacity=visualSlider(page,"advanced-color-alpha");
  17 |   try{
  18 |     await put(initial);
  19 |     for(const width of [1440,390,320]){
  20 |       await page.setViewportSize({width,height:850});
  21 |       await page.goto("/mha-theme-park/cards");
  22 |       await swatch(page,"cards.color").click();
  23 |       await expect(preview).toBeVisible();
  24 |       await expect(modal.locator(".color-editor > :first-child")).toHaveClass("color-sample");
  25 |       await expect(modal.locator(".color-editor > :nth-child(2)")).toHaveClass("color-palette");
  26 |       await expect(modal.locator("mha-color-wheel")).toHaveCount(0);
  27 |       await expect(modal.locator("mha-color-sliders input")).toHaveCount(3);
  28 |       for(const control of [hue,tone,opacity])await expect(control).toHaveAttribute("step","1");
  29 |       await expect(hue).toBeVisible();await expect(tone).toBeVisible();await expect(opacity).toHaveValue("50");
  30 |       await expect(preview).toHaveCSS("background-color","rgba(18, 52, 86, 0.5)");
  31 |       const alignment=await modal.evaluate(el=>{
  32 |         const b=el.shadowRoot!.querySelector(".body")!.getBoundingClientRect();
  33 |         const c=el.querySelector(".color-editor")!.getBoundingClientRect();
  34 |         const f=el.querySelector('[slot="footer"]')!;
  35 |         const r=f.getBoundingClientRect(),last=f.lastElementChild!.getBoundingClientRect();
  36 |         return {center:Math.abs((b.left+b.right-c.left-c.right)/2),footerRight:r.right-parseFloat(getComputedStyle(f).paddingRight)-last.right,contentBottom:c.bottom,footerTop:r.top};
  37 |       });
  38 |       expect(alignment.center).toBeLessThan(3);
  39 |       expect(Math.abs(alignment.footerRight)).toBeLessThan(3);
  40 |       expect(alignment.footerTop).toBeGreaterThanOrEqual(alignment.contentBottom-1);
  41 |       await modal.locator('button[data-palette-roles~="palette.primary"]').click();
  42 |       await expect(preview).toHaveCSS("background-color","rgba(152, 176, 208, 0.5)");
  43 |       await expect(opacity).toHaveValue("50");
  44 |       await setVisualSlider(opacity,100);
  45 |       await expect(preview).toHaveCSS("background-color","rgb(152, 176, 208)");
  46 |       await tone.press("Home");
  47 |       await expect(preview).toHaveCSS("background-color","rgb(0, 0, 0)");
  48 |       await tone.press("End");
  49 |       await expect(preview).toHaveCSS("background-color","rgb(255, 255, 255)");
  50 |       await setVisualSlider(hue,120);
  51 |       await expect(tone).toHaveValue("50");
  52 |       await setVisualSlider(tone,75);
  53 |       await setVisualSlider(opacity,0);
  54 |       await expect(opacity).toHaveValue("0");
  55 |       await expect(preview).toHaveCSS("background-color",/rgba\(.*0\)/);
  56 |       await setVisualSlider(opacity,75);
  57 |       await expect(modal.locator('label[for="advanced-color-alpha"] output')).toHaveText("75 %");
  58 |       expect((await read()).entries).toEqual(initial);
  59 |       await page.screenshot({path:info.outputPath("color-dialog-"+width+".png")});
  60 |       await modal.getByRole("button",{name:"Annuler",exact:true}).click();
  61 |       await expect(modal).not.toBeVisible();
  62 |       expect((await read()).entries).toEqual(initial);
  63 |     }
  64 |     await swatch(page,"cards.color").click();
  65 |     await modal.locator('button[data-palette-roles~="palette.accent"]').click();
  66 |     await setVisualSlider(opacity,75);
  67 |     await modal.getByRole("button",{name:"Appliquer",exact:true}).click();
  68 |     await expect.poll(async()=> (await read()).entries["cards.color"]?.value).toBe("#804020bf");
  69 |     await editor.getByRole("button",{name:"Réinitialiser ce module",exact:true}).click();
  70 |     await expect(footer.getByRole("button",{name:"Confirmer",exact:true})).toBeVisible();
  71 |     await expect(modal.locator(".confirmation-dialog")).toHaveCSS("text-align","center");
> 72 |     await expect(footer).toHaveCSS("justify-content","flex-end");
     |                          ^ Error: expect(locator).toHaveCSS(expected) failed
  73 |     await footer.getByRole("button",{name:"Annuler",exact:true}).click();
  74 |     await page.goto("/mha-theme-park/palette");
  75 |     await editor.getByText("Créer à partir d’une couleur",{exact:true}).click();
  76 |     await editor.locator("#palette-seed").click();
  77 |     await expect(preview).toBeVisible();
  78 |     await expect(opacity).toHaveCount(0);
  79 |     await modal.getByRole("button",{name:"Annuler",exact:true}).click();
  80 |   }finally{await put(old?.entries??{});ws.close();}
  81 | });
  82 | 
```