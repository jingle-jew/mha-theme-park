import type { Values } from "../../registry";
import { faceOf, artistic } from "./model";

const NS="http://www.w3.org/2000/svg";
const ease="cubic-bezier(.2,.75,.25,1)";
const svgNode=<K extends keyof SVGElementTagNameMap>(tag:K,attrs:Record<string,string|number>={})=>{
  const node=document.createElementNS(NS,tag);
  for(const [key,value] of Object.entries(attrs))node.setAttribute(key,String(value));
  return node;
};

/** Split CSS layers without splitting gradient arguments or color-mix. */
export function backgroundLayers(paint:string):string[]{
  const layers:string[]=[];let depth=0,start=0;
  for(let i=0;i<paint.length;i++){
    if(paint[i]==="(")depth++;
    else if(paint[i]===")")depth--;
    else if(paint[i]===","&&depth===0){layers.push(paint.slice(start,i).trim());start=i+1;}
  }
  layers.push(paint.slice(start).trim());
  return layers;
}

export function clockMotionEnabled(values:Values,reduced:boolean):boolean {
  return values["screensaver.clock"]===true&&values["screensaver.clockAnimated"]!==false&&!reduced;
}

/** Overscan in both axes accounts for translation relative to the enlarged
 * layer and the opposite-axis displacement of an 8-degree rotation.
 * Horizon translates only; the other two use up to 9%/6% and 8 degrees.
 * Round up to avoid exposing a subpixel seam at the viewport edge. */
export function surfaceOverscan(face:string,width:number,height:number):[number,number]{
  if(face==="horizon")return [Math.ceil(width*.10)+2,Math.ceil(height*.10)+2];
  return [Math.ceil(width*.15+height*.12)+2,Math.ceil(height*.15+width*.12)+2];
}

/** Prefer forward motion on entry and a short continuous movement on later ticks. */
export function handTravel(previous:number|undefined,target:number):[number,number] {
  if(previous===undefined)return [0,target];
  const delta=((target-previous+540)%360)-180;
  return [previous,previous+delta];
}

