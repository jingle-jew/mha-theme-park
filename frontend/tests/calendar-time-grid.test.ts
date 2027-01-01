import { describe, expect, it } from "vitest";
import { timedLayout } from "../src/adapters/calendar-time-grid";

const day="2026-12-20";
const entry=(from:string,to:string)=>({startStr:day+"T"+from,endStr:day+"T"+to,allDay:false});

describe("phone time grid",()=>{
  it("shares lanes across overlapping meetings and frees them for adjacent ones",()=>{
    const events=[entry("10:00","11:00"),entry("09:00","10:00"),entry("09:30","10:30"),entry("11:00","12:00")];
    expect(timedLayout(day,events).map(s=>[s.start,s.end,s.lane,s.width])).toEqual([
      [540,600,0,2],[570,630,1,2],[600,660,0,2],[660,720,0,1],
    ]);
  });
  it("clips cross-midnight entries and excludes all-day and midnight endings",()=>{
    const overnight={startStr:"2026-12-19T23:30:00-05:00",endStr:"2026-12-20T01:00:00-05:00",allDay:false};
    const events=[overnight,{...overnight,allDay:true},{...overnight,endStr:"2026-12-20T00:00:00-05:00"}];
    expect(timedLayout(day,events)).toEqual([{event:overnight,start:0,end:60,lane:0,width:1}]);
    expect(timedLayout("2026-12-19",[overnight])[0]).toMatchObject({start:1410,end:1440});
    expect(timedLayout("2026-12-21",events)).toEqual([]);
  });
});
