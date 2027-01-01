import { hex, seedColor } from "./oklch";
import type { Hass } from "./ha";
import type { PreferenceMap, Values } from "./registry";

export const calendarKey = "palette.calendars";
export const calendarRoles = ["primary","accent","info","success","warning","error"].map(role=>"palette."+role);

// Stepping by five twelfths separates consecutive filters. Alternating
// lightness separates neighboring hues when the whole set is displayed.
export function calendarPalette(values: Values, count = 12): string[] {
  const roles = calendarRoles.map(key=>values[key]).filter((v):v is string=>typeof v==="string");
  const base = roles.find(color=>seedColor(color));
  if (!base) return [...new Set(roles)];
  const {hue,chroma,lightness} = seedColor(base)!;
  const dark = lightness > .62;
  const intensity = Math.min(.155, .095 + chroma * .42);
  return Array.from({length:count},(_,index)=>{
    if (!index) return base;
    // Interleave successive sets between previous hues without shifting any
    // existing slots when the number of calendars changes.
    const batch = Math.floor(index / 12);
    const division = 2 ** Math.floor(Math.log2(batch || 1));
    const offset = batch ? (batch - division + .5) / division : 0;
    const angle = hue + ((index * 5) % 12 + offset) * Math.PI / 6;
    const level = dark ? (index % 2 ? .855 : .745) : (index % 2 ? .39 : .49);
    return hex(level, intensity, angle);
  });
}

// Keep the editor and native panel in sync even when HA reorders or filters rows.
export function calendarColors(hass: Hass | undefined, values: Values) {
  const overrides = values[calendarKey] as PreferenceMap | undefined;
  const ids = Object.keys(hass?.states ?? {})
    .filter(id=>/^calendar\.[a-z0-9_]+$/.test(id) && !hass?.entities?.[id]?.hidden)
    .sort();
  const palette = calendarPalette(values, ids.length);
  return ids.map((id,index)=>({
      id, label:String(hass?.states[id]?.attributes.friendly_name || id),
      inherited:palette.length ? palette[index % palette.length] : undefined,
      override:overrides?.[id],
    }));
}
