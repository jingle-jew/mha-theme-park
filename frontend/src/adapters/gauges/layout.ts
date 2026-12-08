/** Shared native-inspired drawing slot. Native arcs use 100 × 55; the extra
 * 7.5% of the common canvas reserves space for labels and other silhouettes. */
export const gaugeWidth=200;
export const gaugeHeight=125;
export const gaugeViewBox="0 0 "+gaugeWidth+" "+gaugeHeight;
export function fitGaugeBox(width:number,height:number){
 const scale=Math.max(0,Math.min(width/gaugeWidth,height/gaugeHeight));
 return {width:gaugeWidth*scale,height:gaugeHeight*scale};
}
// The host is a shrinkable flex child of HA's column card. Its children
// are out of flow so the SVG intrinsic aspect ratio cannot override the
// layout editor's fixed row height. In fit-content cards, the host's own
// aspect ratio supplies the natural height.
export const gaugeLayoutCss=`
 :host{display:block;position:relative;box-sizing:border-box;width:100%;max-width:250px;aspect-ratio:${gaugeWidth}/${gaugeHeight};flex:0 1 auto;min-width:0;min-height:0}
 .mha-gauge{position:absolute;inset:0;display:block;width:100%;height:100%;pointer-events:none}
`;
export const nativeGaugeLayoutCss=`
 svg.gauge{position:absolute;left:50%;top:50%;width:var(--mha-gauge-fit-width,100%);height:calc(var(--mha-gauge-fit-height,100%) * .88);transform:translate(-50%,-50%)}
 svg.text{max-width:calc(var(--mha-gauge-fit-width,100%) * .55);max-height:calc(var(--mha-gauge-fit-height,100%) * .32);bottom:calc(50% - var(--mha-gauge-fit-height,100%) * .352)}
`;
