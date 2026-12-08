import type { Env } from './types.ts';

/** The towns that exist: DEFAULT_TOWN and, if set, the comma-separated list in TOWNS. Any other name is a 404, not a new town. */
export const defaultTown = (env: Env): string => (env.DEFAULT_TOWN || 'kamakura').trim().toLowerCase();
export function townsOf(env: Env): string[] {
  const list = [defaultTown(env), ...(env.TOWNS ?? '').split(/[\s,]+/)].map(s => s.trim().toLowerCase()).filter(s => /^[a-z0-9-]{1,40}$/.test(s));
  return [...new Set(list)];
}
/** What a town answers. Everything else below /api/town/<slug> is refused before a Durable Object is touched. */
export const TOWN_PATHS: ReadonlySet<string> = new Set(['', '/', '/state', '/plan', '/ws', '/chronicle']);
