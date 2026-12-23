import * as THREE from 'three';
import { createWorld, heightAt, biomeAt } from './world.js';
import { createRider, createYeti, poseYeti } from './models.js';

const canvas = document.getElementById('view');
const quality = (window.innerWidth < 700 || matchMedia('(pointer: coarse)').matches) ? 'med' : 'high';

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: quality !== 'low',
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality === 'high' ? 1.75 : 1.35));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.28;
renderer.shadowMap.enabled = quality === 'high';
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog('#f0c9a4', 90, quality === 'high' ? 780 : 480);

const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.1, 1200);

const hemi = new THREE.HemisphereLight('#ffe6c4', '#c5d4e4', 1.15);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffd0a0', 2.15);
sun.position.set(-50, 36, -18);
sun.castShadow = quality === 'high';
if (sun.castShadow) {
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 160;
  sun.shadow.camera.left = -40;
  sun.shadow.camera.right = 40;
  sun.shadow.camera.top = 40;
  sun.shadow.camera.bottom = -40;
}
scene.add(sun);
scene.add(sun.target);

const world = createWorld(scene, quality);

const rider = createRider('skier');
scene.add(rider);
const yeti = createYeti();
scene.add(yeti);

let z = 8;
let x = 0;
let holdLook = false;
const clock = new THREE.Clock();
camera.position.set(0, heightAt(0, 0) + 4.6, -11.5);

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
}
window.addEventListener('resize', resize);

function tick() {
  const dt = Math.min(0.05, clock.getDelta());
  const t = clock.elapsedTime;
  z += 18 * dt;
  const y = heightAt(x, z);
  rider.position.set(x, y, z);
  const yetiZ = z - 14;
  yeti.position.set(x * 0.4, 0, yetiZ);
  poseYeti(yeti, t, heightAt(yeti.position.x, yetiZ), true);
  world.update(z, t);
  if (!holdLook) {
    const camY = y + 4.2;
    camera.position.lerp(new THREE.Vector3(x * 0.25, camY, z - 9.4), 0.18);
    camera.lookAt(x, y + 1.2, z + 18);
  }
  sun.position.set(x - 50, y + 36, z - 18);
  sun.target.position.set(x, y, z + 10);
  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}
tick();

window.FrostByte = {
  ready: true,
  stage: 'characters',
  lookBack() {
    holdLook = true;
    const y = heightAt(x, z);
    camera.position.set(x + 3.2, y + 3.4, z + 8.2);
    camera.lookAt(yeti.position.x, yeti.position.y + 1.9, yeti.position.z);
  },
  setDistance(d) {
    z = d;
    const y = heightAt(x, z);
    camera.position.set(x, y + 4.6, z - 11.5);
    camera.lookAt(x, y + 1.3, z + 22);
  },
  biomeAt,
  debugVillage() {
    const info = world.debugVillage?.() || null;
    camera.updateMatrixWorld();
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    const v = new THREE.Vector3(info.world.x, info.world.y + 2, info.world.z);
    v.project(camera);
    info.ndc = { x: v.x, y: v.y, z: v.z };
    info.ground = world.heightAt(info.world.x, info.world.z);
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    info.dir = { x: dir.x, y: dir.y, z: dir.z };
    info.up = { x: camera.up.x, y: camera.up.y, z: camera.up.z };
    info.cam = {
      x: +camera.position.x.toFixed(1),
      y: +camera.position.y.toFixed(1),
      z: +camera.position.z.toFixed(1),
    };
    return info;
  },
};
