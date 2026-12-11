import assert from "node:assert/strict";

export const base = process.env.MHA_HA_URL ?? "http://127.0.0.1:18123";
assert.match(base, /^http:\/\/127\.0\.0\.1:[0-9]{4,5}$/, "Use a loopback-only lab");
const clientId = `${base}/`;
export const labCredentials = { username: "mha_lab_admin", password: "local-lab-only-3249" };
export const viewerCredentials = { username: "mha_lab_viewer", password: "local-lab-only-4329" };

async function json(path, init) {
  const response = await fetch(`${base}${path}`, init);
  if (!response.ok) throw Error(`${path} returned ${response.status}`);
  return response.json();
}

const post = (path, body, token) => json(path, {
  method: "POST",
  headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
  body: JSON.stringify(body),
});

async function exchange(code) {
  const tokens = await json("/auth/token", {
    method: "POST",
    body: new URLSearchParams({ grant_type: "authorization_code", client_id: clientId, code }),
  });
  return { ...tokens, hassUrl: base, clientId, expires: Date.now() + tokens.expires_in * 1000 };
}

export async function login(credentials = labCredentials) {
  const flow = await post("/auth/login_flow", { client_id: clientId, redirect_uri: clientId, handler: ["homeassistant", null] });
  const login = await post(`/auth/login_flow/${flow.flow_id}`, { ...credentials, client_id: clientId });
  assert.equal(login.type, "create_entry", "Lab login requires a valid local account");
  return exchange(login.result);
}

export async function connect(tokens) {
  const socket = new WebSocket(base.replace("http:", "ws:") + "/api/websocket");
  const pending = new Map();
  let id = 0;
  await new Promise((resolve, reject) => {
    socket.addEventListener("error", reject, { once: true });
    socket.addEventListener("message", ({ data }) => {
      const msg = JSON.parse(data);
      if (msg.type === "auth_required") socket.send(JSON.stringify({ type: "auth", access_token: tokens.access_token }));
      if (msg.type === "auth_ok") resolve();
      if (msg.type === "auth_invalid") reject(Error("Lab WebSocket authentication failed"));
      if (msg.type === "result" && pending.has(msg.id)) {
        const { resolve: done, reject: fail } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.success) done(msg.result);
        else fail(new Error(msg.error.message, { cause: msg.error.code }));
      }
    });
  });
  return {
    call(message) {
      return new Promise((resolve, reject) => {
        id++;
        pending.set(id, { resolve, reject });
        socket.send(JSON.stringify({ ...message, id }));
      });
    },
    close: () => socket.close(),
  };
}

const dashboard = {
  title: "MHA Lab",
  views: [
    {
      title: "Overview lab", path: "main", icon: "mdi:flask",
      cards: [
        { type: "heading", heading: "Lab heading" },
        { type: "entities", title: "Lab controls", entities: ["input_boolean.lab_switch", "input_boolean.lab_wake", "sensor.lab_temperature", "sensor.lab_humidity"] },
        { type: "gauge", name: "Temperature", entity: "sensor.lab_temperature", min: -20, max: 50, needle: true, severity: { green: -20, yellow: 20, red: 33 } },
        { type: "history-graph", title: "Lab readings", entities: ["sensor.lab_temperature", "sensor.lab_humidity", "input_boolean.lab_switch"], hours_to_show: 1 },
        { type: "button", name: "Open lab subview", tap_action: { action: "navigate", navigation_path: "/lovelace/sub" } },
      ],
    },
    { title: "Sensors", path: "sensors", icon: "mdi:thermometer", show_icon_and_title: true, cards: [
      { type: "gauge", entity: "sensor.lab_humidity", name: "Humidity", min: 0, max: 100 },
    ] },
    { title: "Lab subview", path: "sub", subview: true, cards: [
      { type: "entities", title: "Subview controls", entities: ["input_boolean.lab_switch"] },
    ] },
  ],
};

export async function installIntegration(tokens) {
  const flow = await post("/api/config/config_entries/flow", { handler: "mha_theme_park" }, tokens.access_token);
  const result = await post(`/api/config/config_entries/flow/${flow.flow_id}`, {}, tokens.access_token);
  assert.equal(result.type, "create_entry");
}

export async function uninstallIntegration(tokens, entry) {
  await json(`/api/config/config_entries/entry/${entry}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  });
}

export async function provision(install = false) {
  let steps;
  for (let attempt = 0; attempt < 100; attempt++) {
    const onboarding = await fetch(`${base}/api/onboarding`).catch(() => undefined);
    if (onboarding?.status === 404 && (await fetch(`${base}/auth/providers`)).ok) steps = [];
    else if (onboarding?.ok) steps = await onboarding.json();
    if (steps) break;
    await new Promise((done) => setTimeout(done, 1000));
  }
  assert(steps, "The isolated Home Assistant instance is unavailable");
  const user = steps.find(({ step }) => step === "user");
  const tokens = user?.done === false
    ? await exchange((await post("/api/onboarding/users", {
      ...labCredentials, name: "Lab administrator", client_id: clientId, language: "en",
    })).auth_code)
    : await login();
  const ws = await connect(tokens);
  try {
    for (const { step, done } of steps) {
      if (done || step === "user") continue;
      const body = step === "integration" ? { client_id: clientId, redirect_uri: clientId } : {};
      await post(`/api/onboarding/${step}`, body, tokens.access_token);
    }
    if (!(await ws.call({ type: "config/auth/list" })).some((person) => person.name === "Lab viewer")) {
      const person = await ws.call({ type: "config/auth/create", name: "Lab viewer", group_ids: ["system-users"], local_only: true });
      await ws.call({ type: "config/auth_provider/homeassistant/create", user_id: person.user.id, ...viewerCredentials });
    }
    await ws.call({ type: "lovelace/config/save", config: dashboard });
    // HA may expose the default dashboard under a dynamic route. Keep a
    // stable named storage dashboard for tests on both supported releases.
    const dashboards = await ws.call({ type: "lovelace/dashboards/list" });
    if (!dashboards.some(({ url_path }) => url_path === "lab-main")) {
      await ws.call({ type: "lovelace/dashboards/create", url_path: "lab-main",
        title: "MHA Lab", icon: "mdi:flask", require_admin: false, show_in_sidebar: true });
    }
    await ws.call({ type: "lovelace/config/save", url_path: "lab-main", config: dashboard });
    // The E2E suite asserts French editor labels and uses English names in
    // the fixture dashboards. Make this locale independent of the host.
    await ws.call({type:"frontend/set_user_data",key:"language",value:{language:"fr"}});
    if (install && !(await ws.call({ type: "config_entries/get", domain: "mha_theme_park" })).length) {
      await installIntegration(tokens);
    }
  } finally {
    ws.close();
  }
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/^.*\//, "/"))) {
  await provision(process.argv.includes("--install"));
}
