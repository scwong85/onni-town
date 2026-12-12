# UX mock-ups: courier select, day selection, shop, wardrobe

Static mock-ups for the owner's approval. No game code was changed. Open `index.html` in a browser. Every page is self-contained: inline CSS, the Fredoka font, the real Stamp art and the real courier portraits are embedded, with nothing loaded at runtime.

| File | What |
|---|---|
| `index.html` | Links to the four mock-ups, each with a short rationale |
| `courier-select.html` + `courier-select-desktop.png`, `courier-select-phone.png` | New-run courier pick |
| `day-select.html` + `day-select-desktop.png` | Tomorrow's day card in its own dialog |
| `shop.html` + `shop-desktop.png`, `shop-phone.png`, `shop-phone-book.png` | Shop between days |
| `wardrobe.html` + `wardrobe-desktop.png`, `wardrobe-pets-desktop.png` | Wardrobe (clothes, pets; gear described) |
| `current-*.png` | The screens as they are today (1280 × 800, from the E2E build), for comparison |

The PNGs are 1280 × 800 and 390 × 844, rendered at deviceScaleFactor 2.

How they were made:
- The Stamp SVGs come from the game itself. They were taken from `?gallery=stamps` in the E2E build, so they are `stampSvg()` output, and the glyph symbols come from `src/assets/stamps/glyphs.svg`.
- The portraits come from `renderer.portraits()` on the new-run screen.
- Colours are the tokens from `src/ui/styles.ts`, and the icons come from `src/ui/icons.ts`.
- A few drawings exist only in the mock-ups: weather (sun, fog), the clothing items and a lock. They are drawn in the same style as the icon set.

---

## 1. Findings: what is wrong today

### 1.1 The focus bug: the highlight jumps back to the first courier

**Cause.** Every click on the new-run screen rebuilds the whole screen. Rebuilding destroys the element that had focus, and both focus systems then fall back to the start of the screen:

- `src/ui/round.ts:162`: `on(root, '#courier-${d.id}', () => { courier = d.id; render(); })`. The same pattern is used for the Ascension buttons and the options (lines 163–167).
- `src/ui/round.ts:127`: `render()` sets `root.innerHTML = ...`, which replaces every courier button with a new element.
- **Controller:**
  - `src/ui/padnav.ts:97`: `if (!this.focus || !items.includes(this.focus)) this.setFocus(items[0] ?? null);`
  - The remembered button is now detached, so it is no longer in `items`.
  - Focus moves to `items[0]`, which is the first courier card (Ronja).
- **Keyboard / mouse:**
  - The focused `<button>` is gone, so `document.activeElement` becomes `<body>`.
  - The next Tab starts again at the top.
  - I checked this in the E2E build: focus `#courier-wilma`, press Enter, and `activeElement` is `BODY`.
  - `padnav.ts:115-118` (`press()` calls `el.blur()` after the click) has the same effect even without a rebuild.
- **Other screens.** The same reset happens on every screen that re-renders after a click:
  - the shop: buy, remove, reroll, convert, day card (`round.ts:445-449`)
  - the wardrobe (`round.ts:507-510`)
  - the evening screen (`screens.ts:232-236`)
  - After each of these, the controller highlight jumps to the first button on the screen.

**Fix (two layers):**
1. **In `padnav.ts`, for every screen.** Remember the focused element's `id`, or a `data-nav-key`. In `poll()`, when `this.focus` is no longer connected, look it up again with `panel.el.querySelector('#' + CSS.escape(id))`. Only fall back to `items[0]` if that lookup fails. Also drop the `blur()` in `press()`, or restore focus after the click.

   ```ts
   private focusKey = '';
   // setFocus(el): this.focusKey = el?.id ?? '';
   // in poll(), before the items[0] fallback:
   if (this.focus && !this.focus.isConnected && this.focusKey) {
     const again = panel.el!.querySelector<HTMLElement>('#' + CSS.escape(this.focusKey));
     if (again && items.includes(again)) this.setFocus(again);
   }
   ```
