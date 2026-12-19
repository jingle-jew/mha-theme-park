import { definitions, setting } from "../registry";
import { gaugesAvailable } from "./availability";

export const modules = {
  cards: { label: "Cards", icon: "mdi:card-outline", description: "Surfaces, borders and tiles", groups: ["Cards", "Shapes"] },
  sidebar: { label: "Sidebar", icon: "mdi:dock-left", description: "Navigation and sidebar", groups: ["Sidebar", "Icons"] },
  header: { label: "Header", icon: "mdi:page-layout-header", description: "Header and actions", groups: ["Header"] },
  tabs: { label: "Tabs", icon: "mdi:tab", description: "Dashboard navigation", groups: ["Tabs and title"] },
  palette: { label: "Palette", icon: "mdi:palette-outline", description: "Colors and light/dark modes", groups: ["Palette"] },
  shapes: { label: "Shapes", icon: "mdi:shape-outline", description: "Card, button, field and dialog radii", groups: ["Shapes", "Controls", "Dialogs"] },
  background: { label: "Background", icon: "mdi:image-outline", description: "Colors, images and gradients", groups: ["Background"] },
  charts: { label: "Charts", icon: "mdi:chart-line", description: "Native chart visualizations", groups: ["Charts"] },
  gauges: { label: "Gauges", icon: "mdi:gauge", description: "Native value indicators", groups: ["Gauges"] },
  global: { label: "Global", icon: "mdi:layers-outline", description: "Frame and native pages", groups: ["Floating frame", "Native pages", "Icons"] },
  screensaver: { label: "Screensaver", icon: "mdi:monitor-shimmer", description: "Clock, background and inactivity delay on this device", groups: ["Screensaver"] },
  animations: { label: "Animations", icon: "mdi:motion-outline", description: "Item animations and transitions", groups: ["Item animations"] },
  advanced: { label: "Advanced", icon: "mdi:code-braces", description: "Theme CSS variables", groups: ["Advanced"] },
} as const;

export type ModuleId = keyof typeof modules;
export const moduleIds = Object.keys(modules) as ModuleId[];
export const moduleAvailable = (id: ModuleId): boolean => id !== "gauges" || gaugesAvailable;
export const availableModuleIds = moduleIds.filter(moduleAvailable);

export function moduleOf(key: string): ModuleId | undefined {
  const base = key.split("@")[0]!;
  if (!setting(key)) return;
  if (base === "native.floatingHeader") return "header";
  const prefix = base.split(".")[0];
  switch (prefix) {
    case "module": {
      const id = base.split(".")[1];
      return id && Object.hasOwn(modules, id) ? id as ModuleId : undefined;
    }
    case "cards": case "tiles": return "cards";
    case "shape": return base === "shape.tiles" ? "cards" : "shapes";
    case "sidebar": return "sidebar";
    case "names": case "icons": return base.endsWith(".sidebar") ? "sidebar" : "global";
    case "header": return "header";
    case "tabs": case "title": return "tabs";
    case "palette": return "palette";
    case "buttons": case "fields": case "dialog": return "shapes";
    case "background": return "background";
    case "frame": case "native": return "global";
    case "screensaver": return "screensaver";
    case "charts": case "gauges": case "animations": case "advanced": return prefix;
  }
}

export const owns = (module: ModuleId, key: string): boolean => moduleOf(key) === module;
export const moduleKeys = (module: ModuleId): string[] => Object.keys(definitions).filter(key => owns(module, key));
export const suspensionKey = (module: ModuleId): string => `module.${module}.suspended`;
export const visualKeys = (module: ModuleId): string[] => moduleKeys(module).filter(key => key !== suspensionKey(module));
