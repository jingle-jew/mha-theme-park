import { CalendarSlide, pageSelector } from "./calendar-slide";

/** Use HA's localized period and native navigation actions without moving Lit nodes. */
export function phonePeriod(header:HTMLElement, heading:HTMLElement) {
  const root=header.getRootNode() as ShadowRoot;
  const controls=()=>({
    title:header.querySelector("h1")?.textContent?.trim(),
    prev:header.querySelector<HTMLElement>(".prev"),
    next:header.querySelector<HTMLElement>(".next"),
  });
  const fallback=heading.textContent;
  const sync=()=>{
    const {title,prev,next}=controls();
    const ready=!!(title && prev && next);
    header.toggleAttribute("data-mha-period",ready);
    const text=ready?title:fallback;
    if(heading.textContent!==text)heading.textContent=text;
    heading.tabIndex=ready?0:-1;
  };
  const observer=new MutationObserver(sync);
  observer.observe(header,{subtree:true,childList:true,characterData:true});
  heading.setAttribute("aria-live","polite");
  heading.setAttribute("aria-keyshortcuts","ArrowLeft ArrowRight");
  heading.setAttribute("role","heading");
  heading.setAttribute("aria-level","1");
  sync();

  const navigate=(forward:boolean)=>{
    const {prev,next}=controls();
    const rtl=getComputedStyle(header).direction==="rtl";
    (forward!==rtl?next:prev)?.click();
  };
  heading.onkeydown=e=>{
    if(e.altKey || e.ctrlKey || e.metaKey || !["ArrowLeft","ArrowRight"].includes(e.key))return;
    e.preventDefault();
    navigate(e.key==="ArrowRight");
  };

  const slide=new CalendarSlide(root);
  let start:{x:number;y:number;title:string|null;dragging?:boolean}|undefined;
  const cancel=()=>{start=undefined;slide.release(false);};
  const begin=(e:TouchEvent)=>{
    start=undefined;
    slide.stop();
    const point=e.touches[0];
    const target=e.target;
    if(!point || e.touches.length!==1 || !header.hasAttribute("data-mha-period") ||
       !(target instanceof Element) || !target.closest(pageSelector))return;
    // Leave system edge gestures to the browser and HA drawer.
    if(point.clientX<24 || point.clientX>innerWidth-24)return;
    start={x:point.clientX,y:point.clientY,title:heading.textContent};
  };
  const move=(e:TouchEvent)=>{
    const point=e.touches[0];
    if(!start || !point || e.touches.length!==1)return cancel();
    const x=Math.abs(point.clientX-start.x),y=Math.abs(point.clientY-start.y);
    if(Math.max(x,y)<8)return;
    if(x<y*1.5)return cancel();
    if(e.cancelable)e.preventDefault();
    start.dragging=true;
    slide.drag(point.clientX-start.x);
  };
  const end=(e:TouchEvent)=>{
    const origin=start;
    start=undefined;
    const point=e.changedTouches[0];
    if(!origin || !point || e.touches.length || origin.title!==heading.textContent)return slide.release(false);
    const dx=point.clientX-origin.x,dy=point.clientY-origin.y;
    if(origin.dragging && e.cancelable)e.preventDefault();
    if(Math.abs(dx)<48 || Math.abs(dx)<Math.abs(dy)*1.5)return slide.release(false);
    if(e.cancelable)e.preventDefault();
    slide.drag(dx);
    slide.release(true);
    navigate(dx<0);
  };
  const listeners=new AbortController();
  const options={capture:true,signal:listeners.signal};
  root.addEventListener("touchstart",begin as EventListener,{...options,passive:true});
  root.addEventListener("touchmove",move as EventListener,{...options,passive:false});
  root.addEventListener("touchend",end as EventListener,{...options,passive:false});
  root.addEventListener("touchcancel",cancel,options);
  return ()=>{
    slide.dispose();
    listeners.abort();
    observer.disconnect();
    header.removeAttribute("data-mha-period");
    heading.onkeydown=null;
  };
}
