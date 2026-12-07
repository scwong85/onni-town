# M8 — Depth: plan

Added after M7 at the user's request; not in the original DESIGN.md list. Plan written and implemented in the same session, not reviewed first.

**Done when:** a secret parcel can only be delivered with nobody watching; a solo courier can bring a two-person parcel alone on a cart; a Trainee's day stays in the Harbour, and heart shortcuts and heart Stamps unlock from friendship; a hat bought in the evening is worn the next day and seen by guests.

## Decisions
1. **Secret trait:** delivery is refused (`watched` event, HUD prompt) if another NPC who is out today, or a crowd walker, is within 6 m of the recipient. Crowd walkers become a pure function of time (`sim/crowd.ts`), so the sim and the render agree and the check stays deterministic.
2. **Solo cart:** a solo courier who picks up a two-person parcel loads it on a hand cart: 70 % speed, no jumping or gliding, deliverable alone. Solo days plan one such parcel (`SCALING[1].duo = 1`).
3. **District gating:** each district (Harbour, Old Town, and M9's Hill, Cliffs, Island) has a minimum team rank; closed districts get tall hidden walls at their gates, a rope line and a sign. The team rank is the highest rank among the couriers. Planned parcels only go to open districts.
4. **Heart shortcuts:** 3 hearts with Bram, Eino, Kaisu or Aarne opens a plank, jetty, steps or ladder (data: `unlocks` in `npcs.json`, boxes in `town.json`). The host's save decides them.
5. **Heart Stamps:** seven Stamps that only show up in a courier's personal draft once they have the hearts (`heart: true`); never in the shared offer.
6. **Cosmetics:** an outfitter in the evening sells outfits, hats, satchels, sled paint, umbrellas and a cat pet for Coins (`src/data/cosmetics.json`). The look goes into the profile, then the roster, so guests see it. The pet choice applies to solo days.

## Risks
- Prices and the 6 m watch radius are guesses.
