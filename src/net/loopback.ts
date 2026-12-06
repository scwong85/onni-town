import { mulberry32 } from '../sim/rng';
import type { PeerId, Transport } from './transport';

/** Manual clock so network tests are deterministic and fast. */
export class VirtualClock {
  now = 0;
  private seq = 0;
  private timers: { at: number; seq: number; fn: () => void }[] = [];

  schedule(delayMs: number, fn: () => void): void {
    this.timers.push({ at: this.now + Math.max(0, delayMs), seq: this.seq++, fn });
  }

  advance(ms: number): void {
    const target = this.now + ms;
    for (;;) {
      let best = -1;
      for (let i = 0; i < this.timers.length; i++) {
        const t = this.timers[i]!;
        if (t.at <= target && (best === -1 || t.at < this.timers[best]!.at || (t.at === this.timers[best]!.at && t.seq < this.timers[best]!.seq))) best = i;
      }
      if (best === -1) break;
      const [t] = this.timers.splice(best, 1);
      this.now = Math.max(this.now, t!.at);
      t!.fn();
    }
    this.now = target;
  }
}

export interface LinkOptions {
  /** One-way latency in ms. */
  latencyMs: number;
  jitterMs?: number;
  /** Packet loss probability on the unreliable channel. */
  loss?: number;
  /** Deliver unreliable packets in order and without loss (what Trystero's single channel does). */
  orderedUnreliable?: boolean;
  seed?: number;
}

/** In-memory network with latency, jitter and loss on a virtual clock. */
export class LoopbackNetwork {
  private peers = new Map<PeerId, LoopbackTransport>();
  private rng: () => number;
  private lastReliable = new Map<string, number>();
  private lastUnreliable = new Map<string, number>();

  constructor(readonly clock: VirtualClock, readonly opts: LinkOptions) {
    this.rng = mulberry32(opts.seed ?? 1);
  }

  join(id: PeerId): Transport {
    const t = new LoopbackTransport(id, this);
    for (const other of this.peers.values()) {
      this.clock.schedule(this.opts.latencyMs, () => { other.peerJoin?.(id); });
      this.clock.schedule(this.opts.latencyMs, () => { t.peerJoin?.(other.selfId); });
    }
    this.peers.set(id, t);
    return t;
  }

  /** @internal */
  deliver(from: PeerId, to: PeerId | null, kind: 'r' | 'u', payload: unknown): void {
    for (const peer of this.peers.values()) {
      if (peer.selfId === from || (to !== null && peer.selfId !== to) || peer.closed) continue;
      const key = `${from}>${peer.selfId}`;
      const jitter = (this.rng() * 2 - 1) * (this.opts.jitterMs ?? 0);
      let at = this.clock.now + Math.max(0, this.opts.latencyMs + jitter);
      if (kind === 'u' && !this.opts.orderedUnreliable && this.rng() < (this.opts.loss ?? 0)) continue;
      const ordered = kind === 'r' || this.opts.orderedUnreliable;
      if (ordered) {
        const map = kind === 'r' ? this.lastReliable : this.lastUnreliable;
        at = Math.max(at, map.get(key) ?? 0);
        map.set(key, at);
      }
      const data = kind === 'u' ? (payload as ArrayBuffer).slice(0) : JSON.parse(JSON.stringify(payload));
      this.clock.schedule(at - this.clock.now, () => {
        if (peer.closed) return;
        if (kind === 'r') peer.reliable?.(from, data); else peer.unreliable?.(from, data as ArrayBuffer);
      });
    }
  }

  /** @internal */
  leave(id: PeerId): void {
    this.peers.delete(id);
    for (const other of this.peers.values()) this.clock.schedule(this.opts.latencyMs, () => other.peerLeave?.(id));
  }
}

class LoopbackTransport implements Transport {
  closed = false;
  peerJoin?: (id: PeerId) => void;
  peerLeave?: (id: PeerId) => void;
  reliable?: (from: PeerId, msg: unknown) => void;
  unreliable?: (from: PeerId, data: ArrayBuffer) => void;
  constructor(readonly selfId: PeerId, private net: LoopbackNetwork) {}
  onPeerJoin(cb: (id: PeerId) => void) { this.peerJoin = cb; }
  onPeerLeave(cb: (id: PeerId) => void) { this.peerLeave = cb; }
  onReliable(cb: (from: PeerId, msg: unknown) => void) { this.reliable = cb; }
  onUnreliable(cb: (from: PeerId, data: ArrayBuffer) => void) { this.unreliable = cb; }
  sendReliable(to: PeerId | null, msg: unknown) { if (!this.closed) this.net.deliver(this.selfId, to, 'r', msg); }
  sendUnreliable(to: PeerId | null, data: ArrayBuffer) { if (!this.closed) this.net.deliver(this.selfId, to, 'u', data); }
  close() { if (this.closed) return; this.closed = true; this.net.leave(this.selfId); }
}
