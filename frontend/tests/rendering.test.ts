import { expect, it } from "vitest";
import { wallMode } from "../src/wall/daylight";

it("evaluates overnight day ranges and uses HA if the sun is unavailable", () => {
  const settings = { "wall.mode": "schedule", "wall.day": "20:00", "wall.night": "05:30" };
  expect(wallMode(settings, "dark", false, undefined, new Date(2026, 11, 4, 2))).toBe("light");
  expect(wallMode(settings, "light", false, undefined, new Date(2026, 11, 4, 10))).toBe("dark");
  expect(wallMode({ "wall.mode": "sun" }, "dark", false, undefined)).toBe("dark");
  expect(wallMode({ "wall.mode": "sun" }, "dark", false, { entity_id: "sun.sun", state: "above_horizon", attributes: {} })).toBe("light");
});
