const MAX_JSON_CHARS = 6_000;
const ARRAY_KEYS = new Set([
  'animals',
  'vaccinations',
  'activities',
  'deaths',
  'breedings',
  'pregnant',
  'complications',
  'employees',
  'transactions',
  'reports',
  'heaviest',
  'corrals',
  'weighings',
  'byCategory',
  'totals',
]);

const DEFAULT_SLICE = 20;
const MAX_DEPTH = 2;

/** Reduce payloads grandes antes de enviarlos a Gemini (conserva totalCount en el objeto). */
export function compactToolPayload(payload: unknown): unknown {
  if (payload === null || typeof payload !== 'object') return payload;

  const trimmed = trimNode(payload as Record<string, unknown>, 0, DEFAULT_SLICE);
  let json = JSON.stringify(trimmed);
  if (json.length <= MAX_JSON_CHARS) return trimmed;

  const aggressive = trimNode(payload as Record<string, unknown>, 0, 10);
  json = JSON.stringify(aggressive);
  if (json.length <= MAX_JSON_CHARS) return aggressive;

  return {
    error: 'Resultado demasiado grande para el asistente',
    hint: 'Acotá la consulta (animal, corral, fechas) o pedí un resumen más específico.',
    preview: json.slice(0, 500),
  };
}

function trimNode(
  value: Record<string, unknown>,
  depth: number,
  maxItems: number,
): Record<string, unknown> {
  const out: Record<string, unknown> = { ...value };

  for (const [key, raw] of Object.entries(out)) {
    if (Array.isArray(raw) && ARRAY_KEYS.has(key) && raw.length > maxItems) {
      out[key] = raw.slice(0, maxItems);
      out[`${key}Total`] = raw.length;
      out[`${key}Truncated`] = true;
      continue;
    }
    if (depth < MAX_DEPTH && raw && typeof raw === 'object' && !Array.isArray(raw)) {
      out[key] = trimNode(raw as Record<string, unknown>, depth + 1, maxItems);
    }
  }

  return out;
}