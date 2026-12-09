import {describe,it,expect} from "vitest";
import {frameRadius,frameRules} from "../src/adapters/frame";
import {sidebarFloatingGap,sidebarRadius} from "../src/adapters/sidebar";
describe("floating frame geometry",()=>{
  it("uses the floating sidebar radius plus the shared inner inset",()=>{
    expect(frameRadius({"sidebar.floating":true,"sidebar.radius":"30px"})).toBe("calc(30px + 8px)");
    expect(frameRadius({"sidebar.floating":true})).toBe(`calc(${sidebarRadius} + ${sidebarFloatingGap})`);
    expect(frameRadius({"sidebar.floating":true,"sidebar.radius":"0px"})).toBe("calc(0px + 8px)");
  });
  it("prioritizes explicit frame radius and uses card shape without floating sidebar",()=>{
    expect(frameRadius({"sidebar.floating":true,"sidebar.radius":"30px","frame.radius":"18px"})).toBe("18px");
    expect(frameRadius({"shape.cards":"32px"})).toBe("32px");
    expect(frameRadius({})).toBe("24px");
  });
  it("only applies outer frame corners to the attached sidebar, on the correct physical side",()=>{
    expect(frameRules("ha-drawer",{"sidebar.position":"right"})).toContain("border-top-right-radius:var(--mha-frame-radius)");
    expect(frameRules("ha-drawer",{"sidebar.position":"left"})).toContain("border-top-left-radius:var(--mha-frame-radius)");
    expect(frameRules("ha-drawer",{"sidebar.floating":true})).not.toContain("border-start-start-radius");
  });
  it("reserves the actual native media player row inside the frame",()=>{
    const rules=frameRules("ha-panel-media-browser",{});
    expect(rules).toContain("grid-template-rows:minmax(0,1fr) auto");
    expect(rules).toContain("position:relative!important");
    expect(rules).toContain("width:100%!important");
    expect(rules).toContain("--mha-frame-app-height:100%");
    expect(frameRules("ha-top-app-bar-fixed",{})).toContain("var(--mha-frame-app-height, calc(100dvh - var(--mha-frame-y)))");
  });
});
