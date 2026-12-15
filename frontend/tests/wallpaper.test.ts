import {expect,it} from "vitest";
import {dragPosition,framing} from "../src/wallpaper";

it("defaults to centered cover without overriding an explicit edge",()=>{
  expect(framing({})).toMatchObject({fit:"cover",zoom:1,position:"50% 50%"});
  expect(framing({"background.positionX":0,"background.fit":"contain","background.zoom":150}))
    .toMatchObject({fit:"contain",zoom:1.5,position:"0% 50%"});
});

it("moves in the direction of the pointer for crops and gutters, clamped to the edges",()=>{
  expect(dragPosition(50,20,-100)).toBe(30);
  expect(dragPosition(50,20,100)).toBe(70);
  expect(dragPosition(50,20,0)).toBe(50);
  expect(dragPosition(50,80,-100)).toBe(0);
  expect(dragPosition(50,80,100)).toBe(100);
});
