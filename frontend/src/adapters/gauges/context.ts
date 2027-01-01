import type { Hass } from "../../ha";
import { acrossShadow } from "../shadow";
import type { Measurement } from "./classification";
export function gaugeContext(host:HTMLElement,hass?:Hass):Measurement & {hasThresholds:boolean}{
 const owner=acrossShadow(host,"hui-gauge-card") as (HTMLElement & {hass?:Hass;_config?:{entity?:string;attribute?:string;severity?:unknown;segments?:unknown[]}})|null;
 const config=owner?._config;
 const entity=config?.entity;
 const state=entity?(owner?.hass??hass)?.states[entity]:undefined;
 return {entity,attribute:config?.attribute,attributes:state?.attributes,
 hasThresholds:!!config?.severity||!!config?.segments?.length};
}
