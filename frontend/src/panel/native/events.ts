// HA components are controlled elements, with differing event contracts.
// A real HA interaction may produce an event whose isTrusted is false.
export type Decoder<T> = (value: unknown) => T | undefined;
export const stringValue: Decoder<string> = value => typeof value === "string" ? value : undefined;
export const booleanValue: Decoder<boolean> = value => typeof value === "boolean" ? value : undefined;
export const numberValue: Decoder<number> = value => typeof value === "number" && Number.isFinite(value) ? value : undefined;
export const rgbValue: Decoder<[number, number, number]> = value =>
  Array.isArray(value) && value.length === 3 && value.every(v => Number.isInteger(v) && v >= 0 && v <= 255)
    ? [value[0], value[1], value[2]] : undefined;

export function sameValue(a: unknown, b: unknown): boolean {
  return Object.is(a, b) || (Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => Object.is(v, b[i])));
}

export function detailValue(event: Event): unknown {
  const detail = (event as CustomEvent<unknown>).detail;
  return detail && typeof detail === "object" && "value" in detail ? detail.value : undefined;
}
export function fieldValue(event: Event): unknown {
  return (event.currentTarget as (EventTarget & { value?: unknown }) | null)?.value;
}
/** The nested native input can emit before ha-input synchronizes its value.
 * Read the edited text from the event path, falling back to the public host. */
export function textFieldValue(event: Event): unknown {
  for (const target of event.composedPath?.() ?? []) {
    if (target === event.currentTarget) break;
    const field = target as EventTarget & { localName?: string; value?: unknown };
    if ((field.localName === "input" || field.localName === "wa-input") && typeof field.value === "string") return field.value;
  }
  return fieldValue(event);
}
export function checkedValue(event: Event): unknown {
  return (event.currentTarget as (EventTarget & { checked?: unknown }) | null)?.checked;
}

/** Ignore invalid, unchanged and duplicate values in a render. Never persist. */
export function valueHandler<T>(current: T, decode: Decoder<T>, read: (event: Event) => unknown, changed: (value: T) => void, disabled = false): (event: Event) => void {
  let last = current;
  return event => {
    if (disabled) return;
    const next = decode(read(event));
    if (next === undefined || sameValue(next, last)) return;
    changed(next);
    last = next;
  };
}
