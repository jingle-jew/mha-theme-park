import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { base, connect, login } from "./provision.mjs";

const engine = process.env.MHA_CONTAINER_ENGINE ?? "podman";
const port = new URL(base).port;
const name = `mha-theme-park-lab-${port}`;
const source = fileURLToPath(new URL(`../../.lab/config-${port}`, import.meta.url));
const details = JSON.parse(execFileSync(engine, ["inspect", name], { encoding: "utf8" }));
const mount = details[0].Mounts.find(({ Destination }) => Destination === "/config");
assert.equal(realpathSync(mount.Source), realpathSync(source), "Only restart the project-owned Home Assistant fixture");
async function ready() {
  for (let attempt = 0; attempt < 90; attempt++) {
    let ws;
    try {
      if (!(await fetch(`${base}/auth/providers`)).ok) throw Error("HA still booting");
      const auth=await login();
      ws=await connect(auth);
      const snapshot=await ws.call({type:"mha_theme_park/get"});
      if(!snapshot.available)throw Error("Integration still booting");
      return {ws,auth,snapshot};
    } catch {
      ws?.close();
      await new Promise(done=>setTimeout(done,1000));
    }
  }
  throw Error("The isolated integration did not become ready after restart");
}

const first=await ready();
const user=await first.ws.call({type:"auth/current_user"});
const key="mha-theme-park:v2:"+user.id;
const fixture={revision:7,enabled:true,entries:{
  "palette.primary":{apply:"frontend",value:"#137970"},
  "cards.opacity":{apply:"frontend",value:0}
}};
const browser=await chromium.launch();
try{
 const page=await browser.newPage({baseURL:base});
 await page.addInitScript(({auth,key,fixture})=>{
  if(!localStorage.getItem("hassTokens"))localStorage.setItem("hassTokens",JSON.stringify(auth));
  // Seed exactly once per browser context; do not recreate missing storage
  // after the restart, or the test would hide a persistence failure.
  if(!sessionStorage.getItem("mha-persistence-seeded")){
   localStorage.setItem(key,JSON.stringify(fixture));
   sessionStorage.setItem("mha-persistence-seeded","yes");
  }
 },{auth:first.auth,key,fixture});
 const assertLocal=async()=>{
  await page.waitForFunction(()=>getComputedStyle(document.documentElement).getPropertyValue("--primary-color").trim()==="#137970");
  assert.deepEqual(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key),fixture);
 };
 await page.goto("/lab-main/main");
 await assertLocal();
 first.ws.close();
 execFileSync(engine,["restart",name],{stdio:"inherit"});
 const second=await ready();
 try{
  assert.deepEqual(second.snapshot,first.snapshot,"The legacy migration snapshot must remain unchanged across restart");
  await page.reload();
  await assertLocal();
  console.log("Browser-local sparse preferences survived an isolated Core restart; legacy snapshot unchanged.");
 }finally{second.ws.close();}
}finally{
 first.ws.close();
 await browser.close();
}
