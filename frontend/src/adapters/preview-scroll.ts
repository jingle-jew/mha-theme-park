/** Mask each card directly. A clip or mask on the column would isolate its
 * descendants from the wallpaper that their backdrop filters need to sample. */
export function watchPreviewScroll(preview: Element): () => void {
  const layout = preview.parentElement!;
  const main = layout.closest("main")!;
  const viewport = main.closest("ha-top-app-bar-fixed")?.shadowRoot ?? main;
  // Let the browser sample the scroll position directly. Only resize events
  // (including the compact transition) can change the preview's height.
  if (CSS.supports("animation-timeline: view(block 0px 0px)") &&
      CSS.supports("animation-range: exit-crossing -28px exit-crossing 100%")) {
    const resize = new ResizeObserver(([entry]) => {
      const height = entry?.borderBoxSize[0]?.blockSize ?? preview.getBoundingClientRect().height;
      layout.style.setProperty("--preview-edge", height + "px");
    });
    resize.observe(preview, {box:"border-box"});
    return () => {
      resize.disconnect();
      layout.style.removeProperty("--preview-edge");
    };
  }
  const surfaces = () => layout.querySelectorAll<HTMLElement>(
    ":scope > .settings-column > .module-section > *, :scope > .settings-column > .mha-module-actions",
  );
  const clear = (el: HTMLElement) => {
    el.style.removeProperty("clip-path");
    el.style.removeProperty("mask-image");
  };
  const update = () => {
    const bottom = preview.getBoundingClientRect().bottom;
    // Read all positions before changing styles during a scroll frame.
    const cards = Array.from(surfaces(), el => ({el, rect: el.getBoundingClientRect()}));
    const fade = Math.min(28, 2 * (bottom - (cards[0]?.rect.top ?? bottom)));
    for (const {el, rect} of cards) {
      const edge = Math.ceil(bottom - rect.top);
      if (fade <= 0 || edge <= -fade) {
        clear(el);
      } else if (edge >= rect.height) {
        el.style.clipPath = "inset(100% 0 0)";
        el.style.removeProperty("mask-image");
      } else {
        // A mask alone leaves invisible controls clickable.
        el.style.clipPath = `inset(${edge}px -100vw -100vh)`;
        el.style.maskImage = `linear-gradient(transparent ${edge}px,
          rgba(0,0,0,.16) ${edge + fade * .25}px, rgba(0,0,0,.84) ${edge + fade * .75}px,
          black ${edge + fade}px)`;
      }
    }
  };
  const resize = new ResizeObserver(update);
  resize.observe(preview);
  resize.observe(layout);
  viewport.addEventListener("scroll", update, { capture: true, passive: true });
  return () => {
    viewport.removeEventListener("scroll", update, true);
    resize.disconnect();
    surfaces().forEach(clear);
  };
}
