/**
 * Screen-text dictionary access (#1176). Japanese is the only locale; an English dictionary is decided after launch.
 * Keys are dot paths into `ja`, derived from its type, so an unknown key is a type error. `{name}` is replaced from `params`.
 */
import { ja } from "./ja";

export type Dictionary = typeof ja;

type LeafPaths<T, P extends string = ""> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : LeafPaths<T[K], `${P}${K}.`>;
}[keyof T & string];

export type MessageKey = LeafPaths<Dictionary>;
export type MessageParams = Readonly<Record<string, string | number>>;

export function t(key: MessageKey, params?: MessageParams): string {
  let node: unknown = ja;
  for (const part of key.split(".")) node = (node as Record<string, unknown>)[part];
  const text = node as string;
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (whole, name: string) =>
    Object.prototype.hasOwnProperty.call(params, name) && params[name] !== undefined ? String(params[name]) : whole,
  );
}

/** Every leaf key with its raw text, for tests that check the dictionary as a whole. */
export function allMessages(): [MessageKey, string][] {
  const out: [MessageKey, string][] = [];
  const walk = (node: unknown, path: string): void => {
    if (typeof node === "string") out.push([path as MessageKey, node]);
    else for (const [k, v] of Object.entries(node as object)) walk(v, path ? `${path}.${k}` : k);
  };
  walk(ja, "");
  return out;
}
