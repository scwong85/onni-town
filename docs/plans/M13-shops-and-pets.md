# M13 — Shops and pets: plan

From the agreed roadmap (`roadmap-enrichment.md`): walk-in shops during the day, gear that adds to rank moves, no pet for new couriers (existing saves keep the seal pup), and a pet per courier in co-op.

## Shops in town

Three counters, in `src/data/shops.json` (a stall with a floating sign; solid like any prop):

| Shop | Where | Sells |
|---|---|---|
| The outfitter | Harbour, west of the square | Cosmetics (coats, hats, satchels, umbrellas, sled paint), a few new ones |
| Courier supply | Harbour, by the post office | Gear (below); more stock at higher ranks |
| The pet shop | Old Town (opens with Old Town at rank 2) | Pets (below) |

- Interact at a counter (when there is nothing else to do there) opens the shop panel. The game keeps running, like a chat; walking away, G / B or Esc closes it.
- Shopping spends banked Coins (today's tips are banked at sunset; the purse shows both).
- A cosmetic is worn at once (others see it). Gear works at once. A new pet comes along from the next morning.
- The evening screen keeps a wardrobe: wear what you own and choose which pet comes tomorrow. Buying is in town.
- The sim only knows "this courier is at this counter" (an event, so the prompt and panel work the same online). Buying changes the courier's save, which reaches the host through the profile, as cosmetics do today.

## Gear (`src/data/gear.json`)

Permanent, owned once, adds to Perks on top of rank and Stamps (same effect format as Stamps).

| Gear | Effect | Coins | From rank |
|---|---|---|---|
| Running shoes | walk +6 % | 300 | 1 |
| Pet whistle | your pet keeps up (+40 % pet speed) | 250 | 1 |
| Insulated bag | hot and cold drift 40 % slower | 400 | 1 |
| Padded box | fragile parcels take half damage | 600 | 2 |
| Storm umbrella | glide 10 % faster, falls 20 % slower | 900 | 2 |
| Big satchel | a second small parcel rides in your satchel | 1500 | 3 |

## Pets (`src/data/pets.json`)

No pet at the start. Adopt at the pet shop; choose which one comes along each morning. Every courier in co-op brings their own.

| Pet | Ability | Coins |
|---|---|---|
| Harbour cat | Fetches parcels you threw that nobody caught | 600 |
| Seal pup | Carries one extra parcel | 800 |
| Pelican | Carries one, and catches parcels you throw to it | 1200 |
| Corgi | Carries two, and sniffs out the way to their recipient (an arrow) | 1600 |
| Goat | Pulls a two-person parcel on its own (or carries one small) | 2000 |

## Data and code

- Save v3: `gear: string[]`, `pets: { owned, chosen }`; the pet cosmetic slot goes. Migration from v2: owned pets = seal pup (+ cat if bought), chosen = what was equipped.
- Profile gains `gear` and `pet`. The host applies gear at once and pets from the next plan (`DayPlan.pets: { owner, kind }[]`, replacing `pet` / `petKind`).
- World: `pets: PetState[]` (with kind and owner); parcels carried by a pet or in a satchel record whose (`petOf`, `bag`). Protocol v8: any number of pets in the snapshot, parcel flags carry the keeper.
- Guests predict with their own gear.

## Done when

- Buy and wear something mid-day; gear changes movement at once.
- A pet bought today comes along tomorrow and uses its ability (each of the five, in tests).
- Two couriers online each bring their pet, and the guest sees both.
- A v2 save migrates and keeps its seal pup; a new save has no pet.
- Tests: Vitest for the above, Playwright for a shop visit and a purchase.
