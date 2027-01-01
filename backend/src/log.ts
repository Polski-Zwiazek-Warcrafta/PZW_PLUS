import { Schema, model } from 'mongoose';

export type ErrorSource = 'api' | 'server' | 'twitch' | 'youtube';
type Place = { method: string; path: string };

const keepFor = 90 * 24 * 60 * 60;
// A lasting outage repeats the same error every few seconds. One entry per ten minutes is enough.
const quietFor = 10 * 60_000;
const recent = new Map<string, number>();
let indexed = false;

const errorSchema = new Schema(
  {
    source: { type: String, required: true },
    message: { type: String, required: true },
    stack: String,
    method: String,
    path: String,
  },
  { timestamps: { createdAt: true, updatedAt: false }, strict: 'throw' },
);
errorSchema.index({ createdAt: 1 }, { expireAfterSeconds: keepFor });

export const ErrorLog = model('ErrorLog', errorSchema, 'errors');

function mask(text: string) {
  return text
    .replace(/(\w+:\/\/)[^\s/@]+@/g, '$1***@')
    .replace(/Bearer\s+\S+/gi, 'Bearer ***')
    .replace(/AIza[\w-]+/g, '***')
    .replace(/pzw_session=[\w-]+/g, 'pzw_session=***');
}

/**
 * Saves an error in the "errors" collection for 90 days. Request bodies, query strings, cookies and
 * headers are never saved. A failure of the log itself must not break anything else.
 */
export async function logError(source: ErrorSource, error: unknown, place?: Place) {
  const message = mask(error instanceof Error ? error.message || error.name : String(error));
  console.error('[' + source + '] ' + message.slice(0, 500));
  const key = [source, message, place?.method, place?.path].join(' ');
  const now = Date.now();
  for (const [old, until] of recent) if (until <= now) recent.delete(old);
  if (recent.has(key)) return;
  recent.set(key, now + quietFor);
  try {
    if (!indexed) await ErrorLog.createIndexes();
    indexed = true;
    await ErrorLog.create({
      source,
      message: message.slice(0, 500),
      ...(error instanceof Error && error.stack ? { stack: mask(error.stack).slice(0, 4000) } : {}),
      ...place,
    });
  } catch {
    recent.delete(key);
    console.error('Nie udało się zapisać błędu w bazie');
  }
}
