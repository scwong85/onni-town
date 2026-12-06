import * as THREE from 'three';
import type { Vec3 } from '../sim/world';
import { CAPSULE_HALF_HEIGHT, CAPSULE_RADIUS, GROUND_HALF_EXTENT } from '../sim/physics';

/** Reads sim state only; never mutates it. */
export function createRenderer(container: HTMLElement) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xcfe6f5);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 1.5));
  const sun = new THREE.DirectionalLight(0xffffff, 1.5);
  sun.position.set(5, 10, 3);
  scene.add(sun);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(GROUND_HALF_EXTENT * 2, GROUND_HALF_EXTENT * 2),
    new THREE.MeshLambertMaterial({ color: 0x7fa88f }),
  );
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  const capsule = new THREE.Mesh(
    new THREE.CapsuleGeometry(CAPSULE_RADIUS, CAPSULE_HALF_HEIGHT * 2),
    new THREE.MeshLambertMaterial({ color: 0xf2a65a }),
  );
  scene.add(capsule);

  // Fixed angled camera (~45° pitch, ~10 m). The follow camera arrives in M1.
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
  camera.position.set(0, 7, 7);
  camera.lookAt(0, 1, 0);

  function resize() {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  return {
    draw(prev: Vec3, curr: Vec3, alpha: number) {
      capsule.position.set(
        prev.x + (curr.x - prev.x) * alpha,
        prev.y + (curr.y - prev.y) * alpha,
        prev.z + (curr.z - prev.z) * alpha,
      );
      renderer.render(scene, camera);
    },
  };
}
