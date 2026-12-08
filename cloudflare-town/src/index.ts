import type { Env } from './types.ts';
import { TOWN_PATHS, defaultTown, townsOf } from './towns.ts';
export { TownDurableObject } from './town-do.ts';

const refuse = (status: number, error: string, headers: Record<string, string> = {}): Response => Response.json({ error }, { status, headers: { 'cache-control': 'no-store', ...headers } });

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/health') {
      return Response.json({ ok: true, service: 'agent-town-worker', defaultTown: defaultTown(env) });
    }

    // /api/town/:slug/* -> one Durable Object per town. A Durable Object exists for good once it has been asked for, so only
    // towns on the list get that far: an unknown name or path is answered here, and creates nothing.
    if (url.pathname.startsWith('/api/')) {
      const match = url.pathname.match(/^\/api\/town\/([a-z0-9-]+)(\/.*)?$/i), slug = match?.[1].toLowerCase() ?? '';
      if (!match || !townsOf(env).includes(slug)) return refuse(404, 'There is no such town.');
      if (request.method !== 'GET' && request.method !== 'HEAD') return refuse(405, 'This town can only be watched. Use GET.', { allow: 'GET, HEAD' });
      if (!TOWN_PATHS.has(match[2] ?? '')) return refuse(404, 'Not found');
      return env.TOWN.get(env.TOWN.idFromName(slug)).fetch(request);
    }

    // Serve static client assets from ./public
    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Agent Town Worker running. Try GET /api/town/kamakura/state', { status: 200 });
  },
};