/** One instance per open screensaver. No animation state or timers in the gallery. */
export class ClockMotion {
  #animations=new Set<Animation>();
  #glyphs=new Map<string,string>();
  #hands=new Map<string,number>();
  #panels=new Map<string,string>();
  #running=new WeakMap<Element,Animation>();
  #flips=new Map<SVGGElement,()=>void>();
  #media=window.matchMedia("(prefers-reduced-motion: reduce)");
  #background?:HTMLElement;
  #paint="";
  #layers:HTMLElement[]=[];
  #backgroundAnimations:Animation[]=[];
  #surfaceResize?:ResizeObserver;
  #serial=0;
  #enabled=false;
  #metadataEntered=false;
  constructor(private values:Values){
    this.#enabled=clockMotionEnabled(values,this.#media.matches);
    this.#media.addEventListener("change",this.#preference);
  }
  #preference=()=>{
    this.#enabled=clockMotionEnabled(this.values,this.#media.matches);
    if(!this.#enabled)this.#stop();
    else this.#startBackground();
  };
  #play(el:Element,frames:Keyframe[],options:KeyframeAnimationOptions):Animation|undefined {
    if(!this.#enabled||typeof el.animate!=="function")return;
    try{
      const a=el.animate(frames,options);
      this.#animations.add(a);
      void a.finished.then(()=>{this.#animations.delete(a);},()=>{this.#animations.delete(a);});
      return a;
    }catch{return;}
  }
  #replace(el:Element,frames:Keyframe[],options:KeyframeAnimationOptions){
    this.#running.get(el)?.cancel();
    const a=this.#play(el,frames,options);
    if(a)this.#running.set(el,a);
  }
  mountBackground(el:HTMLElement,paint:string){
    this.#background=el;this.#paint=paint;
    this.#startBackground();
  }
  #startBackground(){
    const el=this.#background,face=faceOf(this.values);
    if(!el||!this.#enabled||!artistic(this.values)||this.#layers.length||Number(el.style.opacity)===0||typeof el.animate!=="function")return;
    if(!["aurora","horizon","liquid-glass"].includes(face))return;
    const layers=backgroundLayers(this.#paint),base=layers.pop();
    if(!base||!layers.length)return;
    el.style.background=base;el.style.overflow="hidden";
    // Back-to-front: preserve the original stacking of the CSS gradients.
    layers.reverse().forEach((paint,i)=>{
      const layer=document.createElement("span");
      layer.dataset.mhaAnimatedSurface=face;
      layer.style.cssText="position:absolute;inset:0;pointer-events:none;display:block;background-size:cover;will-change:transform";
      layer.style.background=paint;el.append(layer);this.#layers.push(layer);
      const sign=i%2?1:-1;
      const frames=face==="horizon"
        ?[{transform:"translate(0,0)"},{transform:`translate(${sign*(i===layers.length-1?3:6)}%,${i===layers.length-1?-3:1}%)`}]
        :[{transform:"translate(0,0) scale(1)"},{transform:`translate(${sign*9}%,${sign*6}%) scale(1.18) rotate(${sign*8}deg)`}];
      const a=this.#play(layer,frames,{duration:(face==="horizon"?18000:12000)+i*3100,iterations:Infinity,direction:"alternate",easing:"ease-in-out"});
      if(a)this.#backgroundAnimations.push(a);
    });
    const cover=()=>{
      const [x,y]=surfaceOverscan(face,el.clientWidth,el.clientHeight);
      for(const layer of this.#layers)layer.style.inset=`-${y}px -${x}px`;
    };
    cover();
    if(typeof ResizeObserver!=="undefined"){
      this.#surfaceResize=new ResizeObserver(cover);
      this.#surfaceResize.observe(el);
    }
  }
  /** Called after Lit updates. The actual displayed glyphs are the state;
   * identical weather-only renders cannot restart animations. */
  update(root:HTMLElement){
    // One entrance per modal, independent of the minute/weather refresh.
    // A centered scale + defocus simulates travel in depth without 3D SVG
    // transforms (which are less portable in WebKit).
    if(!this.#metadataEntered){
      this.#metadataEntered=true;
      for(const info of root.querySelectorAll<HTMLElement|SVGElement>("[data-mha-depth]")){
        this.#play(info,[
          {transform:"scale(.65)",opacity:0,filter:"blur(2.5px)"},
          {transform:"scale(1)",opacity:1,filter:"blur(0px)"},
        ],{duration:950,delay:info.dataset.mhaDepth==="weather"?250:100,easing:ease,fill:"backwards"});
      }
    }
    const flip=faceOf(this.values)==="flip";
    const flipChanged=new Set<SVGGElement>();
    for(const panel of root.querySelectorAll<SVGGElement>("[data-mha-flip-panel]")){
      const key=panel.dataset.mhaFlipPanel!,text=panel.querySelector<SVGTextElement>("[data-mha-digits]")!;
      const next=text.textContent??"",previous=this.#panels.get(key);
      this.#panels.set(key,next);
      if(this.#enabled&&previous!==undefined&&previous!==next){flipChanged.add(panel);this.#flip(panel,text,previous);}
    }
    for(const text of root.querySelectorAll<SVGTextElement>("[data-mha-digits]")){
      if(text.closest("[data-mha-flip-overlay]"))continue;
      const panel=text.closest<SVGGElement>("[data-mha-flip-panel]");
      for(const glyph of text.querySelectorAll<SVGTSpanElement>("[data-mha-glyph]")){
        const key=text.dataset.mhaDigits+":"+glyph.dataset.mhaGlyph;
        const value=glyph.textContent??"",previous=this.#glyphs.get(key);
        this.#glyphs.set(key,value);
        if(previous!==undefined&&previous!==value){
          // Do not replay the entrance when the time changes. Cancel any
          // still-running entrance on the changed glyph.
          this.#running.get(glyph)?.cancel();
          continue;
        }
        if(!this.#enabled||previous!==undefined||!/[\p{N}]/u.test(value)||flip&&panel&&flipChanged.has(panel))continue;
        const fill=text.getAttribute("fill")??"currentColor",stroke=text.getAttribute("stroke")??fill;
        const outline=fill==="none",width=text.getAttribute("stroke-width")??"1";
        // Animate the font's own outline, not a substituted seven-segment font.
        // Trace and reveal the original fill concurrently, using one continuous
        // easing curve rather than a late, separate fill phase.
        this.#replace(glyph,[
          {stroke,strokeWidth:width,strokeDasharray:"400 400",strokeDashoffset:400,strokeOpacity:0,fillOpacity:0,offset:0},
          {stroke,strokeWidth:width,strokeDasharray:"400 400",strokeDashoffset:340,strokeOpacity:.24,fillOpacity:.06,offset:.15},
          {stroke,strokeWidth:width,strokeDasharray:"400 400",strokeDashoffset:260,strokeOpacity:.72,fillOpacity:.24,offset:.35},
          {stroke,strokeWidth:width,strokeDasharray:"400 400",strokeDashoffset:100,strokeOpacity:outline?1:.45,fillOpacity:.70,offset:.75},
          {stroke,strokeWidth:width,strokeDasharray:"400 400",strokeDashoffset:0,strokeOpacity:outline?1:0,fillOpacity:1,offset:1},
        ],{duration:1150,delay:previous===undefined?Number(glyph.dataset.mhaGlyph)*65:0,easing:"ease-in-out",fill:"backwards"});
      }
    }
    for(const hand of root.querySelectorAll<SVGGElement>("[data-mha-hand]")){
      const key=hand.dataset.mhaHand!,angle=Number(hand.dataset.angle);
      const previous=this.#hands.get(key);this.#hands.set(key,angle);
      if(!this.#enabled||angle===previous)continue;
      const [from,to]=handTravel(previous,angle);
      this.#replace(hand,[{transform:`rotate(${from}deg)`},{transform:`rotate(${to}deg)`}],{duration:previous===undefined?1200:300,easing:ease});
    }
  }
  #flip(panel:SVGGElement,text:SVGTextElement,previous:string){
    this.#flips.get(panel)?.();
    // The old and new halves share the original hinge. Only the panel that
    // changed gets an overlay; the other panel remains untouched.
    const overlay=svgNode("g",{"data-mha-flip-overlay":panel.dataset.mhaFlipPanel??""});
    const x=Number(panel.querySelector("rect")?.getAttribute("x")??0),hinge=85;
    const id="mha-flip-"+(++this.#serial)+"-"+x;
    const defs=svgNode("defs");
    for(const [name,y,h] of [["top",29,56],["bottom",85,55]] as const){
      const clip=svgNode("clipPath",{id:id+name});
      clip.append(svgNode("rect",{x,y,width:102,height:h}));defs.append(clip);
    }
    overlay.append(defs);
    const current=text.textContent??"";
    const half=(value:string,side:"top"|"bottom",flap=false)=>{
      // Clip before folding so the half stays attached to its hinge.
      const outer=svgNode("g");
      const group=svgNode("g",{"clip-path":`url(#${id+side})`});
      if(flap)group.append(svgNode("rect",{x,y:29,width:102,height:111,rx:16,fill:text.getAttribute("fill")??"currentColor","fill-opacity":".18"}));
      const clone=text.cloneNode(false) as SVGTextElement;
      clone.removeAttribute("data-mha-digits");clone.textContent=value;group.append(clone);outer.append(group);overlay.append(outer);
      outer.style.transformOrigin=`${x+51}px ${hinge}px`;
      return outer;
    };
    const oldBottom=half(previous,"bottom"),newTop=half(current,"top"),oldTop=half(previous,"top",true),newBottom=half(current,"bottom",true);
    text.style.visibility="hidden";panel.append(overlay);
    const animations:Animation[]=[];
    const play=(el:Element,frames:Keyframe[],options:KeyframeAnimationOptions)=>{
      const a=this.#play(el,frames,options);if(a)animations.push(a);return a;
    };
    const d=320;
    play(oldBottom,[{opacity:1},{opacity:0}],{duration:1,delay:d,fill:"both"});
    play(newTop,[{opacity:0},{opacity:1}],{duration:1,delay:d,fill:"both"});
    play(oldTop,[{transform:"scaleY(1)",opacity:1},{transform:"scaleY(0)",opacity:1}],{duration:d,easing:"ease-in",fill:"both"});
    const last=play(newBottom,[{transform:"scaleY(0)"},{transform:"scaleY(1)"}],{duration:d,delay:d,easing:"ease-out",fill:"both"});
    const clean=()=>{
      for(const a of animations)a.cancel();
      overlay.remove();text.style.removeProperty("visibility");this.#flips.delete(panel);
    };
    this.#flips.set(panel,clean);
    if(last)void last.finished.then(clean,()=>{});else clean();
  }
  #stop(){
    this.#surfaceResize?.disconnect();this.#surfaceResize=undefined;
    for(const clean of [...this.#flips.values()])clean();
    for(const a of this.#animations)a.cancel();
    this.#animations.clear();
    for(const a of this.#backgroundAnimations)a.cancel();
    this.#backgroundAnimations=[];
    for(const layer of this.#layers)layer.remove();
    this.#layers=[];
    if(this.#background){this.#background.style.background=this.#paint;this.#background.style.backgroundSize="cover";this.#background.style.backgroundPosition="center";this.#background.style.removeProperty("overflow");}
  }
  dispose(){this.#enabled=false;this.#media.removeEventListener("change",this.#preference);this.#stop();}
}
