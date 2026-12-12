# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: module-opt-in.spec.ts >> new and reset profiles start suspended, saving dormant values requires explicit activation
- Location: tests/e2e/module-opt-in.spec.ts:4:1

# Error details

```
Error: Unknown command.
```

# Test source

```ts
  1   | import assert from "node:assert/strict";
  2   | 
  3   | export const base = process.env.MHA_HA_URL ?? "http://127.0.0.1:18123";
  4   | assert.match(base, /^http:\/\/127\.0\.0\.1:[0-9]{4,5}$/, "Use a loopback-only lab");
  5   | const clientId = `${base}/`;
  6   | export const labCredentials = { username: "mha_lab_admin", password: "local-lab-only-3249" };
  7   | export const viewerCredentials = { username: "mha_lab_viewer", password: "local-lab-only-4329" };
  8   | 
  9   | async function json(path, init) {
  10  |   const response = await fetch(`${base}${path}`, init);
  11  |   if (!response.ok) throw Error(`${path} returned ${response.status}`);
  12  |   return response.json();
  13  | }
  14  | 
  15  | const post = (path, body, token) => json(path, {
  16  |   method: "POST",
  17  |   headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
  18  |   body: JSON.stringify(body),
  19  | });
  20  | 
  21  | async function exchange(code) {
  22  |   const tokens = await json("/auth/token", {
  23  |     method: "POST",
  24  |     body: new URLSearchParams({ grant_type: "authorization_code", client_id: clientId, code }),
  25  |   });
  26  |   return { ...tokens, hassUrl: base, clientId, expires: Date.now() + tokens.expires_in * 1000 };
  27  | }
  28  | 
  29  | export async function login(credentials = labCredentials) {
  30  |   const flow = await post("/auth/login_flow", { client_id: clientId, redirect_uri: clientId, handler: ["homeassistant", null] });
  31  |   const login = await post(`/auth/login_flow/${flow.flow_id}`, { ...credentials, client_id: clientId });
  32  |   assert.equal(login.type, "create_entry", "Lab login requires a valid local account");
  33  |   return exchange(login.result);
  34  | }
  35  | 
  36  | export async function connect(tokens) {
  37  |   const socket = new WebSocket(base.replace("http:", "ws:") + "/api/websocket");
  38  |   const pending = new Map();
  39  |   let id = 0;
  40  |   await new Promise((resolve, reject) => {
  41  |     socket.addEventListener("error", reject, { once: true });
  42  |     socket.addEventListener("message", ({ data }) => {
  43  |       const msg = JSON.parse(data);
  44  |       if (msg.type === "auth_required") socket.send(JSON.stringify({ type: "auth", access_token: tokens.access_token }));
  45  |       if (msg.type === "auth_ok") resolve();
  46  |       if (msg.type === "auth_invalid") reject(Error("Lab WebSocket authentication failed"));
  47  |       if (msg.type === "result" && pending.has(msg.id)) {
  48  |         const { resolve: done, reject: fail } = pending.get(msg.id);
  49  |         pending.delete(msg.id);
  50  |         if (msg.success) done(msg.result);
> 51  |         else fail(new Error(msg.error.message, { cause: msg.error.code }));
      |                   ^ Error: Unknown command.
  52  |       }
  53  |     });
  54  |   });
  55  |   return {
  56  |     call(message) {
  57  |       return new Promise((resolve, reject) => {
  58  |         id++;
  59  |         pending.set(id, { resolve, reject });
  60  |         socket.send(JSON.stringify({ ...message, id }));
  61  |       });
  62  |     },
  63  |     close: () => socket.close(),
  64  |   };
  65  | }
  66  | 
  67  | const dashboard = {
  68  |   title: "MHA Lab",
  69  |   views: [
  70  |     {
  71  |       title: "Overview lab", path: "main", icon: "mdi:flask",
  72  |       cards: [
  73  |         { type: "heading", heading: "Lab heading" },
  74  |         { type: "entities", title: "Lab controls", entities: ["input_boolean.lab_switch", "input_boolean.lab_wake", "sensor.lab_temperature", "sensor.lab_humidity"] },
  75  |         { type: "gauge", name: "Temperature", entity: "sensor.lab_temperature", min: -20, max: 50, needle: true, severity: { green: -20, yellow: 20, red: 33 } },
  76  |         { type: "history-graph", title: "Lab readings", entities: ["sensor.lab_temperature", "sensor.lab_humidity", "input_boolean.lab_switch"], hours_to_show: 1 },
  77  |         { type: "button", name: "Open lab subview", tap_action: { action: "navigate", navigation_path: "/lovelace/sub" } },
  78  |       ],
  79  |     },
  80  |     { title: "Sensors", path: "sensors", icon: "mdi:thermometer", show_icon_and_title: true, cards: [
  81  |       { type: "gauge", entity: "sensor.lab_humidity", name: "Humidity", min: 0, max: 100 },
  82  |     ] },
  83  |     { title: "Lab subview", path: "sub", subview: true, cards: [
  84  |       { type: "entities", title: "Subview controls", entities: ["input_boolean.lab_switch"] },
  85  |     ] },
  86  |   ],
  87  | };
  88  | 
  89  | export async function installIntegration(tokens) {
  90  |   const flow = await post("/api/config/config_entries/flow", { handler: "mha_theme_park" }, tokens.access_token);
  91  |   const result = await post(`/api/config/config_entries/flow/${flow.flow_id}`, {}, tokens.access_token);
  92  |   assert.equal(result.type, "create_entry");
  93  | }
  94  | 
  95  | export async function uninstallIntegration(tokens, entry) {
  96  |   await json(`/api/config/config_entries/entry/${entry}`, {
  97  |     method: "DELETE",
  98  |     headers: { Authorization: `Bearer ${tokens.access_token}` },
  99  |   });
  100 | }
  101 | 
  102 | export async function provision(install = false) {
  103 |   let steps;
  104 |   for (let attempt = 0; attempt < 100; attempt++) {
  105 |     const onboarding = await fetch(`${base}/api/onboarding`).catch(() => undefined);
  106 |     if (onboarding?.status === 404 && (await fetch(`${base}/auth/providers`)).ok) steps = [];
  107 |     else if (onboarding?.ok) steps = await onboarding.json();
  108 |     if (steps) break;
  109 |     await new Promise((done) => setTimeout(done, 1000));
  110 |   }
  111 |   assert(steps, "The isolated Home Assistant instance is unavailable");
  112 |   const user = steps.find(({ step }) => step === "user");
  113 |   const tokens = user?.done === false
  114 |     ? await exchange((await post("/api/onboarding/users", {
  115 |       ...labCredentials, name: "Lab administrator", client_id: clientId, language: "en",
  116 |     })).auth_code)
  117 |     : await login();
  118 |   const ws = await connect(tokens);
  119 |   try {
  120 |     for (const { step, done } of steps) {
  121 |       if (done || step === "user") continue;
  122 |       const body = step === "integration" ? { client_id: clientId, redirect_uri: clientId } : {};
  123 |       await post(`/api/onboarding/${step}`, body, tokens.access_token);
  124 |     }
  125 |     if (!(await ws.call({ type: "config/auth/list" })).some((person) => person.name === "Lab viewer")) {
  126 |       const person = await ws.call({ type: "config/auth/create", name: "Lab viewer", group_ids: ["system-users"], local_only: true });
  127 |       await ws.call({ type: "config/auth_provider/homeassistant/create", user_id: person.user.id, ...viewerCredentials });
  128 |     }
  129 |     await ws.call({ type: "lovelace/config/save", config: dashboard });
  130 |     // HA may expose the default dashboard under a dynamic route. Keep a
  131 |     // stable named storage dashboard for tests on both supported releases.
  132 |     const dashboards = await ws.call({ type: "lovelace/dashboards/list" });
  133 |     if (!dashboards.some(({ url_path }) => url_path === "lab-main")) {
  134 |       await ws.call({ type: "lovelace/dashboards/create", url_path: "lab-main",
  135 |         title: "MHA Lab", icon: "mdi:flask", require_admin: false, show_in_sidebar: true });
  136 |     }
  137 |     await ws.call({ type: "lovelace/config/save", url_path: "lab-main", config: dashboard });
  138 |     if (install && !(await ws.call({ type: "config_entries/get", domain: "mha_theme_park" })).length) {
  139 |       await installIntegration(tokens);
  140 |     }
  141 |   } finally {
  142 |     ws.close();
  143 |   }
  144 | }
  145 | 
  146 | if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/^.*\//, "/"))) {
  147 |   await provision(process.argv.includes("--install"));
  148 | }
  149 | 
```