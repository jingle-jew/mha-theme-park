import {test,expect} from "@playwright/test";
import {createServer,type ViteDevServer} from "vite";
import type {AddressInfo} from "node:net";

let server:ViteDevServer,url:string;
test.beforeAll(async()=>{
  server=await createServer({configFile:false,server:{host:"127.0.0.1",port:0},logLevel:"error"});
  await server.listen();url="http://127.0.0.1:"+(server.httpServer!.address() as AddressInfo).port;
});
test.afterAll(async()=>{await server?.close();});

for(const mobile of [false,true])test(`matching header obeys transparency on ${mobile?"mobile":"desktop"}`,async({page})=>{
  await page.setViewportSize({width:mobile?390:1280,height:840});
  if(mobile)await page.addInitScript(()=>Object.defineProperty(navigator,"userAgent",{get:()=>"Mozilla/5.0 (Linux; Android 17; Mobile)"}));
  await page.goto(url+"/tests/lab/records-layout.html");
  const results=await page.evaluate(async()=>{
    const path="/frontend/src/adapters/header.ts",registryPath="/frontend/src/registry.ts",visualPath="/frontend/src/panel/visual-values.ts";
    const {headerRules}=await import(path),{definitions}=await import(registryPath),{visualRange}=await import(visualPath);
    const shell=document.createElement("div");
    shell.style.setProperty("--primary-background-color","#e2e8f1");
    document.body.append(shell);
    const root=shell.attachShadow({mode:"open"});
    root.innerHTML='<style>.header { position:relative; height:56px; }</style><style id="rules"></style><div class="header">Header</div><div id="expected"></div>';
    const rules=root.querySelector("#rules")!,header=root.querySelector(".header")!,expected=root.querySelector<HTMLElement>("#expected")!;
    const results=[];
    for(const floating of [false,true])for(const dashboard of [false,true])for(const samePage of [false,true])for(const kind of ["solid","gradient","image"]){
      for(const transparency of [0,25,50,75,100]){
        const opacity=visualRange("header.opacity",definitions["header.opacity"],100).store(100-transparency);
        const prefs={"sidebar.floating":floating,"header.sameAsPage":samePage,"header.color":"#123456","header.opacity":opacity,"header.blur":"8px","background.kind":kind,"background.color":"#abcdef"};
        rules.textContent=headerRules(prefs,floating,{surface:".header",divider:".header",dashboard});
        const color=!samePage?"#123456":dashboard&&kind==="solid"?"#abcdef":"#e2e8f1";
        expected.style.backgroundColor=transparency===100?"transparent":transparency===0?color:`color-mix(in srgb,${color} ${100-transparency}%,transparent)`;
        const pseudo=dashboard&&floating&&innerWidth>870?"::before":null;
        const style=getComputedStyle(header,pseudo);
        results.push({floating,dashboard,samePage,kind,transparency,actual:style.backgroundColor,expected:getComputedStyle(expected).backgroundColor,blur:style.backdropFilter});
      }
    }
    shell.remove();return results;
  });
  for(const {actual,expected,blur,...scenario} of results){
    expect(actual,JSON.stringify(scenario)).toBe(expected);
    expect(blur,JSON.stringify(scenario)).toBe("blur(8px)");
  }
});
