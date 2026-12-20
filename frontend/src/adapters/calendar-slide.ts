export const pageSelector = '#calendar,[data-mha-owned="month-agenda"],[data-mha-owned="time-grid"],[data-mha-owned="continuous-agenda"]';
const transform = (x:number) => `translate3d(${x}px,0,0)`;

// The live calendar is reused by HA when navigating. Isolate the outgoing
// content so duplicate dates, IDs and buttons never enter HA's render tree.
function outgoing(root:ShadowRoot, pages:HTMLElement[]) {
  const layer=document.createElement("div");
  layer.dataset.mhaOwned="calendar-slide";
  layer.inert=true;
  layer.setAttribute("aria-hidden","true");
  layer.setAttribute("narrow","");
  layer.style.cssText="position:absolute;inset:0;pointer-events:none;overflow:clip;";
  const shadow=layer.attachShadow({mode:"closed"});
  shadow.adoptedStyleSheets=root.adoptedStyleSheets;
  for(const style of root.querySelectorAll("style"))shadow.append(style.cloneNode(true));
  const copies=pages.map(page=>{
    // Only the visible weeks belong in the snapshot, even on busy calendars.
    const agenda=page.dataset.mhaOwned==="continuous-agenda";
    const copy=page.cloneNode(!agenda) as HTMLElement;
    let scroll=page.scrollTop;
    if(agenda){
      const bounds=page.getBoundingClientRect();
      for(const week of page.children){
        const rect=week.getBoundingClientRect();
        if(rect.top>=bounds.bottom)break;
        if(rect.bottom<=bounds.top)scroll-=rect.height;
        else copy.append(week.cloneNode(true));
      }
    }
    Object.assign(copy.style,{position:"absolute",boxSizing:"border-box",margin:"0",
      top:page.offsetTop+"px",left:page.offsetLeft+"px",width:page.offsetWidth+"px",height:page.offsetHeight+"px"});
    shadow.append(copy);
    return {page,copy,scroll};
  });
  root.append(layer);
  for(const {page,copy,scroll} of copies){
    copy.scrollTop=scroll;
    for(const part of page.querySelectorAll<HTMLElement>(".hours,.dates")){
      const child=copy.querySelector<HTMLElement>("."+part.classList[0]);
      if(child)child.scrollTop=part.scrollTop;
    }
  }
  return layer;
}

export class CalendarSlide {
  #motion=matchMedia("(prefers-reduced-motion: reduce)");
  #pages:HTMLElement[]=[];
  #animations:Animation[]=[];
  #layer?:HTMLElement;
  #width=0;
  #offset=0;
  #root:ShadowRoot;

  constructor(root:ShadowRoot){
    this.#root=root;
    this.#motion.addEventListener("change",this.stop);
  }

  stop=()=>{
    for(const animation of this.#animations)animation.cancel();
    this.#animations=[];
    this.#layer?.remove();
    this.#layer=undefined;
    this.#pages=[];
    this.#offset=0;
    this.#root.host.removeAttribute("data-mha-sliding");
  };

  drag(dx:number){
    if(this.#motion.matches || !HTMLElement.prototype.animate)return;
    if(!this.#pages.length){
      this.#width=this.#root.host.clientWidth;
      this.#pages=Array.from(this.#root.querySelectorAll<HTMLElement>(pageSelector))
        .filter(el=>el.parentNode===this.#root && getComputedStyle(el).visibility!=="hidden");
      if(!this.#width || !this.#pages.length)return this.stop();
      this.#root.host.setAttribute("data-mha-sliding","");
      for(const page of this.#pages){
        const animation=page.animate([{transform:transform(-this.#width)},{transform:transform(this.#width)}],
          {duration:2*this.#width,fill:"both"});
        animation.pause();
        this.#animations.push(animation);
      }
    }
    // Follow short gestures exactly, then add resistance to long pulls.
    const limit=this.#width*.36;
    this.#offset=Math.abs(dx)<=limit ? dx :
      Math.sign(dx)*limit*(1+Math.tanh((Math.abs(dx)-limit)/limit));
    for(const animation of this.#animations)animation.currentTime=this.#width+this.#offset;
  }

  release(commit:boolean){
    if(!this.#pages.length)return;
    const dx=this.#offset;
    const distance=Math.sign(dx)*(this.#width+12);
    const frames:Animation[]=[];
    if(commit){
      try { this.#layer=outgoing(this.#root,this.#pages); }
      catch { return this.stop(); }
      const timing={duration:310,easing:"cubic-bezier(.18,.78,.24,1)",fill:"both" as const};
      frames.push(this.#layer.animate([{transform:transform(dx)},{transform:transform(distance)}],timing));
      for(const page of this.#pages){
        frames.push(page.animate([{transform:transform(dx-distance)},{transform:transform(0)}],timing));
      }
    }else{
      for(const page of this.#pages){
        frames.push(page.animate([{transform:transform(dx)},{transform:transform(0)}],
          {duration:220,easing:"cubic-bezier(.2,.85,.3,1.12)"}));
      }
    }
    for(const animation of this.#animations)animation.cancel();
    this.#animations=frames;
    this.#pages=[];
    frames[0]!.onfinish=()=>{if(this.#animations===frames)this.stop();};
  }

  dispose(){
    this.#motion.removeEventListener("change",this.stop);
    this.stop();
  }
}
