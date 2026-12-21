import {expect,it} from "vitest";
import {agendaWindow} from "../src/adapters/calendar-agenda";

it("keeps seventeen weeks around the current day, across year boundaries",()=>{
  const today=new Date(2026,11,20);
  const range=agendaWindow(today,today);
  expect(range.start).toEqual(new Date(2026,9,25));
  expect(range.end).toEqual(new Date(2027,1,21));
});
it("stops expanding after about two years in either direction",()=>{
  const today=new Date(2026,11,20);
  const past=new Date(2024,11,20),future=new Date(2028,11,13);
  expect(agendaWindow(past,today).start).toEqual(past);
  expect(agendaWindow(future,today).end).toEqual(new Date(2028,11,20));
});
