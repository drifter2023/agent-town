import type { Env } from './types.ts';
export { TownDurableObject } from './town-do.ts';

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/health') {
      return Response.json({ ok: true, service: 'agent-town-worker', defaultTown: env.DEFAULT_TOWN || 'kamakura' });
    }

    // Route /api/town/:slug/* -> 1 isolated Durable Object per town slug
    const match = url.pathname.match(/^\/api\/town\/([a-z0-9-]+)(\/.*)?$/i);
    if (match) {
      const slug = match[1].toLowerCase();
      const id = env.TOWN.idFromName(slug);
      const stub = env.TOWN.get(id);
      return stub.fetch(request);
    }

    // Serve static client assets from ./public
    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Agent Town Worker running. Try GET /api/town/kamakura/state', { status: 200 });
  },
};
