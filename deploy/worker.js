/**
 * The hosting Worker for Terra Nova (Freebuff Sites).
 *
 * The game is a static Vite build: every route is served from the asset bundle, and the service worker
 * (`dist/sw.js`) handles offline play in the browser. A path with no file extension falls back to the
 * game's single page so a stray deep link still opens the title screen.
 */
export default {
  async fetch(request, env) {
    const response = await env.ASSETS.fetch(request);
    if (response.status === 404 && request.method === 'GET') {
      const url = new URL(request.url);
      if (!url.pathname.includes('.')) {
        return env.ASSETS.fetch(new Request(new URL('/', url), request));
      }
    }
    return response;
  },
};
