# Play-test fixes 1: plan

From the user's play test (after M10). Agreed in chat: townsfolk hand parcels over.

1. **Free camera does not respond to the mouse or controller.** Cause: it orbited only on right-drag; the right stick still stepped 45°; C toggled it and is also the dash. Fix: V toggles; click to capture the mouse (pointer lock), right-drag still works; right stick looks continuously in free mode.
2. **Everyone looks the same.** Townsfolk only differed in coat and hair colour. Fix: per-townsperson headwear, face extras, height and build, skin colour (data in `npcs.json` `look`).
3. **Can't tell who to deliver to.** The recipient marker only showed with the Gossip Stamp, and there were no names. Fix: name tags (close up), a gold tag + marker on the recipient of what you carry (always), green tags on senders; Gossip tags everyone waiting for mail.
4. **Collisions missing.** Small props had no colliders and townsfolk / passers-by had none. Fix: colliders for small props in `tools/layout.py`; townsfolk bodies in `planBoxes`; passers-by push couriers through the controller (deterministic, from sim time).
5. **Parcels picked off the ground.** Fix: each parcel type lists senders; parcels wait in hand-off slots in front of the sender until a courier receives them; the post office takes overflow and late mail. Protocol v5 carries `withSender`.

Done when: unit tests cover senders, hand-over, solid townsfolk/props and passers-by; Playwright covers the free camera (key, stick, mouse) and receiving from a sender; CI green; merged.
