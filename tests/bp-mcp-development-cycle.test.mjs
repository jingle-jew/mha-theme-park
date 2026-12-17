import assert from "node:assert/strict";
import test from "node:test";

function normalizeBranch(value) {
  return value.trim().toLowerCase();
}

test("normalizes the validation label", () => {
  assert.equal(normalizeBranch("  BP-MCP  "), "bp-mcp");
});
