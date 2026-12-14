import { definitions, setting } from "../registry";
import { gaugesAvailable } from "./availability";

export const modules = {
  cards: { label: "Cartes", icon: "mdi:card-outline", description: "Surfaces, contours et tuiles", groups: ["Cartes", "Formes"] },
  sidebar: { label: "Sidebar", icon: "mdi:dock-left", description: "Navigation et barre latérale", groups: ["Barre latérale", "Icônes"] },
  header: { label: "En-tête", icon: "mdi:page-layout-header", description: "Bandeau et actions", groups: ["En-tête"] },
  tabs: { label: "Onglets", icon: "mdi:tab", description: "Navigation des dashboards", groups: ["Onglets et titre"] },
  palette: { label: "Palette", icon: "mdi:palette-outline", description: "Couleurs et modes clair/sombre", groups: ["Palette"] },
  shapes: { label: "Mise en forme", icon: "mdi:shape-outline", description: "Rayon des cartes, boutons, champs et dialogues", groups: ["Formes", "Contrôles", "Dialogues"] },
  background: { label: "Arrière-plan", icon: "mdi:image-outline", description: "Couleurs, images et dégradés", groups: ["Arrière-plan"] },
  charts: { label: "Graphiques", icon: "mdi:chart-line", description: "Représentations des séries natives", groups: ["Graphiques"] },
  gauges: { label: "Jauges", icon: "mdi:gauge", description: "Indicateurs de valeur natifs", groups: ["Jauges"] },
  global: { label: "Global", icon: "mdi:layers-outline", description: "Cadre et pages natives", groups: ["Cadre flottant", "Pages natives", "Icônes"] },
  screensaver: { label: "Écran de veille", icon: "mdi:monitor-shimmer", description: "Horloge, fond et délai d’inactivité sur cet appareil", groups: ["Écran de veille"] },
  animations: { label: "Animations", icon: "mdi:motion-outline", description: "Animations des éléments et transitions", groups: ["Animations des éléments"] },
  advanced: { label: "Avancé", icon: "mdi:code-braces", description: "Variables CSS du thème", groups: ["Avancé"] },
} as const;

export type ModuleId = keyof typeof modules;
export const moduleIds = Object.keys(modules) as ModuleId[];
export const moduleAvailable = (id: ModuleId): boolean => id !== "gauges" || gaugesAvailable;
export const availableModuleIds = moduleIds.filter(moduleAvailable);

export function moduleOf(key: string): ModuleId | undefined {
  const base = key.split("@")[0]!;
  if (!setting(key)) return;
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