2. **In the screens.** Picking a courier should not rebuild the strip. Update only the detail panel and toggle `.on` / `aria-checked`. If a full `render()` is still needed, record `document.activeElement?.id` before it and call `.focus()` on that id afterwards. The existing scroll-keeping helper `keep()` (`round.ts:452-453`) is the natural place for this.

A regression test fits the existing smoke test. With the mock gamepad (see `tests/e2e/smoke.test.ts` `setPad`/`tap`):
- focus the third courier, press A, and expect `.pad-focus` to still be on `#courier-wilma`;
- do the same with the keyboard (Tab, Enter, then check `activeElement`).

### 1.2 Other problems found

**Courier select** (`round.ts:114-178`):
- The courier detail is a text box (`.courier-info`). It shows no subclass information, so the M23 subclasses, their verbs, capstones and the hybrid set are invisible until the shop.
- The run options (Goodwill, book pages, seed) make the screen a long scroll, so Start ends up behind a sticky footer.
- Its screen panel in `main.ts:200` has no `close`, so controller B does nothing on the new-run screen.

**Shop** (`round.ts:365-456`, CSS in `styles.ts`):
- **The subclass Stamp is never shown.** `round.ts:422` has `if (d.subclass) return '';`. The converted subclass appears only as a text panel (`round.ts:416-420`), not as the Stamp it is.
- **Broken book rows.** `styles.ts:118` `.shop .item span { flex:1 }` is more specific than `.art-btn { flex:none }` (`styles.ts:327`). The 28 px Stamp cell therefore stretches to a third of the row, and the name sits in the middle (see `current-shop-bottom.png`).
- **One tall column.** The shelves, reroll, subclass panel, page slots, book list, keepsakes and Tomorrow are stacked in one 560 px column. On a 1280 × 800 screen you cannot see the offers and your book at the same time.
- **Tomorrow is buried.** The day choice is the last block before the sticky "On to day N" button, and that button covers it until you scroll.

**Wardrobe:**
- **Title wardrobe** (`round.ts:485-516`):
  - one long list of 25 rows, with a pair of colour dots per item;
  - no preview of what an item looks like on the courier;
  - no categories beyond headings;
  - no way to go back to the courier's own look once something is worn.
- **Evening wardrobe** (free play, `screens.ts:202-215`): this is a second copy with pets added.
- **Gear** is only visible in the town shop panel (`src/ui/shop.ts`).

---

## 2. Research notes

Pattern research only. The mock-ups copy no art, names or visual style from these games.

The cloud session could not open wiki pages: `slay-the-spire.fandom.com` and `bradjrenshaw.github.io` were blocked by the network allowlist. What follows combines search results with general knowledge of the games. Where a point comes from my own knowledge, it is marked "(from play knowledge)".

**Slay the Spire, character select:**
- A row of character buttons sits along the bottom, and the chosen character's large art fills the screen.
- A panel shows the chosen character's name, starting HP and gold, starting relic and a short blurb. One source mentions a screenshot of the Silent's select screen showing 70 HP, 99 gold and Ring of the Snake. Some write-ups note that gold is identical for everyone.
- The selection persists: clicking another portrait changes it, and nothing else does (from play knowledge).
- One **Embark** button confirms, and **Back** returns (from play knowledge).
- **Ascension** is a per-character toggle on the same screen. You choose the level when starting a run, and it unlocks per character by winning at the highest level.
- **Takeaway:** selection equals highlight, the detail lives in one fixed panel, the difficulty sits next to the pick, and there is exactly one confirm.

**Slay the Spire, merchant** (from play knowledge):
- Cards, relics and potions are laid out on a counter, each with its price under it.
- Card removal is a separate service with a rising price.
- Your deck is a button away.

