import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { webkit } from "playwright";

// Playwright #42803: libsoup 3.6.5 can crash the Linux network process
// when navigation cancels requests while other pages hold WebSockets.
assert.equal(process.platform, "linux", "This check targets the Linux CI bundle");
const root = dirname(webkit.executablePath());
for (const browser of ["minibrowser-wpe", "minibrowser-gtk"]) {
  const binary = await readFile(join(root, browser, "sys/lib/libsoup-3.0.so.0"));
  const match = binary.toString("latin1").match(/libsoup\/(\d+)\.(\d+)\.(\d+)/);
  assert.ok(match, `Cannot determine ${browser} libsoup version`);
  const [, major, minor, patch] = match.map(Number);
  assert.ok(major > 3 || (major === 3 && (minor > 6 || (minor === 6 && patch >= 6))),
    `${browser} must include libsoup >= 3.6.6; found ${match[0]}`);
  console.log(`${browser}: ${match[0]} (network crash fix present)`);
}
