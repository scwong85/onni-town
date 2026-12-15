import { describe, expect, it } from 'vitest';
import { dueStep, fill, type GuideCtx } from '../src/ui/guideflow';

const base: GuideCtx = { act: null, held: false, sendable: false, throwable: false, recipientDist: null, canJump: true, canDash: true, delivered: 0, recipient: 'Marta' };
const seen = (...ids: string[]) => new Set(ids);

describe('F3 guided steps: which step is due', () => {
  it('walks a new courier through move, pickup, follow, hand over', () => {
    expect(dueStep(base, seen())).toBe('move');
    expect(dueStep({ ...base, act: 'pickup' }, seen('move'))).toBe('pickup');
    expect(dueStep({ ...base, held: true, recipientDist: 60 }, seen('move', 'pickup'))).toBe('follow');
    expect(dueStep({ ...base, held: true, act: 'deliver', recipientDist: 2 }, seen('move', 'pickup', 'follow'))).toBe('handover');
  });
  it('offers the throw once the recipient is near and the parcel can be thrown; a pet courier gets send', () => {
    const near = { ...base, held: true, throwable: true, recipientDist: 9 };
    expect(dueStep(near, seen('move', 'pickup', 'follow'))).toBe('throw');
    expect(dueStep({ ...base, sendable: true }, seen('move'))).toBe('send');
    expect(dueStep({ ...near, throwable: false }, seen('move', 'pickup', 'follow'))).toBeNull();
  });
  it('shows each step once, and jump then dash only after a first delivery', () => {
    expect(dueStep({ ...base, act: 'pickup' }, seen('pickup', 'move'))).toBeNull();
    const after = { ...base, delivered: 1 };
    expect(dueStep(after, seen('move'))).toBe('jump');
    expect(dueStep(after, seen('move', 'jump'))).toBe('dash');
    expect(dueStep({ ...after, canDash: false }, seen('move', 'jump'))).toBeNull();
    expect(dueStep(after, seen('move', 'jump', 'dash'))).toBeNull();
  });
  it('fills the words of a step', () => {
    expect(fill('Take it to {recipient}.', { recipient: 'Marta' })).toBe('Take it to Marta.');
  });
});
