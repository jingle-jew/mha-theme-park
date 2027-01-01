import { families,styleFor } from "../adapters/gauges/classification";
import type { Values } from "../registry";
import { backgroundMode, clockColorSource, gradientSource, faceOf } from "../screensaver/clockfaces/model";
import { barMode } from "../adapters/bar-aggregation";

export type VisibilityContext = {
  values: Values;
  mobile?: boolean;
  native?: Readonly<Record<string,string>>;
};
const zero=(value:unknown)=>value===0||typeof value==="string"&&/^0(?:\.0+)?(?:px)?$/.test(value);

/** Pure presentation rules. Never normalize or delete stored preferences here.
 * Uncertain native states must not hide controls that can still take effect. */
export function settingVisible(key:string,{values:v,native:n={},mobile}:VisibilityContext):boolean {
  if(mobile && (key==="header.actions" || key.startsWith("header.clock")))return false;
  const clock=v["screensaver.clock"]!==false;
  const saverKind=backgroundMode(v);
  const bgKind=v["background.kind"]??({"Solid color":"solid","Gradient":"gradient","Image":"image"} as Record<string,string>)[n["background.kind"]??""];
  const floating=v["sidebar.floating"]===true;
  const compactNotifications=v["sidebar.notificationsTransparent"]===true;
  const notifications=!compactNotifications&&v["sidebar.notificationsFloating"]===true;
  const bars=barMode(v);
  if(key.startsWith("screensaver.clock")&&key!=="screensaver.clock"&&!clock)return false;
  switch(key){
    case "native.settingsCards":return mobile !== false;
    case "screensaver.clockWeatherEntity":return v["screensaver.clockWeather"]===true;
    case "screensaver.clockFormat":return !["dial","dot"].includes(faceOf(v));
    case "screensaver.kind":case "screensaver.clockArt":return false;
    case "screensaver.clockPalette":case "screensaver.clockColor":case "screensaver.clockAccent":return clockColorSource(v)==="custom";
    case "screensaver.gradientSource":return saverKind==="gradient";
    case "screensaver.color":return saverKind==="solid"||saverKind==="gradient"&&gradientSource(v)==="custom";
    case "screensaver.end":return saverKind==="gradient"&&gradientSource(v)==="custom";
    case "screensaver.image":return saverKind==="image";
    case "screensaver.backgroundTransparency":case "screensaver.blur":case "screensaver.dim":return true;
    case "background.color":return v["background.kind"]==="solid"||v["background.kind"]==="gradient";
    case "background.end":case "background.angle":return v["background.kind"]==="gradient";
    case "background.fit":case "background.zoom":case "background.positionX":case "background.positionY":
    case "background.image":return v["background.kind"]==="image";
    // Dashboard filters can also style a native wallpaper, independent of
    // whether MHA owns the background itself.
    case "background.blur":return bgKind!=="solid";
    case "frame.margin":case "frame.radius":case "frame.border":return v["frame.enabled"]===true;
    case "sidebar.notificationsFloating":return !compactNotifications;
    case "sidebar.radius":case "sidebar.floatingBorderWidth":case "sidebar.floatingShadow":return floating||notifications;
    case "sidebar.floatingBorder":return (floating||notifications)&&!zero(v["sidebar.floatingBorderWidth"]);
    case "sidebar.shadow":return !floating;
    case "sidebar.border":return v["sidebar.dividers"]!==false;
    case "header.color":return v["header.sameAsPage"]!==true&&!(v["header.sameAsPage"]===undefined&&n["header.sameAsPage"]==="Yes"&&v["header.color"]===undefined);
    case "header.border":return v["header.divider"]!==false;
    case "header.clockBlink":return v["header.clockStyle"]!=="analog";
    case "tabs.content":return v["tabs.style"]!=="hidden";
    case "charts.barSpacing":return bars;
    case "charts.points":case "charts.smooth":case "charts.lineWidth":case "charts.fill":return !bars;
    case "charts.barMethod":
      // An unset interval can be activated by setting a method. Keep that
      // entry point available, including for native curves.
      return v["charts.barInterval"]!=="none";
    case "gauges.ticks":return families.some(f=>["graduated","linear","thermometer"].includes(styleFor(f,v)));
    // Thickness, bounds, threshold colors and fallback color also affect
    // the native gauge and remain available independently.
    case "cards.border":return !zero(v["cards.borderWidth"]??n["cards.borderWidth"]);
    case "animations.duration":return v["animations.sidebarItems"]!==false||v["animations.settingsItems"]!==false||v["animations.newActivity"]!==false;
    default:return true;
  }
}
