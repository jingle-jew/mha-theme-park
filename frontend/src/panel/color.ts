// Resolve native theme colors for display without creating a preference override.
export function displayColor(value: string): string | undefined {
  const color = value.trim();
  const digits = color.match(/^#([a-f0-9]{3}|[a-f0-9]{4}|[a-f0-9]{6}|[a-f0-9]{8})$/i)?.[1];
  if (digits) return "#" + (digits.length < 5 ? [...digits].map((digit) => digit.repeat(2)).join("") : digits).toLowerCase();
  if (!color || !CSS.supports("color", color)) return undefined;
  const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!context) return undefined;
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const channels = [...context.getImageData(0, 0, 1, 1).data];
  const hex = channels.map((channel) => channel.toString(16).padStart(2, "0"));
  return "#" + hex.slice(0, channels[3] === 255 ? 3 : 4).join("");
}
