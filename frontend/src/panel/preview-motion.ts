// Follow the same live elements through the layout change. No duplicate HA
// controls, snapshots or global view transition while the page is scrolling.
const movingParts = [
  ".visual-sample", ".saver-scene", ".demo-card", ".background-demo",
  ".palette-demo-swatches > span",
].join(",");
const details = ".visual-live > :not(svg), .saver-demo > :not(.saver-scene), .wallpaper-help, .demo-example > small, .active-palette-demo > small";

export function observePreview(marker: Element): () => void {
  let running: Animation[] = [];
  const stop = () => {
    for (const animation of running) animation.cancel();
    running = [];
    marker.previousElementSibling?.removeAttribute("data-moving");
  };
  const observer = new IntersectionObserver(entries => {
    const pinned = !entries.at(-1)!.isIntersecting;
    const preview = marker.previousElementSibling;
    if (!preview || marker.hasAttribute("data-pinned") === pinned) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !preview.animate) {
      stop();
      marker.toggleAttribute("data-pinned", pinned);
      return;
    }

    // Measure the current frame before cancelling an interrupted transition.
    const start = preview.getBoundingClientRect();
    const parts = Array.from(preview.querySelectorAll(movingParts), el => ({
      el, from: el.getBoundingClientRect(),
    }));
    stop();
    marker.toggleAttribute("data-pinned", pinned);
    const end = preview.getBoundingClientRect();
    if (Math.abs(start.height - end.height) < 1) return;

    const duration = pinned ? 280 : 330;
    const timing = {duration, easing:"cubic-bezier(.22,.75,.22,1)"};
    preview.setAttribute("data-moving", "");
    const height = preview.animate([start, end].map(box => ({
      height:box.height+"px", maxHeight:box.height+"px", overflow:"clip",
    })), timing);
    running.push(height);
    for (const {el,from} of parts) {
      const to = el.getBoundingClientRect();
      if (!to.width || !to.height) continue;
      if (!from.width || !from.height) {
        running.push(el.animate([{opacity:0},{opacity:1}],timing));
        continue;
      }
      const dx = from.left + from.width/2 - to.left - to.width/2;
      const dy = from.top - start.top + from.height/2 - (to.top - end.top + to.height/2);
      const sy = from.height / to.height;
      // The gauge and chart SVGs use a centered viewBox. Scale uniformly.
      const sx = el.matches(".visual-sample") ? sy : from.width / to.width;
      running.push(el.animate([
        {transform:`translate(${dx}px,${dy}px) scale(${sx},${sy})`,transformOrigin:"center"},
        {transform:"none",transformOrigin:"center"},
      ],timing));
    }
    for (const el of preview.querySelectorAll(details)) {
      running.push(el.animate([{opacity:0},{opacity:0,offset:.32},{opacity:1}], {duration}));
    }
    height.onfinish = () => {
      if (running.includes(height)) stop();
    };
  });
  observer.observe(marker);
  return () => { observer.disconnect(); stop(); };
}
