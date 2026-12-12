import assert from "node:assert/strict";
import { execFile, execFileSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { chromium } from "playwright";
import { base, connect, login } from "./provision.mjs";

const engine = process.env.MHA_CONTAINER_ENGINE ?? "podman";
const port = new URL(base).port;
const name = `mha-theme-park-lab-${port}`;
const source = fileURLToPath(new URL(`../../.lab/config-${port}`, import.meta.url));
const details = JSON.parse(execFileSync(engine, ["inspect", name], { encoding: "utf8" }));
const mount = details[0].Mounts.find(({ Destination }) => Destination === "/config");
assert.equal(realpathSync(mount.Source), realpathSync(source), "Only restart the project-owned Home Assistant fixture");
const run = promisify(execFile);
const persistedFixture = `
import json
from pathlib import Path
root = Path('/config/.storage')
def data(name):
    path = root / name
    return json.loads(path.read_text()).get('data', {}) if path.exists() else {}
print(json.dumps({
    'integration': any(entry.get('domain') == 'mha_theme_park' for entry in data('core.config_entries').get('entries', [])),
    'dashboard': any(item.get('url_path') == 'lab-main' for item in data('lovelace_dashboards').get('items', [])),
    'view': any(view.get('path') == 'main' for view in data('lovelace.lab_main').get('config', {}).get('views', [])),
}))
`;
async function ready(phase) {
  let lastError;
  for (let attempt = 0; attempt < 90; attempt++) {
    let ws;
    try {
      if (!(await fetch(`${base}/auth/providers`)).ok) throw Error("HA still booting");
      const auth=await login();
      ws=await connect(auth);
      const config=await ws.call({type:"get_config"});
      if(config.state!=="RUNNING")throw Error("HA startup has not finished");
      const snapshot=await ws.call({type:"mha_theme_park/get"});
      if(!snapshot.available)throw Error("Integration still booting");
      // Config entries and storage dashboards can be usable before their
      // deferred disk writes finish. Do not restart a half-prepared fixture.
      const {stdout}=await run(engine,["exec",name,"python3","-c",persistedFixture]);
      const persisted=JSON.parse(stdout);
      assert.deepEqual(persisted,{integration:true,dashboard:true,view:true},"The lab fixture must be saved before restart");
      return {ws,auth,snapshot};
    } catch (error) {
      lastError=error;
      ws?.close();
      await new Promise(done=>setTimeout(done,1000));
    }
  }
  throw Error(`The isolated integration did not become ready (${phase}): ${lastError?.message}`,{cause:lastError});
}

const first=await ready("before restart");
const user=await first.ws.call({type:"auth/current_user"});
const key="mha-theme-park:v2:"+user.id;
const fixture={revision:7,enabled:true,entries:{
  "palette.primary":{apply:"frontend",value:"#137970"},
  "cards.opacity":{apply:"frontend",value:0}
}};
const browser=await chromium.launch();
let context,page;
try{
 context=await browser.newContext({baseURL:base});
 await context.tracing.start({screenshots:true,snapshots:true});
 page=await context.newPage();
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
  assert.deepEqual(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key),fixture);
  await page.waitForFunction(()=>getComputedStyle(document.documentElement).getPropertyValue("--primary-color").trim()==="#137970");
 };
 await page.goto("/lab-main/main");
 await assertLocal();
 first.ws.close();
 // Keep the Playwright transport responsive while Core closes browser sockets.
 const restarted=await run(engine,["restart",name]);
 process.stdout.write(restarted.stdout);
 process.stderr.write(restarted.stderr);
 const second=await ready("after restart");
 try{
  assert.deepEqual(second.snapshot,first.snapshot,"The legacy migration snapshot must remain unchanged across restart");
  await page.reload();
  await assertLocal();
  console.log("Browser-local sparse preferences survived an isolated Core restart; legacy snapshot unchanged.");
 }finally{second.ws.close();}
 await context.tracing.stop();
}catch(error){
 // A failed pre-suite probe otherwise leaves no artifact to distinguish lost
 // storage, a disconnected native HA page and an unapplied appearance effect.
 try{
  const output=join(process.env.MHA_TEST_OUTPUT??"test-results","persistence");
  await mkdir(output,{recursive:true});
  if(page){
   const state=await page.evaluate(key=>{
    const hass=document.querySelector("home-assistant")?.hass;
    return {url:location.href,connected:hass?.connection?.connected,user:hass?.user?.id,
     version:hass?.config?.version,bootstrap:!!customElements.get("mha-theme-park-panel"),
     primary:getComputedStyle(document.documentElement).getPropertyValue("--primary-color").trim(),
     stored:localStorage.getItem(key),seeded:sessionStorage.getItem("mha-persistence-seeded")};
   },key).catch(()=>({pageUnavailable:true}));
   console.error("Persistence probe state:",JSON.stringify(state));
   await writeFile(join(output,"state.json"),JSON.stringify(state,null,2));
   await page.screenshot({path:join(output,"failure.png"),timeout:5000}).catch(()=>{});
  }
  await context?.tracing.stop({path:join(output,"trace.zip")}).catch(()=>{});
 }catch(diagnosticError){console.error("Unable to save persistence diagnostics:",diagnosticError);}
 throw error;
}finally{
 first.ws.close();
 await browser.close();
}
