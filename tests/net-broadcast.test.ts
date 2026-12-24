import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createBroadcastTransport } from '../src/net/broadcast';

beforeEach(() => { vi.stubGlobal('addEventListener', () => {}); vi.stubGlobal('removeEventListener', () => {}); });
afterEach(() => vi.unstubAllGlobals());

it('the test transport keeps messages in order, however the delays fall', async () => {
  const a = createBroadcastTransport('order'), b = createBroadcastTransport('order', { latencyMs: 20, jitterMs: 15 });
  const got: number[] = [];
  b.onReliable((_, m) => got.push(m as number));
  // Bursts that arrive while the page is busy: many timers fall due in the same millisecond.
  for (let k = 0; k < 20; k++) {
    for (let i = 0; i < 50; i++) a.sendReliable(b.selfId, k * 50 + i);
    await new Promise((r) => setTimeout(r, 7));
  }
  await vi.waitFor(() => expect(got.length).toBe(1000), { timeout: 5000 });
  a.close(); b.close();
  expect(got).toEqual([...got].sort((x, y) => x - y));
});