**Balatro, shop:**
- The offers sit beside a reroll whose price goes up by 1 each time and resets each shop.
- Your build (the Jokers) stays visible above the offers.
- **Takeaways:** keep the build in view while buying, and put the reroll price on the reroll button.
- A player review of a Balatro-like game warned that a shop can read as "a daily summary". The shop needs to look like a shop.

**Hades, Mirror of Night and House contractor:**
- You choose between two versions of each talent in place, with a swap control.
- Locked alternatives are shown and gated.
- **Takeaway for the wardrobe:** show what exists even if it is locked, and preview the choice next to the character.

**Monster Train, merchants** (from play knowledge): separate stalls for upgrades and units, each item with its effect and price. This supports grouping "Stamps" apart from "also on the counter".

**Sources:**
- https://en.wikipedia.org/wiki/Slay_the_Spire
- https://steamcommunity.com/app/2868840/discussions/0/802341195824248788/ (gold shown on character select is the same for everyone)
- https://spire-codex.com/characters and https://gamer-guides.com/slay-the-spire-2/sts2-guide/ (starting HP, gold and relic per character)
- https://allthings.how/slay-the-spire-2-ascension-explained-every-level-and-how-it-differs-from-the-original/ and https://www.pcgamesn.com/slay-the-spire-2/ascension-levels (Ascension per character, toggled on character select)
- https://www.highgroundgaming.com/slay-the-spire-ascension-guide/ (choose the level when starting a run)
- https://saschb2b.github.io/game-mechanics/games/balatro/shop-economy (Balatro reroll pricing)
- https://www.superjumpmagazine.com/getting-to-the-heart-of-the-cards-of-balatro
- https://itch.io/post/12972337 (player feedback: a shop mistaken for a summary screen)
- https://hades.wiki.fextralife.com/Mirror+of+the+Night and https://www.gameskinny.com/tips/how-to-reset-the-mirror-of-night-in-hades/ (swap between the two talent versions in place; alternatives unlocked later)

---

## 3. What each mock-up proposes

### Courier select (`courier-select.html`)
- **Portrait strip** at the bottom: a radio group with a roving tabindex. ◀ ▶ (arrows, D-pad, stick) or LB/RB select directly. The highlight *is* the selection, so it cannot jump back.
- **One large panel** for the selected courier:
  - portrait, name, title and blurb;
  - the signature with the signature Stamp's art;
  - drawback and kit.
- **Both subclasses** side by side, each with:
  - its subclass Stamp art;
  - the rank I verb (from `styles[].bonus`, e.g. "The Dispatch board");
  - rank II greyed;
  - the **rank III capstone** highlighted (`mastery`);
  - what converting gives up (`cost`);
  - the dawn starter Stamp.
- The generalist's **hybrid set** is shown below both (only on style `a`, as in `stamps.json`).
- **Ascension** sits beside the pick as a stepper ◀ A3 ▶, remembered per courier (as `picked[]` already is). Below it: the active rules, the score bonus, the record and the challenge parcel.
- **One confirm**: "Start the round" (Enter / A). Back is Esc / B. The run options become a drawer behind a one-line summary (Y).
- **Phone:** the strip on top, the detail scrolls, and the stepper and Start are pinned at the bottom.

### Day selection (`day-select.html`)
- **What moves:** the shop's "Tomorrow" block becomes a modal dialog over the shop.
- **Content:** the same as today (`run.nextCards`), laid out as two large cards with weather, event, districts, tips ×, reward, and the day-5 Festival line.
- **Opening:** "On to day N" (Enter), or the Tomorrow chip in the shop header (T).
- **Choosing:** ◀ ▶ or a click; focus stays on the card you chose.
- **Confirm:** "Set off: ⟨card⟩" (Enter / A).
- **Cancel:** Back, ✕, Esc / B or the scrim keeps the choice and returns to the shop.
- **Day 5:** shows the Festival alone, with no choice.
- **Focus:** trapped in the dialog and returned to the button that opened it on close. The dialog is a padnav panel with `close`.

