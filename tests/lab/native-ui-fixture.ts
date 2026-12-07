import { LitElement, html, css } from "lit";
import { NativeCompatibility } from "../../frontend/src/panel/native/compatibility";
import { input, select, toggle, slider, multiline, rgb, time, entity, icon, button, type Rgb } from "../../frontend/src/panel/native/controls";
import { card, settingsRow, alert, expansion, dialog } from "../../frontend/src/panel/native/surfaces";
import { currentHass } from "../../frontend/src/ha";

class Fixture extends LitElement {
  static styles=css`:host{position:fixed;inset:10px;z-index:99999;overflow:auto;background:var(--primary-background-color);padding:12px} .grid{display:grid;gap:10px;max-width:600px}`;
  forceFallback=false;
  disabled=false;
  values={text:"initial",number:"0",choice:"a",enabled:false,check:false,slider:30,multiline:"initial",rgb:[10,20,30] as Rgb,time:"12:00",entity:"sensor.lab_temperature",icon:"mdi:home",expanded:false,open:false};
  events: unknown[][]=[];
  ui=new NativeCompatibility(this,{get:tag=>this.forceFallback?undefined:customElements.get(tag)});
  field<K extends keyof Fixture["values"]>(key:K) {
    return {id:"native-"+key,label:key,value:this.values[key],disabled:this.disabled,changed:(value:Fixture["values"][K])=>{this.events.push([key,value]);this.values[key]=value;this.requestUpdate();}};
  }
  programmatic(){this.values.text="external";this.values.enabled=false;this.values.choice="a";this.requestUpdate();}
  render(){
    const ui=this.ui,hass=currentHass();
    return html`<div class="grid">${card(ui,html`<div class="grid">
      ${input(ui,this.field("text"))}
      ${input(ui,{...this.field("number"),type:"number",min:0,max:100})}
      ${select(ui,{...this.field("choice"),choices:[{value:"a",label:"Alpha"},{value:"b",label:"Beta"}]})}
      ${settingsRow(ui,"Enabled",toggle(ui,this.field("enabled")))}
      ${toggle(ui,this.field("check"),true)}
      ${slider(ui,{...this.field("slider"),min:0,max:100})}
      ${multiline(ui,hass,this.field("multiline"))}
      ${rgb(ui,hass,this.field("rgb"))}
      ${time(ui,hass,this.field("time"))}
      ${entity(ui,hass,this.field("entity"))}
      ${icon(ui,hass,this.field("icon"))}
      ${alert(ui,"Fixture only")}
      ${expansion(ui,"Details","Expanded content",this.values.expanded,this.field("expanded").changed)}
      ${button(ui,"Open dialog",()=>this.field("open").changed(true),this.disabled)}
      ${dialog(ui,"Fixture dialog",html`<div id="fixture-dialog-content">Dialog content</div>`,this.values.open,()=>this.field("open").changed(false))}
    </div>`,"Native foundation")}</div>`;
  }
}
customElements.define("mha-native-lab-fixture",Fixture);
export function mount(editor:HTMLElement,fallback:boolean){
  const fixture=new Fixture();fixture.forceFallback=fallback;editor.shadowRoot!.append(fixture);return fixture;
}
