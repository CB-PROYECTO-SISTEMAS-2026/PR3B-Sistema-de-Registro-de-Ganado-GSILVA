import catalog from "./messages/catalog.json";

// Source phrases keep call sites readable; ICU-safe message IDs are derived once.
// A new UI phrase needs only one Spanish → English entry in catalog.json.
export const messageKeys: Record<string, string> = {};
export const es: Record<string, string> = {};
export const en: Record<string, string> = {};
for (const [index, [spanish, english]] of Object.entries(catalog).entries()) {
  const key = `m${index}`;
  messageKeys[spanish] = key;
  es[key] = spanish;
  en[key] = english;
}
