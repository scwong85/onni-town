import type { Transport } from './transport';

export interface TransportOptions { net?: string | null; latencyMs?: number; jitterMs?: number }

/** Real Trystero transport by default; a BroadcastChannel test transport only in E2E builds (`?net=bc`). */
export async function createTransport(room: string, opts: TransportOptions = {}): Promise<Transport> {
  if (import.meta.env.VITE_E2E && opts.net === 'bc') {
    const { createBroadcastTransport } = await import('./broadcast');
    return createBroadcastTransport(room, { latencyMs: opts.latencyMs, jitterMs: opts.jitterMs });
  }
  const { createTrysteroTransport } = await import('./trystero');
  return createTrysteroTransport(room);
}
