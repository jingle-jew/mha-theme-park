import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { base, connect, login } from "./provision.mjs";

const engine = process.env.MHA_CONTAINER_ENGINE ?? "podman";
const port = new URL(base).port;
const name = `mha-theme-park-lab-${port}`;
const source = fileURLToPath(new URL(`../../.lab/config-${port}`, import.meta.url));
const details = JSON.parse(execFileSync(engine, ["inspect", name], { encoding: "utf8" }));
const mount = details[0].Mounts.find(({ Destination }) => Destination === "/config");
assert.equal(realpathSync(mount.Source), realpathSync(source), "Only restart the project-owned Home Assistant fixture");

const scope = { owner: "personal", dashboard: "lab-alt" };

const find = ({ documents }) => documents.find(({ owner, dashboard }) => owner === scope.owner && dashboard === scope.dashboard);
async function ready() {
  for (let attempt = 0; attempt < 90; attempt++) {
    let ws;
    try {
      if (!(await fetch(`${base}/auth/providers`)).ok) throw Error("HA still booting");
      ws = await connect(await login());
      await ws.call({ type: "mha_theme_park/get" });
      return ws;
    } catch {
      ws?.close();
      await new Promise((done) => setTimeout(done, 1000));
    }
  }
  throw Error("The isolated integration did not become ready after restart");
}

let ws = await ready();
const old = find(await ws.call({ type: "mha_theme_park/get" }));
const value = old?.entries["palette.primary"]?.value === "#137970" ? "#26755f" : "#137970";
const setting = { "palette.primary": { apply: "dashboards", value }, "cards.opacity": { apply: "dashboards", value: 0 } };
const saved = find(await ws.call({
  type: "mha_theme_park/put", ...scope, revision: old?.revision ?? 0, entries: setting,
}));
ws.close();
execFileSync(engine, ["restart", name], { stdio: "inherit" });
ws = await ready();
try {
  const stored = find(await ws.call({ type: "mha_theme_park/get" }));
  assert.deepEqual(stored, saved, "The persisted revision and sparse overrides must survive a full Core restart");
  console.log(`Sparse preference and revision ${stored.revision} survived the isolated Core restart`);
  await ws.call({ type: "mha_theme_park/put", ...scope, revision: stored.revision, entries: old?.entries ?? {} });
} finally {
  ws.close();
}
