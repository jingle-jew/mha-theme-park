import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReactiveControllerHost } from "lit";
import { NativeCompatibility, supportsNative } from "../src/panel/native/compatibility";
import { booleanValue, detailValue, fieldValue, textFieldValue, numberValue, rgbValue, sameValue, stringValue, valueHandler } from "../src/panel/native/events";

function session(timeout=100) {
  const entries = new Map<string, CustomElementConstructor>();
  const registry = {get: (name:string)=>entries.get(name)};
  const requestUpdate=vi.fn();
  const host={addController:vi.fn(),requestUpdate} as unknown as ReactiveControllerHost;
  const ui=new NativeCompatibility(host,registry,timeout);
  const define=(name:string,keys:string[]=[])=>{
    const ctor=class {};
    for(const key of keys) Object.defineProperty(ctor.prototype,key,{value:undefined});
    entries.set(name,ctor as unknown as CustomElementConstructor);
  };
  ui.hostConnected();
  return {ui,registry,define,requestUpdate};
}
afterEach(()=>vi.useRealTimers());

describe("native availability",()=>{
  it("checks the component contract, not only registration",()=>{
    const {registry,define}=session();
    define("ha-input",["value"]);
    expect(supportsNative(registry,"ha-input")).toBe(false);
    define("ha-input",["value","type"]);
    expect(supportsNative(registry,"ha-input")).toBe(true);
  });
  it("keeps a fallback stable until reconnect",()=>{
    const {ui,define}=session();
    expect(ui.available("ha-input")).toBe(false);
    define("ha-input",["value","type"]);
    expect(ui.available("ha-input")).toBe(false);
    ui.hostDisconnected();ui.hostConnected();
    expect(ui.available("ha-input")).toBe(true);
  });
  it("adopts a late compatible app bar only while connected",async()=>{
    for(const connected of [true,false]){
      const {ui,registry,define,requestUpdate}=session();
      const name="ha-top-app-bar-fixed";
      Object.assign(registry,{whenDefined:()=>Promise.resolve()});
      expect(ui.available(name)).toBe(false);
      if(!connected) ui.hostDisconnected();
      define(name,["narrow"]);
      await Promise.resolve();
      expect(requestUpdate).toHaveBeenCalledTimes(connected?1:0);
      if(connected) expect(ui.available(name)).toBe(true);
    }
  });
  it("observes HA lazy registration",()=>{
    vi.useFakeTimers();
    const {ui,define,requestUpdate}=session();
    define("ha-selector",["selector","value","hass"]);
    expect(ui.selector("text")).toBe("loading");
    define("ha-selector-text");
    vi.advanceTimersByTime(50);
    expect(ui.selector("text")).toBe("native");
    expect(requestUpdate).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });
  it("times out, remains stable, and cancels on disconnect",()=>{
    vi.useFakeTimers();
    const {ui,define,requestUpdate}=session();
    define("ha-selector",["selector","value","hass"]);
    ui.selector("color_rgb");vi.advanceTimersByTime(100);
    expect(ui.selector("color_rgb")).toBe("fallback");
    define("ha-selector-color_rgb");
    expect(ui.selector("color_rgb")).toBe("fallback");
    ui.selector("time");ui.hostDisconnected();vi.advanceTimersByTime(500);
    expect(requestUpdate).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });
});
describe("native value contracts",()=>{
  const event=(value:unknown)=>({detail:{value},isTrusted:false}) as unknown as Event;
  it("accepts synthetic changed values, including false and zero",()=>{
    const bool=vi.fn(), num=vi.fn();
    valueHandler(true,booleanValue,detailValue,bool)(event(false));
    valueHandler(1,numberValue,detailValue,num)(event(0));
    expect(bool).toHaveBeenCalledWith(false);expect(num).toHaveBeenCalledWith(0);
  });
  it("ignores unchanged, duplicates, invalid values and disabled controls",()=>{
    const changed=vi.fn();
    const handler=valueHandler("a",stringValue,detailValue,changed);
    for(const value of ["a","b","b",undefined,12,""]) handler(event(value));
    expect(changed.mock.calls).toEqual([["b"],[""]]);
    valueHandler("a",stringValue,detailValue,changed,true)(event("c"));
    expect(changed).toHaveBeenCalledTimes(2);
  });
  it("compares RGB values structurally and rejects malformed tuples",()=>{
    const changed=vi.fn();
    const handler=valueHandler([1,2,3] as [number,number,number],rgbValue,detailValue,changed);
    for(const value of [[1,2,3],[4,5,6],[4,5,6],[256,0,0],[1,2],[1.1,2,3]])handler(event(value));
    expect(changed.mock.calls).toEqual([[[4,5,6]]]);
    expect(sameValue([0,1],[0,1])).toBe(true);
  });
  it("reads the controlled field rather than an inner shadow target",()=>{
    expect(fieldValue({currentTarget:{value:"a"},target:{value:"b"}} as unknown as Event)).toBe("a");
    expect(detailValue({detail:{wrong:"a"}} as unknown as Event)).toBeUndefined();
  });
  it("reads text edits before the native wrapper synchronizes and deduplicates commits",()=>{
    const host={value:"old"};
    const inner={localName:"input",value:"new"};
    const event={currentTarget:host,composedPath:()=>[inner,host]} as unknown as Event;
    const changed=vi.fn();
    const handler=valueHandler("old",stringValue,textFieldValue,changed);
    handler(event);handler(event);
    expect(changed.mock.calls).toEqual([["new"]]);
    inner.value="";handler(event);
    expect(changed.mock.calls).toEqual([["new"],[""]]);
  });
});
