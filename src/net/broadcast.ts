import type { PeerId, Transport } from './transport';

const BEAT_MS = 500;
/**
 * Silence before a peer counts as gone. Generous: a page on a slow CI runner can block its main thread for
 * seconds while loading the town or compiling shaders. Pages that close send 'bye' and leave at once.
 */
const TIMEOUT_MS = 10_000;

type Wire =
  | { k: 'hi'; from: PeerId }
  | { k: 'hi-ack'; from: PeerId; to: PeerId }
  | { k: 'bye'; from: PeerId }
  | { k: 'beat'; from: PeerId }
  | { k: 'r'; from: PeerId; to: PeerId | null; payload: unknown }
  | { k: 'u'; from: PeerId; to: PeerId | null; payload: ArrayBuffer };

/**
 * Same-browser transport over BroadcastChannel, with simulated one-way latency. Used only to test the
 * full game between two real pages (Playwright) without relays or STUN. Not shipped in production builds.
 */
export function createBroadcastTransport(room: string, opts: { latencyMs?: number; jitterMs?: number } = {}): Transport {
  const id: PeerId = `bc-${Math.random().toString(36).slice(2, 10)}`;
  const chan = new BroadcastChannel(`onni-${room}`);
  const peers = new Map<PeerId, number>(); // id -> last heard (ms)
  let joinCb: ((id: PeerId) => void) | undefined;
  let leaveCb: ((id: PeerId) => void) | undefined;
  let relCb: ((from: PeerId, msg: unknown) => void) | undefined;
  let unrelCb: ((from: PeerId, data: ArrayBuffer) => void) | undefined;
  let closed = false;
  const latency = opts.latencyMs ?? 0;
  const jitter = opts.jitterMs ?? 0;
  const waiting = new Map<PeerId, { at: number; due: (() => void)[] }>();

  const post = (m: Wire) => { if (!closed) chan.postMessage(m); };
  const seen = (from: PeerId) => {
    if (!peers.has(from)) { peers.set(from, performance.now()); joinCb?.(from); } else peers.set(from, performance.now());
  };
  const later = (from: PeerId, fn: () => void) => {
    let q = waiting.get(from);
    if (!q) waiting.set(from, (q = { at: 0, due: [] }));
    q.at = Math.max(performance.now() + latency + (Math.random() * 2 - 1) * jitter, q.at);
    q.due.push(fn);
    // In order, like the real channel: two timers due in the same millisecond may fire either way round, so each one
    // takes the message that has waited longest (a guest that heard "start" before "welcome" never left the lobby).
    setTimeout(() => q.due.shift()?.(), Math.max(0, q.at - performance.now()));
  };

  chan.onmessage = (ev: MessageEvent<Wire>) => {
    const m = ev.data;
    if (closed || m.from === id) return;
    if (m.k === 'hi') { seen(m.from); post({ k: 'hi-ack', from: id, to: m.from }); return; }
    if (m.k === 'hi-ack') { if (m.to === id) seen(m.from); return; }
    if (m.k === 'bye') { if (peers.delete(m.from)) leaveCb?.(m.from); return; }
    if (m.k === 'beat') { seen(m.from); return; }
    if (m.to !== null && m.to !== id) return;
    seen(m.from);
    if (m.k === 'r') later(m.from, () => relCb?.(m.from, m.payload));
    else later(m.from, () => unrelCb?.(m.from, m.payload));
  };

  const beat = setInterval(() => {
    post({ k: 'beat', from: id });
    const now = performance.now();
    for (const [p, t] of peers) if (now - t > TIMEOUT_MS) { peers.delete(p); leaveCb?.(p); }
  }, BEAT_MS);
  setTimeout(() => post({ k: 'hi', from: id }), 0);
  const bye = () => post({ k: 'bye', from: id });
  addEventListener('pagehide', bye);

  return {
    selfId: id,
    onPeerJoin: (cb) => { joinCb = cb; for (const p of peers.keys()) cb(p); },
    onPeerLeave: (cb) => { leaveCb = cb; },
    onReliable: (cb) => { relCb = cb; },
    onUnreliable: (cb) => { unrelCb = cb; },
    sendReliable: (to, payload) => post({ k: 'r', from: id, to, payload }),
    sendUnreliable: (to, payload) => post({ k: 'u', from: id, to, payload }),
    close: () => { bye(); closed = true; clearInterval(beat); chan.close(); removeEventListener('pagehide', bye); },
  };
}
