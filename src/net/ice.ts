/** Cloudflare's public STUN server; always included. */
export const STUN: RTCIceServer = { urls: 'stun:stun.cloudflare.com:3478' };

type CloudflareIce = { urls: string | string[]; username?: string; credential?: string };

/** Accepts the Cloudflare TURN API shape ({ iceServers: {...} | [...] }) or a bare array/object. */
export function normalizeIceServers(json: unknown): RTCIceServer[] {
  const raw = (json as { iceServers?: unknown } | null)?.iceServers ?? json;
  const list = Array.isArray(raw) ? raw : raw && typeof raw === 'object' ? [raw] : [];
  return (list as CloudflareIce[])
    .filter((s) => s && (typeof s.urls === 'string' || Array.isArray(s.urls)))
    .map((s) => ({ urls: s.urls, username: s.username, credential: s.credential }));
}

/**
 * STUN always; TURN (for strict NATs) when a credentials endpoint is configured. The endpoint is the small
 * Cloudflare Worker in `worker/turn-credentials.js`, which issues short-lived credentials. Any failure falls
 * back to STUN only so a TURN outage never blocks joining.
 */
export async function getIceServers(endpoint: string | undefined = import.meta.env.VITE_TURN_ENDPOINT, timeoutMs = 3000): Promise<RTCIceServer[]> {
  if (!endpoint) return [STUN];
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(endpoint, { method: 'POST', signal: ctl.signal });
    if (!res.ok) return [STUN];
    const turn = normalizeIceServers(await res.json());
    return [STUN, ...turn];
  } catch {
    return [STUN];
  } finally {
    clearTimeout(timer);
  }
}
