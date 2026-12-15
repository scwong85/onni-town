# F3 — Free play button and guided first steps

Status: built (2026-12-15). Co-op: a step holds only the local courier (AWAY); the day waits only when everyone is held. Movement steps shipped: jump and dash; glide and sled stay tips. Stamp choice and shop keep their existing highlighted tips (those screens already pause the day).

## 1. Free play button (small)
- Title menu gets a **Free play** button under *New run*. It reloads the page with `?mode=endless` (the mode is a boot-time constant, so one code path stays). In free play the title shows **Back to rounds**, which reloads without the parameter.
- Solo only. Co-op stays link-only (`?room=`).
- Uses the free-play save (Stamp book, couriers) from F2.

## 2. Guided steps (replace the tutorial pages)
A **step** is a highlighted target, a short line, and a **pause**: the day clock stops (the same pause path as dialogue, `Button.AWAY`-style, no new sim path) until the player does the highlighted action. Only that action dismisses the step; everything else is blocked while a step is up.

Device-aware: the step text and the highlighted button come from `input.lastDevice` (keyboard, gamepad, touch) and the player's own bindings (`bindingLabel`). If the device changes while a step is up, it redraws. Gamepad shows the pad button glyph name (A/X/Y/B...), keyboard the bound key, touch outlines the on-screen button.

### Steps
| id | When | Highlight | Dismissed by |
|----|------|-----------|--------------|
| `walk` | First day, first parcel not yet carried | Ground ring + arrow to the nearest pickup spot, Deliver-to card | Reaching the pickup spot |
| `pickup` | In pickup range | Interact button / key | Picking up (parcel in hands) |
| `follow` | Carrying, recipient far | Deliver-to card and recipient marker | Getting within hand-over range |
| `handover` | In hand-over range | Interact button / key | Delivering |
| `verb:<courier>` | First delivery-time you carry a parcel as that courier (once per courier) | Kai: throw. Wilma: send. Siri, Ronja, Bruno: their first verb | Using the verb (a throw/send/etc.) |
| `jump`, `glide`, `dash`, `sled` | First time a blocker or slope makes it matter (a short-list of triggers, e.g. a ledge on the route) | The matching button | Doing it |
| `stamp` | First Stamp draft | The cards and their keys | Picking or skipping |
| `shop` | First shop opened | Buy button on the first affordable item | Buying or closing |

Steps run in order for a new profile on day 1 (`walk`→`handover`), and the verb/movement/Stamp/shop steps fire the first time their trigger happens. Each is stored as seen in `onni.guide` (localStorage, per-step ids), not in the save, so e2e and tests stay unaffected.

### Strictness and settings
- Only the highlighted action dismisses a step. A small **Skip guide** link in a corner turns the guide off (stuck players).
- **Settings → Game**: *Guide steps* on/off, and *Replay guide* (clears `onni.guide`).
- Basics show once; each courier's verb step shows the first time that courier is played.
- Replaces the multi-page tutorial and quick start. Controls reference stays under *How to play* (the controls page only). One-time tips (`Tips`) stay for non-critical hints.

### Pause rules
- A step stops the clock for the solo host. In co-op the day waits only when every active courier is held (same rule as dialogue). Guests' guide is local only.
- A step never blocks the settings menu (Esc/Start), so the guide can be switched off.

## 3. Build order
1. Free play button + tests (e2e: title shows it, it reloads into free play).
2. `ui/guide.ts`: step engine (state, device, highlight, pause hook) + `data/guide.json` for text. Pure logic for the step state machine goes to `sim`-free `src/ui/guideflow.ts` so Vitest covers it.
3. Wire triggers from sim state (carrying, range to pickup/recipient, last action events). Read-only on the sim.
4. Settings switch and replay. Remove tutorial pages and quick start.
5. Tests: unit (step flow, device label), e2e (keyboard day-1 walk through pickup and handover; gamepad shows pad labels; guide off skips everything).

## 4. Open points
- Movement steps (`jump`, `glide`, `dash`, `sled`) trigger on route context; the first cut ships `jump` and `dash` only, the rest as tips unless you want all four paused.
- Touch gets the same steps with the on-screen button outlined.
