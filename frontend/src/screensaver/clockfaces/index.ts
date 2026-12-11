import { html, svg, nothing } from "lit";
import { styleMap } from "lit/directives/style-map.js";
import { ref } from "lit/directives/ref.js";
import type { Hass } from "../../ha";
import { definitions, validValue, type Values } from "../../registry";
import { artistic, backgroundMode, clockColorSource, gradientSource, faceOf, saverDim, type Clockface } from "./model";
import { automaticGradient, mhaColors, translucentColor } from "../theme";
import { makeBackground } from "../../registry";
export { artistic, faceOf, clockfaces } from "./model";
export type { Clockface } from "./model";
type Palette = readonly [string,string,string];
const colors: Record<Clockface,Palette> = {
  classic:["#111214","#f6f6f8","#a6a7ac"],air:["#16232b","#eaf5ff","#97b0c1"],
  outline:["#101111","#eeeeee","#aaaaaa"],editorial:["#e5dfd3","#302c26","#746c5f"],
  stack:["#211b2b","#ffbe97","#c3a0fa"],monolith:["#18251f","#d6f7a4","#a7c383"],
  split:["#252a37","#ded8cf","#8996af"],aurora:["#141423","#f1faff","#a6bdf9"],
  dial:["#111216","#f4f4f4","#dc8753"],dot:["#d5dfce","#344f3c","#91ae8b"],
  flip:["#191517","#f1dbbc","#b4a69e"],orbit:["#111820","#a2a7f8","#65ddc6"],
  eclipse:["#1b171b","#fbe7cc","#d77f65"],horizon:["#e9b27d","#fff2df","#754753"],
  "liquid-glass":["#263b59","#f5edf6","#dcb2df"],
};
const palettes: Record<string,Palette> = {
  graphite:["#111214","#f6f6f8","#a6a7ac"], pastel:["#211b2b","#ffbe97","#c3a0fa"],
  forest:["#18251f","#d6f7a4","#91ae8b"], ocean:["#182739","#bbdefa","#7a9dfa"],
  cream:["#ede4d4","#44382c","#887a67"], sunset:["#2b1c22","#ffc3a4","#df8397"],
};
export const clockDefaults: Values = {
  "screensaver.clockStyle":"classic","screensaver.clockPalette":"auto","screensaver.clockSize":80,
  "screensaver.clockAnimated":true,
  "screensaver.clockOpacity":100,"screensaver.clockPosition":"center","screensaver.clockFormat":"auto",
  "screensaver.clockDate":true,"screensaver.clockWeather":false,"screensaver.clockOled":false,
};
export function clockPalette(values:Values):Palette {
  const face=faceOf(values);
  const selected=values["screensaver.clockPalette"];
  const source=clockColorSource(values);
  const mha=mhaColors(values);
  if(source==="mha")return [mha.surface,mha.primary,mha.accent];
  const palette=source==="custom"&&typeof selected==="string"&&Object.hasOwn(palettes,selected)?palettes[selected]!:colors[face];
  const custom=(key:string,fallback:string)=>{
    const value=values[key];
    return source==="custom"&&typeof value==="string"&&validValue(definitions[key]!,value)?value:fallback;
  };
  const darkInk=!artistic(values)&&["editorial","dot","horizon"].includes(face)&&(source==="original"||!selected||selected==="auto");
  return [palette[0],custom("screensaver.clockColor",darkInk?"#f6f6f8":palette[1]),custom("screensaver.clockAccent",darkInk?"#b9c7d3":palette[2])];
}
export function clockBackground(values:Values):string {
  const [base,ink,accent]=clockPalette(values);
  const useMha=clockColorSource(values)==="mha";
  const {secondary,primary}=mhaColors(values);
  switch(faceOf(values)){
    case "air":return "linear-gradient(155deg,"+base+","+(useMha?secondary:"#101619")+")";
    case "split":return "linear-gradient(90deg,"+ink+" 50%,"+base+" 50%)";
    case "aurora":return "radial-gradient(ellipse at 20% 15%,"+(useMha?primary:"#376489")+",transparent 62%),radial-gradient(ellipse at 85% 65%,color-mix(in srgb,"+accent+" 44%,transparent),transparent 65%),"+base;
    case "dial":return "radial-gradient(circle,"+(useMha?secondary:"#292b30")+","+base+")";
    case "liquid-glass":return "radial-gradient(ellipse at 85% 10%,"+accent+",transparent 57%),radial-gradient(ellipse at 5% 90%,"+(useMha?primary:"#96bfd4")+",transparent 60%),"+base;
    case "stack":return "radial-gradient(circle at 90% 0%,color-mix(in srgb,"+accent+" 12%,transparent),transparent 52%),"+base;
    case "horizon":return "radial-gradient(ellipse at 28% 150%,"+(useMha?secondary:"#483344")+" 0 49%,transparent 49.5%),radial-gradient(ellipse at 83% 155%,"+accent+" 0 60%,transparent 60.5%),radial-gradient(ellipse at 15% 145%,"+(useMha?primary:"#b97063")+" 0 57%,transparent 57.5%),radial-gradient(circle at 83% 19%,"+(useMha?ink:"#f8d397")+" 0 19%,transparent 19.5%),"+base;
    default:return base;
  }
}
/** A single composition shared by gallery, full preview and idle screen. */
export function saverBackground(values:Values) {
  const mode=backgroundMode(values);
  const automatic=mode==="gradient"&&gradientSource(values)==="mha";
  const background=mode==="original"?clockBackground(values):automatic?automaticGradient(values):
    makeBackground(mode,values["screensaver.color"],values["screensaver.end"],values["screensaver.image"])??"transparent";
  const raw=values["screensaver.blur"];
  const blur=typeof raw==="string"&&/^\d+(?:\.\d+)?px$/.test(raw)?Math.min(32,Math.max(0,parseFloat(raw))):0;
  const rawTransparency=values["screensaver.backgroundTransparency"];
  const transparency=typeof rawTransparency==="number"&&Number.isFinite(rawTransparency)?Math.min(100,Math.max(0,rawTransparency)):0;
  const opacity=1-transparency/100;
  const backdrop=transparency>0||background==="transparent"||
    (mode==="solid"?translucentColor(values["screensaver.color"]):
    mode==="gradient"?(automatic?Object.values(mhaColors(values)).some(translucentColor):translucentColor(values["screensaver.color"])||translucentColor(values["screensaver.end"])):
    mode==="original"&&clockPalette(values).some(translucentColor));
  return {mode,background,opacity,blur,backdropBlur:backdrop?blur:0,dim:saverDim(values),translucent:backdrop};
}
export function clockTime(now:Date,values:Values,locale?:string) {
  const format=values["screensaver.clockFormat"];
  const formatter=new Intl.DateTimeFormat(locale,{hour:"2-digit",minute:"2-digit",...(format==="12"?{hour12:true}:format==="24"?{hourCycle:"h23"}:{})});
  const parts=formatter.formatToParts(now);
  const part=(key:string)=>parts.find(p=>p.type===key)?.value??"";
  return {hour:part("hour"),minute:part("minute"),period:part("dayPeriod"),label:formatter.format(now),
    date:new Intl.DateTimeFormat(locale,{weekday:"long",day:"numeric",month:"long"}).format(now)};
}
export type ClockWeather={condition:string;temperature:string};
export function clockWeather(values:Values,hass?:Pick<Hass,"language"|"states">):ClockWeather|undefined {
  if(values["screensaver.clockWeather"]!==true)return;
  const id=values["screensaver.clockWeatherEntity"];
  if(typeof id!=="string"||!/^weather\.[a-z0-9_]+$/.test(id))return;
  const state=hass?.states[id];
  const temp=state?.attributes.temperature,unit=state?.attributes.temperature_unit;
  if(!state||["unknown","unavailable"].includes(state.state)||typeof temp!=="number"||!Number.isFinite(temp)||typeof unit!=="string"||!unit.trim())return;
  const number=new Intl.NumberFormat(hass?.language,{maximumFractionDigits:0}).format(temp);
  return {condition:state.state,temperature:number+" "+unit};
}
export function weatherIcon(condition:string) {
  const cloud="M4 16h15a4 4 0 0 0 0-8 6 6 0 0 0-11-1A4.5 4.5 0 0 0 4 16Z";
  let path=cloud;
  switch(condition){
    case "sunny":path="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2 M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0Z";break;
    case "clear-night":path="M20 16A9 9 0 0 1 8 4a9 9 0 1 0 12 12Z";break;
    case "partlycloudy":path=cloud+" M4 2v2M1 7h2M9 2l-1 2M1 3l2 1";break;
    case "rainy":case "pouring":path=cloud+" M7 18l-1 3m6-3-1 3m6-3-1 3";break;
    case "snowy":case "snowy-rainy":case "hail":path="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 3 3-3M9 20l3-3 3 3";break;
    case "lightning":case "lightning-rainy":path=cloud+" M12 15l-3 4h4l-2 4";break;
    case "fog":path="M3 7h15a3 3 0 0 0 0-6M2 12h20M4 17h15M2 22h12";break;
    case "windy":case "windy-variant":path="M2 8h15a3 3 0 1 0-3-3M2 12h19M2 16h12a3 3 0 1 1-3 3";break;
    case "exceptional":path="M12 3 2 21h20L12 3Zm0 6v5m0 3v1";break;
  }
  return svg`<path d=${path} fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`;
}
const point=(x:number,y:number,r:number,angle:number)=>[x+r*Math.sin(angle),y-r*Math.cos(angle)] as const;
const polar=(r:number,angle:number)=>point(130,82,r,angle);

