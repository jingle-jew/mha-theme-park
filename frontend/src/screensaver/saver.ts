import { t } from "../i18n";
import type { Mode, Values } from "../registry";
import { render } from "lit";
import { currentHass } from "../ha";
import { faceOf, renderClockface, saverBackground } from "./clockfaces";
import { saverTheme } from "./theme";
import { ClockMotion } from "./clockfaces/animations";

export class ScreenSaver {
  #dialog?: HTMLDialogElement;
  #clock?: number;
  #motion?: ClockMotion;
  #cancelEntrance?: ()=>void;

  get active(): boolean { return this.#dialog?.open === true; }

  open(values: Values, close: () => void, preview = false, mode:Mode=currentHass()?.themes?.darkMode?"dark":"light"): boolean {
    this.close();
    if (typeof HTMLDialogElement.prototype.showModal !== "function") return false;
    const dialog = document.createElement("dialog");
    dialog.dataset.mhaOwned = "";
    dialog.dataset.mhaSaver = preview ? "preview" : "active";
    dialog.setAttribute("aria-label", preview ? t("ui.screensaver_preview_apercu_de_la_veille") : t("ui.screensaver"));
    const themed=saverTheme(values,mode,currentHass()?.themes?.darkMode===undefined?mode:currentHass()?.themes?.darkMode?"dark":"light");
    const {background:paint,opacity,blur,backdropBlur,dim}=saverBackground(themed);
    dialog.style.cssText = "box-sizing:border-box;position:fixed;inset:0;width:100%;max-width:none;height:100%;height:100dvh;max-height:none;margin:0;padding:0;border:none;overflow:hidden;background:transparent;color:white;";
    // The modal is in the top layer. Its native backdrop is the layer that
    // actually samples Home Assistant behind it, not the clock or image.
    const backdropStyle=document.createElement("style");
    const backdropFilter=backdropBlur>0?"blur("+backdropBlur+"px)":"none";
    const backdropSelector="dialog[data-mha-saver="+dialog.dataset.mhaSaver+"]";
    const entranceDuration=600;
    backdropStyle.textContent=backdropSelector+"::backdrop{background:transparent!important;backdrop-filter:"+backdropFilter+";-webkit-backdrop-filter:"+backdropFilter+"}"+
      (backdropBlur>0?"@keyframes mha-saver-backdrop-in{from{backdrop-filter:blur(0px);-webkit-backdrop-filter:blur(0px)}to{backdrop-filter:"+backdropFilter+";-webkit-backdrop-filter:"+backdropFilter+"}}"+
      backdropSelector+"[data-mha-saver-entering]::backdrop{animation:mha-saver-backdrop-in "+entranceDuration+"ms ease-in-out both}":"");
    dialog.append(backdropStyle);
    const button = document.createElement("button");
    button.type = "button";
    button.autofocus = true;
    button.setAttribute("aria-label", preview ? t("ui.close_screensaver_preview") : t("ui.wake_screen"));
    button.style.cssText = "position:absolute;inset:0;width:100%;height:100%;border:0;background:transparent;color:inherit;font:inherit;cursor:pointer;";
    // Filter only the background, never the clock or its dimming overlay.
    // Extend the painted surface by three standard deviations to avoid
    // sampling transparent pixels at the viewport edges.
    const background = document.createElement("span");
    background.dataset.mhaSaverBackground = "";
    background.setAttribute("aria-hidden", "true");
    background.style.cssText = "position:absolute;pointer-events:none;background-size:cover;background-position:center;";
    background.style.inset = `${-Math.ceil(blur * 3)}px`;
    background.style.background=paint;
    background.style.opacity=String(opacity);
    background.style.backgroundSize="cover";
    background.style.backgroundPosition="center";
    if (blur > 0) background.style.filter = `blur(${blur}px)`;
    button.append(background);
    const motion=new ClockMotion(themed);
    this.#motion=motion;
    const veil = document.createElement("span");
    veil.dataset.mhaSaverVeil="";
    veil.setAttribute("aria-hidden", "true");
    veil.style.cssText = `position:absolute;inset:0;display:grid;place-items:center;background:rgb(0 0 0 / ${dim}%);pointer-events:none`;
    let startClock=()=>{};
    if (values["screensaver.clock"] === true) {
      const clock = document.createElement("time");
      const size=typeof values["screensaver.clockSize"]==="number"?values["screensaver.clockSize"]:80;
      const position=values["screensaver.clockPosition"];
      const scale=Math.max(25,Math.min(100,size))/100;
      clock.style.cssText = "display:block;position:relative;line-height:0;box-sizing:border-box;max-width:calc(100% - 24px);max-height:calc(100% - 24px);";
      clock.style.width="min("+scale*92+"vw,"+scale*126+"dvh,calc((100dvh - 36px) * 1.368))";
      clock.style.alignSelf=position==="top"?"start":position==="bottom"?"end":"center";
      clock.style.marginBlock="12px";
      const update = () => {
        const now = new Date();
        clock.dateTime = now.toISOString();
        render(renderClockface(themed,now,currentHass(),preview?"preview":"active"),clock);
        motion.update(clock);
        if(values["screensaver.clockOled"]===true){
          const phase=Math.floor(now.getTime()/60000)%9;
          clock.style.transform="translate("+((phase%3)-1)*6+"px,"+(Math.floor(phase/3)-1)*6+"px)";
        }
      };
      veil.append(clock);
      startClock=()=>{
        update();
        this.#clock = window.setInterval(update, faceOf(values)==="dial"||themed["screensaver.clockAnimated"]!==false?1000:5000);
      };
    }
    button.append(veil);
    dialog.append(button);
    const finish = (event: Event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      this.close();
      close();
    };
    // The modal keeps HA inert until the click from the complete gesture is consumed.
    dialog.addEventListener("click", finish, { capture: true });
    dialog.addEventListener("cancel", finish, { capture: true });
    dialog.addEventListener("keydown", (event) => {
      if (event.key === "Escape") finish(event);
      else if (!["Tab", "Enter", " "].includes(event.key) && !event.ctrlKey && !event.metaKey && !event.altKey) finish(event);
      else event.stopPropagation();
    });
    for (const type of ["pointerdown", "pointerup", "touchstart", "touchend", "keyup", "contextmenu"]) {
      dialog.addEventListener(type, (event) => event.stopPropagation());
    }
    document.body.append(dialog);
    this.#dialog = dialog;
    try {
      dialog.showModal();
      motion.mountBackground(background,paint);
      // Do not mount any clock artwork or start its update loop until the
      // background has arrived. Its first render uses the current time.
      const media=window.matchMedia("(prefers-reduced-motion: reduce)");
      const ready=()=>{
        if(this.#dialog!==dialog||!dialog.open||dialog.dataset.mhaSaverReady!==undefined)return;
        startClock();
        dialog.dataset.mhaSaverReady="";
        dialog.dispatchEvent(new Event("mha-saver-ready"));
      };
      if(themed["screensaver.clockAnimated"]!==false&&!media.matches&&typeof background.animate==="function"){
        const animations:Animation[]=[];
        let settled=false;
        const cleanup=()=>{
          media.removeEventListener("change",preference);
          delete dialog.dataset.mhaSaverEntering;
          for(const animation of animations)animation.cancel();
        };
        const complete=()=>{
          if(settled)return;
          settled=true;cleanup();
          this.#cancelEntrance=undefined;
          ready();
        };
        const preference=()=>{if(media.matches)complete();};
        this.#cancelEntrance=()=>{settled=true;cleanup();};
        try{
          dialog.dataset.mhaSaverEntering="";
          const timing={duration:entranceDuration,easing:"ease-in-out",fill:"both"} as const;
          animations.push(background.animate([
            {opacity:0,filter:"blur(0px)"},
            {opacity,filter:blur>0?"blur("+blur+"px)":"blur(0px)"},
          ],timing));
          animations.push(veil.animate([
            {backgroundColor:"rgb(0 0 0 / 0%)"},
            {backgroundColor:"rgb(0 0 0 / "+dim+"%)"},
          ],timing));
          // Flush the pseudo-element style so supporting engines expose its
          // CSS animation. On other engines the two real layers provide the
          // same duration/easing and frame-aligned completion barrier.
          if(backdropBlur>0){
            getComputedStyle(dialog,"::backdrop").animationName;
            for(const animation of dialog.getAnimations({subtree:true})){
              if("animationName" in animation&&animation.animationName==="mha-saver-backdrop-in")
                animations.push(animation);
            }
          }
          media.addEventListener("change",preference);
          void Promise.all(animations.map(animation=>animation.finished)).then(complete,complete);
        }catch{complete();}
      }else ready();
      button.focus({ preventScroll: true });
      return true;
    } catch {
      this.close();
      return false;
    }
  }

  close(): void {
    this.#cancelEntrance?.();
    this.#cancelEntrance=undefined;
    clearInterval(this.#clock);
    this.#clock = undefined;
    this.#motion?.dispose();
    this.#motion=undefined;
    if (this.#dialog?.open) this.#dialog.close();
    this.#dialog?.remove();
    this.#dialog = undefined;
  }
}
