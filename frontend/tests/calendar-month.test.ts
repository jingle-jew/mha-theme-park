import { describe, expect, it } from "vitest";
import { coversDay } from "../src/adapters/calendar-month";

describe("phone month event dates",()=>{
  it("treats the end of an all-day range as exclusive across years",()=>{
    const event={startStr:"2026-12-30",endStr:"2027-01-02"};
    expect(coversDay(event,"2026-12-29")).toBe(false);
    expect(coversDay(event,"2026-12-30")).toBe(true);
    expect(coversDay(event,"2027-01-01")).toBe(true);
    expect(coversDay(event,"2027-01-02")).toBe(false);
  });
  it("uses calendar wall time across midnight",()=>{
    const startStr="2026-12-20T23:30:00-05:00";
    expect(coversDay({startStr,endStr:"2026-12-21T00:00:00-05:00"},"2026-12-21")).toBe(false);
    expect(coversDay({startStr,endStr:"2026-12-21T00:15:00-05:00"},"2026-12-21")).toBe(true);
    expect(coversDay({startStr,endStr:""},"2026-12-21")).toBe(false);
  });
});
