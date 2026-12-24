import { describe, expect, it } from 'vitest';
import { eyeOf, FollowCamera, TALK_SHOT, talkShot } from '../src/render/camera';

const me = { x: 0, y: 1, z: 0 }, them = { x: 0, y: 1, z: -2.8 };
const open = () => true;
/** How far off the line between the two the camera stands, seen from above (radians). */
const off = (yaw: number) => Math.abs(Math.atan2(Math.sin(yaw), Math.cos(yaw))); // straight behind the courier is yaw 0 here

describe('the conversation shot', () => {
  it('stands behind the courier, 45 degrees to the side, on the side the player was looking from', () => {
    for (const yaw of [0.4, -0.4]) {
      const s = talkShot(me, them, yaw, open);
      expect(off(s.yaw)).toBeCloseTo(Math.PI / 4);
      expect(Math.sign(s.yaw)).toBe(Math.sign(yaw));
      expect(eyeOf(s).z).toBeGreaterThan(me.z); // the courier's back, the other one's face
      expect(s.pitch).toBe(TALK_SHOT.pitch);
    }
  });
  it('comes further round when the two stand nearly nose to nose, so that neither hides the other', () => {
    const s = talkShot(me, { ...them, z: -1.1 }, 0.4, open);
    expect(off(s.yaw)).toBeGreaterThan(Math.PI / 3);
    expect(off(s.yaw)).toBeLessThan(Math.PI / 2); // still from behind the courier
  });
  it('takes the other side when a wall is in the way, and goes higher when both are blocked', () => {
    expect(talkShot(me, them, 0.4, (from) => from.x < 0).yaw).toBeCloseTo(-Math.PI / 4);
    expect(talkShot(me, them, 0.4, (from) => from.y > 3).pitch).toBeGreaterThan(TALK_SHOT.pitch);
  });
  it('glides in, and afterwards gives back the view the player had', () => {
    const cam = new FollowCamera();
    cam.orbit(2.1, 0.2);
    const run = (n: number) => { for (let i = 0; i < n; i++) cam.update(me, false, 1 / 60); };
    run(180);
    const was = cam.camera.position.clone();
    const shot = talkShot(me, them, cam.yawTarget, open), eye = eyeOf(shot);
    cam.setShot(shot);
    run(1);
    expect(cam.camera.position.distanceTo(was)).toBeLessThan(0.5); // no cut
    run(240);
    expect(cam.camera.position.distanceTo(cam.camera.position.clone().set(eye.x, eye.y, eye.z))).toBeLessThan(0.05);
    cam.setShot(null);
    run(240);
    expect(cam.camera.position.distanceTo(was)).toBeLessThan(0.05);
  });
});
