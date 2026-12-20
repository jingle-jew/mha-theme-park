type Triplet = [number, number, number];

function linear(encoded: number): number {
  return encoded <= .04045 ? encoded / 12.92 : ((encoded + .055) / 1.055) ** 2.4;
}

function srgb(channel: number): number {
  return channel <= .0031308 ? 12.92 * channel : 1.055 * channel ** (1 / 2.4) - .055;
}

export function seedColor(seed: string) {
  const digits = /^#([\da-f]{6}|[\da-f]{3})$/i.exec(seed)?.[1];
  if (!digits) return;
  const full = digits.length === 3 ? [...digits].map((char) => char.repeat(2)).join("") : digits;
  const [r, g, b] = [0, 2, 4].map((index) => linear(parseInt(full.slice(index, index + 2), 16) / 255)) as Triplet;
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b);
  const m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b);
  const s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  const a = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s;
  const bLab = .0259040371 * l + .7827717662 * m - .808675766 * s;
  return { lightness: .2104542553 * l + .793617785 * m - .0040720468 * s, chroma: Math.hypot(a, bLab), hue: Math.atan2(bLab, a) };
}

function fromOklch(lightness: number, chroma: number, hue: number): Triplet {
  const a = chroma * Math.cos(hue);
  const b = chroma * Math.sin(hue);
  const l = (lightness + .3963377774 * a + .2158037573 * b) ** 3;
  const m = (lightness - .1055613458 * a - .0638541728 * b) ** 3;
  const s = (lightness - .0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + .2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s,
    -.0041960863 * l - .7034186147 * m + 1.707614701 * s,
  ];
}

export function hex(lightness: number, chroma: number, hue: number): string {
  let rgb = fromOklch(lightness, chroma, hue);
  if (rgb.some((channel) => channel < 0 || channel > 1)) {
    // Reduce chroma before encoding to preserve hue and lightness at the sRGB boundary.
    let low = 0;
    let high = chroma;
    for (let step = 0; step < 13; step++) {
      const mid = (low + high) / 2;
      if (fromOklch(lightness, mid, hue).every((channel) => channel >= 0 && channel <= 1)) low = mid;
      else high = mid;
    }
    rgb = fromOklch(lightness, low, hue);
  }
  return "#" + rgb.map((channel) => Math.round(255 * srgb(channel)).toString(16).padStart(2, "0")).join("");
}

