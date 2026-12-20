import { describe, expect, it } from 'vitest';
import { promptKey } from '../src/ui/promptkey';

describe('play test after M29 step 5: a phone prompt swiped away', () => {
  it('keeps the same key while only its status lines change', () => {
    // The same set-down prompt with the Dispatch board jobs changing under it: no action, the same hands.
    expect(promptKey(null, undefined)).toBe(promptKey(null, undefined));
    expect(promptKey(null, { uid: 4 })).toBe(promptKey(undefined, { uid: 4 }));
  });
  it('changes key when there is something new to do', () => {
    const idle = promptKey(null, undefined);
    expect(promptKey({ kind: 'pickup', parcel: { uid: 3 } }, undefined)).not.toBe(idle);
    expect(promptKey({ kind: 'talk', npcId: 'kaisu_knit' }, undefined)).not.toBe(promptKey({ kind: 'talk', npcId: 'tove_skier' }, undefined));
    expect(promptKey({ kind: 'shop', shopId: 'a' }, undefined)).not.toBe(promptKey({ kind: 'travel', to: 'a' }, undefined));
    expect(promptKey(null, { uid: 1 })).not.toBe(promptKey(null, { uid: 2 }));
  });
});