// Same vector composition in the catalog and in the modal. Only the container changes.
export function renderClockface(values:Values,now:Date,hass?:Hass,namespace="catalog") {
  const face=faceOf(values),[base,ink,accent]=clockPalette(values);
  const {hour,minute,period,label,date}=clockTime(now,values,hass?.language);
  const time=hour+":"+minute, weather=clockWeather(values,hass);
  const showDate=values["screensaver.clockDate"]!==false;
  const art=artistic(values);
  const id="mha-clock-"+namespace+"-"+face;
  const opacity=typeof values["screensaver.clockOpacity"]==="number"?values["screensaver.clockOpacity"]/100:1;
  const glyphs=(value:string)=>Array.from(value,(char,i)=>svg`<tspan data-mha-glyph=${i}>${char}</tspan>`);
  const txt=(x:number,y:number,size:number,weight:number,fill:string,value:string,extra="system-ui")=>svg`<text x=${x} y=${y} font-size=${size} font-weight=${weight} font-family=${extra} text-anchor="middle" letter-spacing=${size>30?-size*.045:0} fill=${fill} data-mha-digits=${size>30?String(x)+"-"+y:nothing}>${size>30?glyphs(value):value}</text>`;
  // Depth transforms belong to a separate group, not the translated weather
  // icon itself, so its existing layout and local coordinates stay intact.
  const depth=(kind:string,content:unknown)=>svg`<g data-mha-depth=${kind} style="transform-box:fill-box;transform-origin:center">${content}</g>`;
  const dateAt=(x:number,y:number,fill=accent,animate=true)=>showDate?(animate?depth("date",txt(x,y,11,500,fill,date)):txt(x,y,11,500,fill,date)):nothing;
  const weatherAt=(x:number,y:number,fill=accent,animate=true)=>{
    if(!weather)return nothing;
    const content=svg`<g data-mha-clock-weather=${weather.condition} transform=${"translate("+x+" "+y+")"} color=${fill}><svg x="-26" y="-12" width="15" height="15" viewBox="0 0 24 24">${weatherIcon(weather.condition)}</svg><text x="-7" y="0" font-size="12" font-weight="500" fill=${fill}>${weather.temperature}</text></g>`;
    return animate?depth("weather",content):content;
  };
  const meta=(y=145)=>svg`${dateAt(130,y)}${weatherAt(130,showDate?y+19:y)}`;
  // Pure SVG: WebKit can detach a composited HTML child of foreignObject
  // from its SVG coordinates while animating. Measure vector text instead,
  // keeping layout transforms on a different group from the depth effect.
  // Keep icons as transformed paths, not nested SVG viewports: Firefox
  // includes the latter's viewport in client rectangles but not getBBox().
  const infoRow=(kind:"stack"|"date"|"weather",x:number,y:number,fill:string,maxWidth:number,withDate:boolean,withWeather:boolean)=>{
    if(!withDate&&!withWeather)return nothing;
    const arrange=(node:Element|undefined)=>{
      if(!node)return;
      // Lit refs run during rendering; measure the completed row before paint.
      queueMicrotask(()=>{
        if(!node.isConnected)return;
        const parts=Array.from(node.children) as SVGGraphicsElement[];
        if(!parts.length||parts.some(part=>typeof part.getBBox!=="function"))return;
        const boxes=parts.map(part=>part.getBBox());
        const gap=kind==="stack"?6:0;
        const width=boxes.reduce((sum,box)=>sum+box.width,0)+gap*(parts.length-1);
        if(!width||!Number.isFinite(width))return;
        let cursor=-width/2;
        parts.forEach((part,i)=>{
          const box=boxes[i]!;
          part.setAttribute("transform","translate("+(cursor-box.x)+" 0)");
          cursor+=box.width+gap;
        });
        node.setAttribute("transform","scale("+Math.min(1,maxWidth/width)+")");
      });
    };
    return svg`<g transform=${"translate("+x+" "+y+")"}>${depth(kind,svg`
      <g data-mha-stack-info=${kind==="stack"?"":nothing} data-mha-info-row=${kind} ${ref(arrange)}>
        ${withDate?svg`<g><text data-mha-stack-date=${kind==="stack"?"":nothing} font-size="11" font-weight="500" fill=${fill}>${date}</text></g>`:nothing}
        ${withDate&&withWeather?svg`<g><text data-mha-stack-separator="" aria-hidden="true" font-size="11" font-weight="500" fill=${fill}>·</text></g>`:nothing}
        ${withWeather&&weather?svg`<g data-mha-clock-weather=${weather.condition} color=${fill}><g transform="translate(0 -12) scale(.625)" aria-hidden="true">${weatherIcon(weather.condition)}</g><text x="18" y="0" font-size=${kind==="stack"?11:12} font-weight="500" fill=${fill}>${weather.temperature}</text></g>`:nothing}
      </g>`)}</g>`;
  };
  const stackMeta=()=>infoRow("stack",130,181,accent,250,showDate,!!weather);
  const periodAt=(y:number)=>period?txt(130,y,10,600,accent,period):nothing;
  const digital=(size:number,weight:number,y=113,fill=ink,font="system-ui")=>txt(130,y,size,weight,fill,time,font);
  const hand=(r:number,angle:number,width:number,color:string)=>svg`<g transform="translate(130 82)"><g data-mha-hand=${r} data-angle=${angle*180/Math.PI} transform=${"rotate("+angle*180/Math.PI+")"}><line x1="0" y1="0" x2="0" y2=${-r} stroke=${color} stroke-width=${width} stroke-linecap="round"/></g></g>`;
  const ha=(now.getHours()%12+now.getMinutes()/60)*Math.PI/6, ma=now.getMinutes()*Math.PI/30;
  const ring=(r:number,fraction:number,color:string,width:number)=>svg`<circle cx="130" cy="82" r=${r} stroke=${color} stroke-opacity=".15" fill="none" stroke-width=${width}/><circle cx="130" cy="82" r=${r} stroke=${color} fill="none" stroke-width=${width} stroke-linecap="round" stroke-dasharray=${(2*Math.PI*r*fraction)+" "+(2*Math.PI*r)} transform="rotate(-90 130 82)"/>`;
  const faceContent=()=>{
    switch(face){
      case "classic":return svg`${dateAt(130,55)}${digital(76,600,118)}${periodAt(133)}${weatherAt(130,153)}`;
      case "air":return svg`${digital(82,200,111)}${periodAt(127)}${meta(145)}`;
      case "outline":return svg`<text data-mha-digits="outline" x="130" y="108" font-size="78" font-weight="800" text-anchor="middle" letter-spacing="-4" fill="none" stroke=${ink} stroke-width="1.25">${glyphs(time)}</text><path d="M118 122h24" stroke=${accent}/>${periodAt(136)}${meta(151)}`;
      case "editorial":return svg`${dateAt(130,43)}${digital(77,400,112,ink,"Georgia,serif")}<path d="M35 132h190" stroke=${accent} opacity=".55"/>${periodAt(125)}${weatherAt(130,153)}`;
      case "stack":return svg`${txt(130,79,84,850,"url(#"+id+"-stack)",hour)}${txt(130,151,84,850,accent,minute)}${periodAt(164)}${stackMeta()}`;
      case "monolith":return svg`<text data-mha-digits="monolith" x="130" y="112" font-size="86" font-weight="900" letter-spacing="-5" text-anchor="middle" textLength="226" lengthAdjust="spacingAndGlyphs" fill=${ink}>${glyphs(time)}</text>${periodAt(126)}${showDate?depth("date",svg`<rect x="49" y="135" width="162" height="24" rx="12" fill=${accent} opacity=".13"/>${dateAt(130,151,ink,false)}`):svg`<rect x="49" y="135" width="162" height="24" rx="12" fill=${accent} opacity=".13"/>`}${weatherAt(130,178)}`;
      case "split":return svg`${!art?svg`<path d="M130 43v85" stroke=${accent} opacity=".6"/>`:nothing}${txt(65,114,76,300,art?base:ink,hour)}${txt(195,114,76,750,ink,minute)}${period?txt(195,129,10,500,ink,period):nothing}${infoRow("date",65,149,art?base:ink,118,showDate,false)}${infoRow("weather",195,149,ink,118,false,!!weather)}`;
      case "aurora":return svg`<path d="M-20 150Q65 0 150 90T280 20" fill="none" stroke=${accent} stroke-width="38" opacity=${art?.13:0}/>${digital(82,750,113,"url(#"+id+"-fade)")}${periodAt(127)}${meta(144)}`;
      case "dial":return svg`<circle cx="130" cy="82" r="67" stroke=${ink} stroke-opacity=".12" fill="none"/>${Array.from({length:60},(_,i)=>{const [x1,y1]=polar(60,i*Math.PI/30),[x2,y2]=polar(i%5===0?51:57,i*Math.PI/30);return svg`<line x1=${x1} y1=${y1} x2=${x2} y2=${y2} stroke=${ink} opacity=${i%5===0?.9:.25} stroke-width=${i%5===0?1.8:.65}/>`;})}${txt(130,48,7,500,accent,"MHA")}${weatherAt(130,122,ink)}${hand(36,ha,4.5,ink)}${hand(51,ma,2.5,ink)}${hand(53,now.getSeconds()*Math.PI/30,1.2,accent)}<circle cx="130" cy="82" r="3" fill=${accent}/>${dateAt(130,173,ink)}`;
      case "dot":return svg`<circle cx="130" cy="82" r="69" fill=${ink} opacity=".075"/>${[0,3,6,9].map(i=>{const [cx,cy]=polar(59,i*Math.PI/6);return svg`<circle cx=${cx} cy=${cy} r="3" fill=${accent}/>`;})}${weatherAt(130,52,ink)}${hand(33,ha,14,ink)}${hand(49,ma,8,accent)}<circle cx="130" cy="82" r="5" fill=${ink}/>${dateAt(130,173,ink)}`;
      case "flip":return svg`${[24,134].map((x,i)=>svg`<g data-mha-flip-panel=${i===0?"hour":"minute"}><rect x=${x} y="29" width="102" height="111" rx="16" fill=${ink} fill-opacity=".10" stroke=${accent} stroke-opacity=".3"/>${txt(x+51,112,73,700,ink,i===0?hour:minute)}<path d=${"M"+x+" 85h102"} stroke=${base} stroke-width="2"/><path d=${"M"+(x+4)+" 79v12m94-12v12"} stroke=${accent} stroke-width="2" stroke-linecap="round"/></g>`)}${periodAt(151)}${meta(165)}`;
      case "orbit":return svg`${ring(67,(now.getHours()%12+now.getMinutes()/60)/12,ink,8)}${ring(54,now.getMinutes()/60,accent,5)}${txt(130,86,35,650,ink,time)}${periodAt(99)}${weatherAt(130,117,accent)}${dateAt(130,173,ink)}`;
      case "eclipse":return svg`<circle cx="130" cy="91" r="77" fill="none" stroke=${"url(#"+id+"-eclipse)"} stroke-width="5"/>${digital(57,300,104)}${periodAt(118)}${dateAt(130,137)}${weatherAt(130,153)}`;
      case "horizon":return svg`<g data-mha-horizon-ink style=${art&&clockColorSource(values)==="original"?"filter:drop-shadow(0 0 1.2px #35222c) drop-shadow(0 1px 1.5px #35222c)":nothing}>${txt(130,87,69,650,ink,time)}${period?txt(243,88,10,600,ink,period):nothing}${dateAt(130,108,ink)}${infoRow("weather",130,128,ink,250,false,!!weather)}</g>`;
      case "liquid-glass":return svg`<rect x="17" y="20" width="226" height="151" rx="28" fill=${"url(#"+id+"-panel)"} stroke=${ink} stroke-opacity=".30"/>${dateAt(130,47,ink)}${digital(76,650,114,"url(#"+id+"-fade)")}${periodAt(128)}${weather?depth("weather",svg`<rect x="83" y="135" width="94" height="25" rx="13" fill=${ink} fill-opacity=".12" stroke=${ink} stroke-opacity=".18"/>${weatherAt(130,152,ink,false)}`):svg`<rect x="112" y="150" width="36" height="2" rx="1" fill=${ink} opacity=".4"/>`}`;
    }
  };
  return html`<svg data-mha-clockface=${face} viewBox="0 0 260 190" xmlns="http://www.w3.org/2000/svg" role="img" aria-label=${[label,showDate?date:"",weather?.temperature].filter(Boolean).join(" · ")} style=${styleMap({display:"block",width:"100%",height:"auto",fontFamily:"system-ui,sans-serif",fontVariantNumeric:"tabular-nums",opacity:String(opacity)})}>
    <defs>
      <linearGradient id=${id+"-fade"} x1="0" y1="0" x2="0" y2="1"><stop stop-color=${ink}/><stop offset="1" stop-color=${ink} stop-opacity=".35"/></linearGradient>
      <linearGradient id=${id+"-stack"} x2="1" y2="1"><stop stop-color=${ink}/><stop offset="1" stop-color=${accent}/></linearGradient>
      <linearGradient id=${id+"-eclipse"} x1="0" y1="0" x2="0" y2="1"><stop stop-color=${ink}/><stop offset=".5" stop-color=${accent}/><stop offset="1" stop-color=${accent} stop-opacity="0"/></linearGradient>
      <linearGradient id=${id+"-panel"} x2="1" y2="1"><stop stop-color=${ink} stop-opacity=".17"/><stop offset="1" stop-color=${ink} stop-opacity=".025"/></linearGradient>
    </defs>${faceContent()}</svg>`;
}
