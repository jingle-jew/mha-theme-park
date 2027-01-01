import { inEdit } from "../adapters/dashboard";
import type { Environment } from "../runtime";
import { ScreenSaver } from "./saver";

/** Device-local idle screen, independent of the layout and selected theme. */
export class ScreenSaverController {
  readonly saver = new ScreenSaver();
  #env?: Environment;
  #active = false;
  #abort?: AbortController;
  #idle?: number;
  #idleDelay = 0;
  #lastActivity = 0;
  #failed = false;
  constructor(private changed:()=>void) {}
  get status() {return !this.#active?"inactive":this.#failed?"native fallback":"active";}
  apply(env:Environment,dashboard?:HTMLElement):void {
    const previous=this.#env;
    this.#env=env;
    const {values,route}=env;
    // Every authenticated HA page, including native settings and MHA itself.
    // Only pause while actively editing a dashboard or previewing the saver.
    const active=typeof values["screensaver.delay"]==="number"&&!(dashboard&&inEdit(dashboard));
    if(!active){this.dispose();return;}
    const delay=Number(values["screensaver.delay"])*1000;
    if(!this.#active){
      this.#active=true;
      this.#abort=new AbortController();
      const options={signal:this.#abort.signal,passive:true};
      for(const event of ["pointerdown","keydown","wheel","pointermove","touchstart"])window.addEventListener(event,this.#activity,options);
      document.addEventListener("visibilitychange",this.#visibility,options);
      window.addEventListener("location-changed",this.#navigation,options);
      window.addEventListener("popstate",this.#navigation,options);
    }
    if(delay!==this.#idleDelay||previous?.route.path!==route.path){
      this.#idleDelay=delay;this.saver.close();this.#activity();
    }
  }
  #activity=()=>{
    if(!this.#active||this.saver.active)return;
    this.#lastActivity=Date.now();
    clearTimeout(this.#idle);
    if(this.#idleDelay&&!document.hidden)this.#idle=window.setTimeout(this.#sleep,this.#idleDelay);
  };
  #sleep=()=>{
    if(!this.#active||!this.#env||document.hidden)return;
    if(document.querySelector("dialog[data-mha-saver=preview][open]")){this.#activity();return;}
    const remaining=this.#idleDelay-(Date.now()-this.#lastActivity);
    if(remaining>0){this.#idle=window.setTimeout(this.#sleep,remaining);return;}
    if(!this.saver.open(this.#env.values,this.#activity,false,this.#env.mode)){this.#failed=true;this.#activity();}
    this.changed();
  };
  #navigation=()=>{this.saver.close();this.#activity();};
  #visibility=()=>{
    if(document.hidden){clearTimeout(this.#idle);this.saver.close();}
    else this.#activity();
  };
  dispose():void {
    this.#active=false;this.#abort?.abort();this.#abort=undefined;
    clearTimeout(this.#idle);this.#idleDelay=0;this.saver.close();
    this.#failed=false;this.#env=undefined;
  }
}
