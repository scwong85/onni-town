// Runs in the page: camera, light and beam helpers.
window.T = (() => {
  const T = { t: 0 };
  const cl = (k) => Math.max(0, Math.min(1, k));
  T.k = (a, b, t = T.t) => cl((t - a) / (b - a));
  T.s = (a, b, t = T.t) => { const k = T.k(a, b, t); return k * k * (3 - 2 * k); };
  T.mix = (a, b, k) => Array.isArray(a) ? a.map((x, i) => x + (b[i] - x) * k) : a + (b - a) * k;
  T.view = { from: [0, 5, 10], look: [0, 0, 0], fov: 45, roll: 0 };
  T.cam = (from, look, fov = 45, roll = 0) => { T.view = { from, look, fov, roll }; };
  T.at = (i = 0) => T.pos?.[i] ?? T.W().state.players[i].pos;
  T.W = () => window.__onni.host.world;
  T.pl = (i = 0) => T.W().state.players[i];
  T.fillI = 0.5; T.fillC = '#ffd9b8'; T.fillFrom = [0.5, 0.7, 1]; T.grade = { grain: 0.008, vignette: 0.42, tilt: 0.55 };
  T.beamOn = 0; T.beamYaw = 0; T.beamPitch = 0.03; T.beamW = 1; T.spot = 0;
  T.build = () => {
    const R = window.__R, TH = R.THREE; T.R = R; T.TH = TH;
    T.fill = new TH.DirectionalLight('#ffd9b8', 0); R.scene.add(T.fill, T.fill.target);
    R.scene.traverse((o) => { if (o.name === 'beam' && !T.old) { T.old = o; } });
    T.after = T.old.parent; T.lamp = T.after.children.find((c) => c !== T.old && c.isMesh);
    const p = new TH.Vector3(); T.lamp.getWorldPosition(p); T.L = p;
    const mk = (len, rad, pow, a) => {
      const g = new TH.CylinderGeometry(rad, 0.55, len, 48, 24, true).translate(0, len / 2, 0).rotateZ(-Math.PI / 2);
      const m = new TH.ShaderMaterial({ transparent: true, depthWrite: false, side: TH.DoubleSide, blending: TH.AdditiveBlending, fog: false,
        uniforms: { uA: { value: a }, uC: { value: new TH.Color('#ffe2a0') }, uL: { value: len } },
        vertexShader: 'varying float vV; varying vec3 vN; varying vec3 vP; uniform float uL; void main(){ vV = position.x / uL; vN = normalize(normalMatrix * normal); vec4 q = modelViewMatrix * vec4(position,1.0); vP = q.xyz; gl_Position = projectionMatrix * q; }',
        fragmentShader: `uniform float uA; uniform vec3 uC; varying float vV; varying vec3 vN; varying vec3 vP; void main(){ float d = abs(dot(normalize(vN), normalize(-vP))); float a = uA * pow(max(0.0, 1.0 - vV), ${pow.toFixed(2)}) * pow(d, 2.2) * smoothstep(1.0, 9.0, length(vP)); gl_FragColor = vec4(uC * a, a); }` });
      const o = new TH.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 8; return o;
    };
    T.beam = new TH.Group(); T.b1 = mk(150, 13, 1.4, 0.34); T.b2 = mk(110, 4.5, 1.7, 0.4); T.beam.add(T.b1, T.b2); T.beam.position.copy(p); T.beam.rotation.order = 'YZX'; R.scene.add(T.beam);
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), gr = x.createRadialGradient(128, 128, 4, 128, 128, 128);
    gr.addColorStop(0, 'rgba(255,244,205,1)'); gr.addColorStop(0.12, 'rgba(255,226,150,.75)'); gr.addColorStop(0.4, 'rgba(255,190,100,.2)'); gr.addColorStop(1, 'rgba(255,170,90,0)'); x.fillStyle = gr; x.fillRect(0, 0, 256, 256);
    T.glow = new TH.Sprite(new TH.SpriteMaterial({ map: new TH.CanvasTexture(c), blending: TH.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); T.glow.position.copy(p); T.glow.renderOrder = 9; R.scene.add(T.glow);
    T.sl = new TH.SpotLight('#ffe0a0', 0, 0, 0.17, 1, 0); T.sl.position.copy(p); R.scene.add(T.sl, T.sl.target);
    T.lampOn = T.lamp.material.color.clone(); T.lampOff = new TH.Color('#39404d');
    R.scene.traverse((o) => { const u = o.material?.uniforms; if (u?.uGlint && !T.wat) { T.wat = u; T.wc = [u.uA.value.clone(), u.uB.value.clone(), u.uFoam.value.clone()]; } });
    T.puffT = []; T.smashSeen = new Set();
  };
  // Your home and the houses have a camera of their own: a shot's `room` sets T.view there.
  window.__room = (q) => { T.TH ??= q.THREE; T.room = q; if (!T.dim) { T.dim = 1; q.scene.traverse((o) => { if (o.isLight) o.intensity *= T.shot?.dimBy ?? 0.88; }); } T.shot?.room?.(T, q); const v = T.view, c = q.cam; c.clearViewOffset(); c.position.set(...v.from); c.up.set(0, 1, 0); c.lookAt(...v.look); if (v.roll) c.rotateZ(v.roll); c.fov = v.fov; c.updateProjectionMatrix(); };
  window.__cam = (p, pos) => ({ from: { x: T.view.from[0], y: T.view.from[1], z: T.view.from[2] }, look: { x: T.view.look[0], y: T.view.look[1], z: T.view.look[2] } });
  window.__pre = (dt) => {
    if (!T.fill) T.build();
    const R = T.R, cam = R.follow().camera, v = T.view;
    T.shot?.frame?.(T, dt);
    // the frame's own camera, set here, after everybody has moved
    cam.position.set(...T.view.from); cam.up.set(0, 1, 0); cam.lookAt(...T.view.look); if (T.view.roll) cam.rotateZ(T.view.roll);
    if (cam.fov !== T.view.fov) { cam.fov = T.view.fov; cam.updateProjectionMatrix(); } cam.updateMatrixWorld();
    const f = T.fillFrom, d = new T.TH.Vector3(f[0], f[1], f[2]).applyQuaternion(cam.quaternion);
    T.fill.color.set(T.fillC); T.fill.intensity = T.fillI; T.fill.target.position.set(...T.view.look); T.fill.position.copy(T.fill.target.position).addScaledVector(d, 30); T.fill.target.updateMatrixWorld();
    const g = R.post()?.grade?.uniforms; if (g) { g.uGrain.value = T.grade.grain; g.uVignette.value = T.grade.vignette; g.uTilt.value = T.grade.tilt; if (T.grade.sat) g.uSat.value = T.grade.sat; if (T.grade.contrast) g.uContrast.value = T.grade.contrast; }
    if (T.shot.only) for (const n of R.npcs()) if (!T.shot.only.includes(n.def.id)) n.character.group.visible = false;
    T.old.visible = false; const on = T.beamOn; T.after.visible = true;
    T.lamp.material.color.copy(T.lampOff).lerp(T.lampOn, Math.min(1, on * 1.5));
    T.beam.visible = on > 0.01; T.b1.material.uniforms.uA.value = 0.34 * on * T.beamW; T.b2.material.uniforms.uA.value = 0.42 * on * T.beamW;
    T.beam.rotation.set(0, T.beamYaw, -T.beamPitch);
    T.glow.visible = on > 0.01; T.glow.scale.setScalar((T.glowS ?? 9) * on);
    T.sl.intensity = T.spot * on; const dir = new T.TH.Vector3(1, 0, 0).applyEuler(T.beam.rotation); T.sl.target.position.copy(T.L).addScaledVector(dir, 40); T.sl.target.updateMatrixWorld();
    { const td = window.__tod ?? 0.5, w = T.water ?? (1 - 0.62 * T.s(0.86, 1, td)); T.wat.uA.value.copy(T.wc[0]).multiplyScalar(w); T.wat.uB.value.copy(T.wc[1]).multiplyScalar(w); T.wat.uFoam.value.copy(T.wc[2]).multiplyScalar(Math.min(0.8, w)); }
    if (T.moon) R.sky.dome.material.uniforms.uMoonDir.value.set(...T.moon).normalize();
    for (const t of R.trails().values()) t.visible = false;
  };
  T.solid = () => (T.sol ??= (() => { const o = []; T.R.scene.traverse((m) => { if (!m.isMesh || m.isSprite || !m.geometry.attributes.position || m.material?.isShaderMaterial) return; let v = true; for (let q = m; q; q = q.parent) { v &&= q.visible; if (q === T.beam || q.name === 'beam') v = false; } if (v) o.push(m); }); return o; })());
  T.bubble = (T, c, id) => { const W = innerWidth, H = innerHeight; if (!T.bc) { T.bc = document.createElement('canvas'); T.bc.style.cssText = `position:fixed;left:0;top:0;width:${H * 0.5}px;height:${H * 0.4}px;opacity:.01;visibility:visible!important`; document.body.append(T.bc); T.bv = T.R.createViewer(T.bc); T.bv.show(id); T.bo = document.createElement('canvas'); T.bo.width = W; T.bo.height = H; }
    const g = T.bo.getContext('2d'), k = T.s(0.35, 0.65), r = H * 0.2 * k, x = W * 0.83, y = H * 0.36; g.drawImage(c, 0, 0, W, H); if (k > 0) { g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#fff3dc'; g.fill(); g.clip(); g.drawImage(T.bc, x - r * 1.25, y - r, r * 2.5, r * 2); g.restore(); g.beginPath(); g.arc(x, y, r, 0, 7); g.lineWidth = H * 0.012; g.strokeStyle = '#2a9d94'; g.stroke(); } return T.bo; };
  // where the beam must turn to point at a place
  T.aim = (x, y, z) => { const dx = x - T.L.x, dy = y - T.L.y, dz = z - T.L.z; return [Math.atan2(-dz, dx), Math.atan2(-dy, Math.hypot(dx, dz))]; };
  return T;
})();
