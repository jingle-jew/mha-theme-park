import type { Hass } from "../ha";
import { imageUrl } from "../registry";

export interface LogEvent {
  when: number;
  name?: string;
  message?: string;
  entity_id?: string;
  domain?: string;
  state?: string;
  context_user_id?: string;
  context_entity_id?: string;
  context_domain?: string;
  context_name?: string;
}

export interface LogUser { id: string; name?: string }
export interface Actor { kind: "person" | "automation" | "script" | "unknown"; name: string; picture?: string }

export function actorResolver(hass: Pick<Hass, "user" | "states">, users: LogUser[]): (event: LogEvent) => Actor {
  const names = new Map(users.map((user) => [user.id, user.name]));
  if (hass.user) names.set(hass.user.id, hass.user.name);
  const people = new Map(Object.values(hass.states).filter((state) =>
    state.entity_id.startsWith("person.") && typeof state.attributes.user_id === "string").map((state) =>
    [state.attributes.user_id as string, state.attributes]));
  return (event) => {
    if (event.context_user_id) {
      const profile = people.get(event.context_user_id);
      const display = names.get(event.context_user_id) || (typeof profile?.friendly_name === "string" && profile.friendly_name) ||
        "Utilisateur Home Assistant · profil inaccessible";
      const picture = profile?.entity_picture;
      return { kind: "person", name: display, picture: typeof picture === "string" && picture.startsWith("/") && imageUrl(picture) ? picture : undefined };
    }
    const kind = event.context_domain ?? event.context_entity_id?.split(".")[0];
    if (kind === "automation" || kind === "script") {
      return { kind, name: event.context_name || event.context_entity_id || (kind === "automation" ? "Automatisation" : "Script") };
    }
    return { kind: "unknown", name: "Attribution indisponible" };
  };
}
