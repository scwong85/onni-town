import { describe, expect, it } from 'vitest';
import { migrate } from '../src/save/migrate';
import { freshSave, type PlayerSave } from '../src/save/types';
import { buyCosmeticWithPostStamps, clearSlot, equipCosmetic, lookOf, outfitOf, setPetCoat, tryOnLook } from '../src/save/save';

describe('UX PR 5: outfits per courier and pet coats (save v13)', () => {
  it('a v12 save gains empty outfits and coats; everyone still wears the shared outfit', () => {
    const v12 = { ...freshSave(), version: 12, cosmetics: { owned: ['hat_beret'], equipped: { hat: 'hat_beret' } }, pets: { owned: ['cat'], along: ['cat'] } };
    const s = migrate(v12);
    expect(s.version).toBe(13);
    expect(s.cosmetics.outfits).toEqual({});
    expect(s.pets.coats).toEqual({});
    expect(lookOf(s, 'wilma')).toEqual({ hat: 'hat_beret' });
    expect(lookOf(s)).toEqual({ hat: 'hat_beret' });
  });

  it('a courier gets their own outfit the first time something is worn for them; the others keep the shared one', () => {
    let s: PlayerSave = { ...freshSave(), cosmetics: { owned: ['hat_beret', 'hat_sailor'], equipped: { hat: 'hat_beret' }, outfits: {} } };
    s = equipCosmetic(s, 'hat_sailor', 'kai')!;
    expect(lookOf(s, 'kai')).toEqual({ hat: 'hat_sailor' });
    expect(lookOf(s, 'wilma')).toEqual({ hat: 'hat_beret' });
    expect(lookOf(s)).toEqual({ hat: 'hat_beret' });
    // Wearing it again takes it off Kai only.
    s = equipCosmetic(s, 'hat_sailor', 'kai')!;
    expect(lookOf(s, 'kai')).toEqual({});
    expect(outfitOf(s, 'kai')).toEqual({});
    expect(lookOf(s, 'ronja')).toEqual({ hat: 'hat_beret' });
    // Clearing a slot on the shared outfit.
    expect(lookOf(clearSlot(s, 'hat'), 'ronja')).toEqual({});
  });

  it('buying with post stamps wears it on the courier it was bought for', () => {
    const s = { ...freshSave(), meta: { ...freshSave().meta, postStamps: 99 } };
    const b = buyCosmeticWithPostStamps(s, 'hat_sailor', 'siri')!;
    expect(b.cosmetics.owned).toContain('hat_sailor');
    expect(lookOf(b, 'siri').hat).toBe('hat_sailor');
    expect(lookOf(b, 'bruno').hat).toBeUndefined();
  });

  it('a chosen pet coat rides in the look; an unknown coat or kind is refused, and a broken one is dropped on load', () => {
    const s = setPetCoat(freshSave(), 'cat', 'Calico')!;
    expect(lookOf(s).coat_cat).toBe('Calico');
    expect(setPetCoat(s, 'cat', 'Purple')).toBeNull();
    expect(setPetCoat(s, 'dragon', 'Red')).toBeNull();
    const m = migrate({ ...s, pets: { ...s.pets, coats: { cat: 'Calico', goat: 'Plaid', dragon: 'Red' } }, cosmetics: { ...s.cosmetics, outfits: { kai: { hat: 'hat_beret' }, nobody: { hat: 'x' } } } });
    expect(m.pets.coats).toEqual({ cat: 'Calico' });
    expect(Object.keys(m.cosmetics.outfits)).toEqual(['kai']);
  });

  it('try-on swaps one slot, owned or not, and changes nothing in the save', () => {
    const s: PlayerSave = { ...freshSave(), cosmetics: { owned: ['hat_beret'], equipped: { hat: 'hat_beret' }, outfits: {} } };
    expect(tryOnLook(s, 'kai', 'hat', 'hat_sailor')).toEqual({ hat: 'hat_sailor' });
    expect(tryOnLook(s, 'kai', 'outfit', 'coat_mint')).toEqual({ hat: 'hat_beret', outfit: 'coat_mint' });
    expect(tryOnLook(s, 'kai', 'hat', null)).toEqual({});
    // A cosmetic from another slot is not tried on there.
    expect(tryOnLook(s, 'kai', 'satchel', 'hat_sailor')).toEqual({ hat: 'hat_beret' });
    expect(s.cosmetics.owned).toEqual(['hat_beret']);
    expect(lookOf(s, 'kai')).toEqual({ hat: 'hat_beret' });
  });
});