### Shop (`shop.html`)
- **Two panes.** Left is the counter: Stamps for sale, then pets, snacks and services. Right is **your Stamp book**, always visible, with a page meter.
- **Equipped Stamps as full Stamp cards:** real frame and glyph, name, effect, rarity and pages, the **subclass colour edge and style tag**, and dormant Stamps greyed with the reason.
- **The subclass as a full card** at the top of the book:
  - its Stamp with a rank rosette;
  - the band "Wilma is a Dispatcher · Rank I";
  - an I/II/III ladder with progress;
  - the rank I verb, the next rank's effect, what converting gave up, and the subclass's two combo seals.
- **Generalist:** the same slot holds one compact card per subclass (n/3, a "Become a …" button and the terms), using today's `subclassTerms()` data.
- **Reroll** sits on the shelf header with its price (R). **Remove** is on the focused or hovered book card; on touch it is in the Stamp detail sheet. Coins, Goodwill and pockets are pills in the header.
- **Phone:** Counter and Your book tabs, with Tomorrow and "Day N" pinned at the bottom.

### Wardrobe (`wardrobe.html`)
- **Stage:** the courier is shown on a stage (a 3D turntable in the game) with "Preview on ◀ Wilma ▶".
- **Try on by focus:** focusing an item tries it on, and a "Trying on" bar offers **Buy and wear**.
- **Navigation:** tabs **Clothes / Pets / Gear** (LB / RB), and chips per slot.
- **Tile states:** Wearing, Owned (Wear), For sale (price in ✉) and Too dear. The courier's own look is a free first tile.
- **Wearing strip:** five slots showing the whole outfit.
- **Pets:** owned pets with colour variants and the "comes along" limit; pets not owned are shown dimmed with where to adopt them.

---

## 4. Implementation outline (for after approval)

This follows the CLAUDE.md rules:
- `src/sim/` stays untouched and pure. All of this is `src/ui/` (plus at most a read-only portrait or preview call into `src/render/`).
- The data is already in JSON (`couriers.json`, `stamps.json` `styles`, `daycards.json`, `cosmetics.json`, `pets.json`, `gear.json`). The new labels are UI copy.
- No save schema change is expected. If the wardrobe ever stores a pet variant or a per-courier outfit, that is a schema change and needs a `save/migrate.ts` step.

Suggested PRs, each with its own tests:

1. **Focus fix (small, ship first).**
   - Files: `src/ui/padnav.ts`, plus focus restore in `keep()` in `src/ui/round.ts`.
   - Also add `close: onBack` for the new-run panel.
   - Fix `styles.ts:118` (`.shop .item > span:not(.art-btn)`).
   - Smoke test: pad focus and keyboard focus survive a courier pick, a shop purchase and a wardrobe Wear.
2. **Courier select.**
   - Split `showNewRun` in `src/ui/round.ts` into a strip, a detail panel and an aside. The strip handles selection without a full re-render, and the options move into a drawer.
   - Add a small `subclassSummary(courier)` helper in `src/ui/stampart.ts` (reads `styleDefs`).
   - CSS in `src/ui/styles.ts`, plus a phone layout under the existing 760 px media query.
   - Smoke test: pick each courier and see its two subclasses and the hybrid set.
   - Update the existing new-run tests (`#courier-*`, `#asc-*`, `#start-run` ids kept).
3. **Day selection dialog.**
   - Add `showTomorrow(run, onConfirm, onCancel)` in `src/ui/round.ts`, opened from `#shop-done` and from the header chip.
   - Register the dialog in the padnav panel list in `main.ts` ahead of `.ui.screen`, with `close`.
   - Keep `chooseCard` as is.
   - Update the smoke test that clicks `#card-1` / `#shop-done`.
