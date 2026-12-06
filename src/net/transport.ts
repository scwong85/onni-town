export type PeerId = string;

/**
 * Minimal peer-to-peer transport. Implementations: Trystero (real), loopback (tests), BroadcastChannel
 * (browser E2E). Reliable messages are JSON-serialisable objects; unreliable messages are binary packets
 * that may be dropped or reordered (Trystero currently delivers them reliably and in order).
 */
export interface Transport {
  readonly selfId: PeerId;
  onPeerJoin(cb: (id: PeerId) => void): void;
  onPeerLeave(cb: (id: PeerId) => void): void;
  onReliable(cb: (from: PeerId, msg: unknown) => void): void;
  onUnreliable(cb: (from: PeerId, data: ArrayBuffer) => void): void;
  /** `to = null` sends to every connected peer. */
  sendReliable(to: PeerId | null, msg: unknown): void;
  sendUnreliable(to: PeerId | null, data: ArrayBuffer): void;
  close(): void;
}
