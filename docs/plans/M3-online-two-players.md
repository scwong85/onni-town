# M3 — Online, two players: plan

**Done when** (DESIGN.md): two browsers on different networks move together with no visible jitter at 150 ms simulated latency.

Scope from DESIGN.md: Trystero room via share link; host sim, guest inputs; 20 Hz snapshots with interpolation; local prediction; STUN/TURN config.

## What can and cannot be tested in this environment

The build sandbox cannot reach Nostr relays or Cloudflare STUN/TURN (all connections refused), so **the real Trystero path cannot be exercised here**. Everything above the transport is built against a `Transport` interface and tested with:

- an in-memory **loopback network with a virtual clock**, configurable latency, jitter and packet loss (unit tests, deterministic);
- a **BroadcastChannel transport** (E2E builds only) so two real browser pages can play together with simulated latency (Playwright).

The "two browsers on different networks" half of the done-when is therefore yours to verify, as is TURN.

## Decisions to confirm

1. **Transport layer.** `Transport` = JSON messages on a reliable channel + binary messages on an "unreliable" channel. Trystero 0.27 exposes only one reliable, ordered data channel per peer (no `maxRetransmits`/`ordered:false`), so input and snapshot packets will ride the reliable channel at first. Head-of-line blocking under packet loss is a known cost; the protocol is built for loss anyway (inputs are sent redundantly, snapshots are idempotent), so swapping in a true unreliable channel later only touches `net/trystero.ts`.
2. **Host-authoritative, FIFO inputs.** The host consumes exactly one guest `InputFrame` per tick, in order, with a small jitter buffer (repeat the last frame if starved, drop the oldest if far behind). Guest prediction then matches the host tick for tick.
3. **Prediction runs only movement.** A guest runs the same `updatePlayer` + Rapier on the static level for its own courier. Parcels, deliveries and dialogue stay host-owned and arrive via snapshots/events (so a pickup is confirmed after one round trip).
4. **Reconciliation:** tiny errors are ignored, small errors (< 0.3 m) are blended in over ~120 ms, larger ones snap the prediction to the host state and replay unacknowledged inputs, with the on-screen position eased (smooth correction, never a visible snap).
5. **Remote entities** render ~100 ms behind via a snapshot buffer with a soft-synced clock (based on the least-delayed recent packets, slewed rather than jumped).
6. **Lobby flow.** The morning screen gets "Invite friends": it creates a room, shows `?room=ABC123` and a roster; Start day starts everyone. Guests open the link, see "Waiting for the host", and can join a day already in progress. Solo stays the same code path with no transport.
7. **Host leaves:** guests see "The post office closed early" and a button back to the menu. There is nothing personal to save yet (saves are M6).
8. **Not in M3:** shared Stamps/picks (M5), carrying a parcel across players, co-op verbs (M4), host migration, cosmetics in `hello`. "Play again" returns everyone to a fresh page (guests rejoin through a new link from the host).
9. **TURN:** `net/ice.ts` always uses Cloudflare STUN and, if `VITE_TURN_ENDPOINT` is set, fetches short-lived TURN credentials from a Cloudflare Worker. The Worker source is added under `worker/` with deploy notes, but I cannot deploy or test it.

## Steps

1. **Sim**: players can be added and removed at runtime (`addPlayer`, `removePlayer`, `active` flag, `PlayerBody.remove`). Introduce `ViewState` (the subset of state that render/UI read) so the renderer and HUD work from a host's `WorldState` or a guest's reconstructed view. `dayResults` and `findInteraction` take the view types.
2. **Protocol** (`net/protocol.ts`): `hello`, `welcome` (player id, seed, day length, started flag, parcels, deliveries, roster), `roster`, `start`, `event`, `full`/`reject` as JSON on the reliable channel; `input` (last 3 frames, redundant) and `snapshot` as quantised binary (positions 1 cm, ack sequence per player, movement flags needed for prediction). Targets well under 5 KB/s per guest.
3. **Transports** (`net/`): `transport.ts` interface, `loopback.ts` (virtual clock, latency/jitter/loss), `broadcast.ts` (E2E), `trystero.ts` (+ `ice.ts`).
4. **Host session** (`net/host.ts`): wraps the existing world; per tick takes local input + queued guest inputs, steps the sim, forwards new events, sends a snapshot every 3rd tick, handles join/leave/full. Solo is the same class with no transport.
5. **Guest session** (`net/guest.ts`, `prediction.ts`, `interpolation.ts`): handshake with retry, per-tick input send + local prediction, snapshot buffer with clock sync, reconciliation, a reconstructed `ViewState` and event list; handles host-left.
6. **Wire into the game** (`main.ts`, `ui/`): `?room=` joins as guest; invite flow on the morning screen; render and HUD take the session's view; host-left overlay; per-player courier colours; names.
7. **Tests**:
   - protocol round-trips and size budget;
   - interpolation: smooth speed and the soft clock under jitter;
   - integration over the loopback at 150 ms latency with jitter: host and guest agree, the guest's own courier never visibly jumps, the host's courier looks smooth on the guest, 5 % loss, a 5th player is refused, guest leave, host leave, events and results reach the guest;
   - Playwright: two pages over the BroadcastChannel transport with 150 ms simulated latency: join, start, move, deliver, results on both, host leaves.
8. **Housekeeping**: README (how to host/join, env vars), CHANGELOG, CLAUDE.md note on the net layer.

## Risks

- **Real network untested here** (see above): relay availability, NAT traversal, TURN, and Trystero's behaviour under load are unverified.
- **No true unreliable channel** with Trystero; reliable-ordered under loss can add latency spikes.
- **Rapier determinism between browsers**: prediction assumes the guest's and host's physics agree on a static level; reconciliation is the safety net.
- **Interact is confirmed after a round trip** (pickup/deliver feel laggy at high latency), by design for host authority.
- **Perceived smoothness is subjective**: I can measure jitter numerically, but not how it feels on real hardware.

## Out of scope

Throw/catch, two-person carry, boost, host migration, shared Stamps, matchmaking, voice chat, anti-cheat.
