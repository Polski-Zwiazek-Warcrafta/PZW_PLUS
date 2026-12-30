import { healthSchema } from '@pzw/shared';

export async function get<T>(path: string, schema: { parse: (value: unknown) => T }): Promise<T> {
  const response = await fetch('/api/' + path, { signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error('HTTP ' + response.status);
  return schema.parse(await response.json());
}

export function health() {
  return get('health', healthSchema);
}
