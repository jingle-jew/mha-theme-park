/** Let wallpaper show around the sticky preview, but clip rows scrolling under it. */
export function watchPreviewScroll(preview: Element): () => void {
  const layout = preview.parentElement!;
  const main = layout.closest("main")!;
  const viewport = main.closest("ha-top-app-bar-fixed")?.shadowRoot ?? main;
  const update = () => {
    const settings = layout.querySelector<HTMLElement>(":scope > .settings-column");
    if (!settings) return;
    const overlap = preview.getBoundingClientRect().bottom - settings.getBoundingClientRect().top;
    settings.style.clipPath = overlap > 0 ? `inset(${Math.ceil(overlap)}px -100vw -100vh)` : "";
  };
  const resize = new ResizeObserver(update);
  resize.observe(preview);
  resize.observe(layout);
  viewport.addEventListener("scroll", update, { capture: true, passive: true });
  return () => {
    viewport.removeEventListener("scroll", update, true);
    resize.disconnect();
    layout.querySelector<HTMLElement>(":scope > .settings-column")?.style.removeProperty("clip-path");
  };
}