4. **Shop revamp.**
   - Two-pane layout in `showRoundShop`.
   - Add `bookCard(id)` and `subclassCard(run)` to `src/ui/stampart.ts`, reusing `stampSvg`, `styleTag`, `styleNote`, `subclassTerms` and `sealSvg`.
   - Remove `if (d.subclass) return ''` and render the subclass card instead.
   - Phone tabs.
   - Keep the button ids (`#buy-i`, `#reroll`, `#remove-*`, `#convert-*`) so the existing tests still pass.
5. **Wardrobe revamp.**
   - Add one shared `wardrobeView()` in `src/ui/` used by `showWardrobe` (title) and `showEvening` (free play).
   - Preview: start with the static portrait, then a recoloured portrait. That needs a render-side function that bakes a courier with a cosmetic override; `render/portraits.ts` already bakes portraits. A live turntable can come later.
   - Smoke test: try on, buy and wear, and wear the courier's own look again.
6. Close with `CHANGELOG.md` and a deploy, as the workflow asks. `CREDITS.md` needs nothing, because no outside assets are used.

---

## 5. Open questions for the owner

1. **Highlight equals selection.** Moving left or right on the courier strip selects at once, as in Slay the Spire. Is that what you want, or do you prefer "browse with the highlight, confirm the courier with A"?
2. **Run options.** Is it fine to move Goodwill, book pages and seed into a drawer behind a summary line? They are rarely changed.
3. **"Day selection" meaning.** I read this as the shop's **Tomorrow** day-card choice. Did you perhaps mean the Ascension level on the new-run screen instead? The mock-up keeps that beside the courier, not in a dialog.
4. **When the day dialog opens.** Should "On to day N" always open the dialog (one extra press each day), or only when you haven't looked at tomorrow yet?
5. **Sell.** The shop has no sell action today: Remove costs coins, and selling exists only in the collector encounter. Should Remove become **Sell** (get coins back), or stay as a paid removal?
6. **Rank II on the courier screen.** It is shown greyed between I and III. Keep it, or show only I and the III capstone?
7. **Wardrobe scope.** Do saved pets and gear matter in round mode (runs use `run.gear` and shop pets), or should the title wardrobe show only clothes, with Pets and Gear just for free play?
8. **Outfit per courier.** Should the outfit be one for all couriers (as now) or remembered per courier? A per-courier outfit is a save change.
9. **Pet colour variants.** Does the save keep the pet colour variant? If you want to choose it in the wardrobe, that is a save change too.

## Decisions (owner, 2026-12-12)
1. **Courier select:** moving along the row picks the courier straight away; one "Start the round" confirms.
2. **Run options** (Goodwill, book pages, seed) go into a drawer behind a one-line summary (Y).
3. **Day selection** means the shop's Tomorrow card: it moves into its own dialog.
4. **"On to day N"** always opens the Tomorrow dialog; "Set off" in it leaves the shop.
5. **Remove** stays as it is (costs coins); no Sell.
6. **Ranks:** show all three on the courier screen, and rank II is **not** greyed out.
7. **Title wardrobe:** clothes only. The free-play evening wardrobe keeps Clothes, Pets and Gear.
8. **Outfits are remembered per courier** (save v13, migration copies today's outfit to every courier).
9. **Pet colour variants are choosable** in the Pets tab, saved per pet (same save v13).

## Status (2026-12-12)
All five PRs are implemented:
- **UX PR 1–2:** focus fix and the courier select (#73).
- **UX PR 3–4:** the Tomorrow dialog and the shop revamp (#74).
- **UX PR 5:** the wardrobe with outfits per courier and pet coats (save v13).
- **Try-on:** hovering or focusing a clothes tile shows the whole courier wearing it (a baked figure).

Left for later:
- a live 3D turntable on the wardrobe stage (it shows a baked figure);
- try-on on touch screens;
- the subclass's two combo seals on the shop's subclass card.
