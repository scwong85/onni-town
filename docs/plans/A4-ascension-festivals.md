# A4 plan: Ascension festivals I, the Lantern Festival

12 Dec 2026. This is step 8 of the build order in `docs/research/gameplay-enrichment.md` ("A3 opens the Lantern Festival"). The owner asked me to go ahead, so these choices are my recommendations, built as written. The Midwinter Ice Fair (A10) followed in a second PR (see the end).

## What it is

The **Lantern Festival** is a Festival (the round's day 5) that joins the pool from **A3**. It reuses the M24 Lantern Market set:
- the crowd, the stalls and the dragon parade;
- the lantern strings, which stop gliding beneath them.

All of it keys on `event: "lantern_market"`, so a Festival with that event gets the whole set for free.

- **Parcels:** the day has only its own six parcels (`onlyParcels`, like Lighthouse Night). They are marked `special: "festival"`, so they never turn up in ordinary mail and their Album silhouettes fill only on this day:

  | Parcel | Size | Trait | From → to |
  |---|---|---|---|
  | Paper lanterns | medium | fragile | Kaisu → the square's stalls |
  | Box of candles | small | heavy | Ilmari → Old Town |
  | Cardamom buns | small | hot | Aino → anyone |
  | Lingonberry sorbet | small | cold | Noora → anyone |
  | A wish lantern's letter | small | secret | anyone → anyone (hand it over unseen in the back alleys) |
  | The parade dragon's head | duo | – | Lumi → Halla at the post office (one a day, from day 2, like other duos) |

- **Duo parcels:** a Festival limited to `onlyParcels` may now roll a duo if its list has one. Today such Festivals never do. Lighthouse Night has no duo, so it is unchanged.
- **Target:** checked with a new festival balance report (`tests/balance/festivals.bal.ts`, day 5, typical bot). The aim is about where Midsummer sits for the same courier.
  > **As built:** the target is 50, with a +25 bonus. On the bot's empty book it reads 44–85% of the target (Midsummer 42–90% at A0, Lighthouse Night 19–67% at A7).
- **No turf marks.** It is an Ascension reward for every courier. A "tough" mark would raise only a day card's reward, and Festivals have none.

## Opening at A3

- `festivalPool` opens a Festival at its `minAscension` alone. Lighthouse Night (min 7) is unchanged, since the A7 "Grand Festivals" rule opens at the same level.
- The A3 rule line gains "the Lantern Festival joins the Festivals" (`ascension.json`), so the new-run screen says so.

## The first-win reward

- A new wardrobe piece, the **Lantern coat** (`cosmetics.json`, `festival: "lantern_festival"`). It is earned the first time you win the Lantern Festival with any courier, and never sold.
- Ownership is derived from `album.festivals`, so there is no save change and no migration.
- **Wardrobe:** shows it locked: "🔒 Win the Lantern Festival".
- **Round end:** says "Lantern coat is in the wardrobe!" on that first win.
- **Album:** an unseen Festival that is not open yet reads "Opens at A3" instead of "not seen yet".

## Music

Market days of both kinds (Midsummer and the Lantern Market or Festival) play the festival track.

## Tests

- **Vitest:** the pool at A2 and A3; the day's parcels are only the festival set, including the duo; the coat is owned only after a won Lantern Festival; the round-end reward names it; the shop never sells it.
- **e2e:** a round forced to an A3 Lantern Festival day loads the crowd, the stalls and the festival mail.

## PR 2: the Midwinter Ice Fair (A10)

The same pattern on the Ice Fair set. All of it keys on `event: "ice_fair"` with snow:
- the skating crowd;
- the thin ice, which slows anyone carrying a heavy parcel.

- **Parcels:** six festival-only parcels:
  - a flask of glögi (hot);
  - sharpened skates (urgent, due by the noon race);
  - a paper star lantern (fragile);
  - a Midwinter ham (heavy and hot, so the thin ice matters);
  - an ice lantern (fragile and cold);
  - the ice swan, a two-person parcel (fragile and cold) from Veikko to Noora's café.
- **Target and bonus:** target 60, bonus +35. At A10 the bot reads 40–49% of the target, about where Lighthouse Night reads at A7.
- **First win:** the **Midwinter bobble hat**, drawn on the beanie model.
- **Rules line:** the A10 rule line names the new Festival.
