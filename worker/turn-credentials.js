// Cloudflare Worker: issues short-lived TURN credentials for Onni town.
//
// Deploy (not done by the repo's CI):
//   1. In the Cloudflare dashboard create a TURN key (Realtime -> TURN) and note its key id and API token.
//   2. `wrangler deploy worker/turn-credentials.js --name onni-turn`
//   3. `wrangler secret put TURN_KEY_ID` and `wrangler secret put TURN_API_TOKEN`
//   4. Set ALLOWED_ORIGIN (e.g. https://<user>.github.io) as a plain variable.
//   5. Build the game with VITE_TURN_ENDPOINT=https://onni-turn.<account>.workers.dev
//
// Credentials expire after one hour. The page fetches them once per room join; if this endpoint is down the
// game falls back to STUN only (see src/net/ice.ts).

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const allowed = env.ALLOWED_ORIGIN || '*';
    const cors = {
      'Access-Control-Allow-Origin': allowed === '*' || origin === allowed ? (allowed === '*' ? '*' : origin) : 'null',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.method !== 'POST') return new Response('method not allowed', { status: 405, headers: cors });

    const res = await fetch(
      `https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.TURN_API_TOKEN}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ttl: 3600 }),
      },
    );
    if (!res.ok) return new Response('turn credentials unavailable', { status: 502, headers: cors });
    return new Response(await res.text(), { status: 200, headers: { ...cors, 'Content-Type': 'application/json' } });
  },
};
