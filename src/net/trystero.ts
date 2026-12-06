import { joinRoom } from 'trystero';
import { getIceServers } from './ice';
import type { PeerId, Transport } from './transport';

export const APP_ID = 'onni-town-v1';

const toArrayBuffer = (d: unknown): ArrayBuffer | null => {
  if (d instanceof ArrayBuffer) return d;
  if (ArrayBuffer.isView(d)) return d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) as ArrayBuffer;
  return null;
};

/**
 * Real transport: Trystero (Nostr signalling) + WebRTC data channels. Trystero 0.27 gives one reliable,
 * ordered channel per peer, so both message kinds currently travel on it; the protocol tolerates loss and
 * reordering so a truly unreliable channel can replace it here later without touching the game code.
 */
export async function createTrysteroTransport(roomId: string): Promise<Transport> {
  const iceServers = await getIceServers();
  const room = joinRoom({ appId: APP_ID, rtcConfig: { iceServers }, maxUsers: 4 }, roomId);
  const self = await room.getSelf();

  const rel = room.makeAction('rel');
  const unrel = room.makeAction('unr');

  let joinCb: ((id: PeerId) => void) | undefined;
  let leaveCb: ((id: PeerId) => void) | undefined;
  let relCb: ((from: PeerId, msg: unknown) => void) | undefined;
  let unrelCb: ((from: PeerId, data: ArrayBuffer) => void) | undefined;
  let closed = false;

  room.onPeerJoin((c) => joinCb?.(c.peerId), { replay: true });
  room.onPeerLeave((c) => leaveCb?.(c.peerId));
  rel.onMessage((data, ctx) => relCb?.(ctx.peerId, typeof data === 'string' ? JSON.parse(data) : data));
  unrel.onMessage((data, ctx) => {
    const buf = toArrayBuffer(data);
    if (buf) unrelCb?.(ctx.peerId, buf);
  });

  return {
    selfId: self.peerId,
    onPeerJoin: (cb) => { joinCb = cb; },
    onPeerLeave: (cb) => { leaveCb = cb; },
    onReliable: (cb) => { relCb = cb; },
    onUnreliable: (cb) => { unrelCb = cb; },
    sendReliable: (to, msg) => { if (!closed) void rel.send(JSON.stringify(msg), { target: to }).catch(() => {}); },
    sendUnreliable: (to, data) => { if (!closed) void unrel.send(data, { target: to }).catch(() => {}); },
    close: () => { closed = true; void room.leave(); },
  };
}
