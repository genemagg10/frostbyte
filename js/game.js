import * as THREE from 'three';
import { createWorld, heightAt, biomeAt } from './world.js';
import { createRider, createYeti, poseYeti } from './models.js';
import { createInput } from './input.js';
import { createHud } from './hud.js';
import { unlockAudio, setWind, sfx } from './audio.js';
import { createFx } from './fx.js';
import { clamp } from './noise.js';

const canvas = document.getElementById('view');
const quality = (window.innerWidth < 700 || matchMedia('(pointer: coarse)').matches) ? 'med' : 'high';
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: quality !== 'low', powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality === 'high' ? 1.75 : 1.35));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.28;
renderer.shadowMap.enabled = quality === 'high';
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog('#f0c9a4', 90, quality === 'high' ? 780 : 480);
const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.1, 1200);
scene.add(new THREE.HemisphereLight('#ffe6c4', '#c5d4e4', 1.15));
const sun = new THREE.DirectionalLight('#ffd0a0', 2.15);
sun.position.set(-50, 36, -18);
sun.castShadow = quality === 'high';
scene.add(sun);
scene.add(sun.target);

const world = createWorld(scene, quality);
const input = createInput();
const hud = createHud();
const fx = createFx();
let flakeCount = 0;

let ride = 'skier';
let easy = false;
let rider = createRider(ride);
scene.add(rider);
const yeti = createYeti();
scene.add(yeti);

const bestKey = 'frostbyte_best_score';
let best = parseInt(localStorage.getItem(bestKey) || '0', 10);
hud.setBest(best);

const state = {
  mode: 'title',
  x: 0, z: 8, y: 0, vy: 0, speed: 16, heading: 0,
  air: 0, spin: 0, flip: 0, crash: 0, scoop: 0, intro: 0,
  score: 0, combo: 1, comboTimer: 0, distance: 0,
  yetiGap: 72, shield: 0, boost: 0, magnet: 0, cocoa: 0,
};

function resetRun() {
  Object.assign(state, {
    mode: 'intro', x: 0, z: 8, vy: 0, speed: easy ? 13 : 16, heading: 0,
    air: 0, spin: 0, flip: 0, crash: 0, scoop: 0, intro: 2.6,
    score: 0, combo: 1, comboTimer: 0, distance: 0,
    yetiGap: easy ? 78 : 56, shield: 0, boost: 0, magnet: 0, cocoa: 0,
  });
  hud.hideOver();
  document.getElementById('title').classList.add('hidden');
}

function addScore(base, label) {
  state.combo = Math.min(8, state.combo + 0.25);
  state.comboTimer = 2.4;
  const gained = Math.round(base * state.combo);
  state.score += gained;
  if (label) hud.pop(label.startsWith('+') ? label : `+${gained.toLocaleString()} ${label}`);
}

function crash() {
  if (state.shield > 0) {
    state.shield = 0;
    hud.pop('Shield!');
    return;
  }
  sfx.crash();
  state.crash = 1.1;
  state.speed *= 0.38;
  state.yetiGap = Math.max(4, state.yetiGap - (easy ? 8 : 14));
  hud.pop('Powder!');
}

function bindTitle() {
  document.querySelectorAll('[data-ride]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ride = btn.dataset.ride;
      document.querySelectorAll('[data-ride]').forEach((b) => b.classList.toggle('active', b === btn));
      scene.remove(rider);
      rider = createRider(ride);
      scene.add(rider);
    });
  });
  document.querySelectorAll('[data-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      easy = btn.dataset.mode === 'easy';
      document.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('active', b === btn));
    });
  });
  document.getElementById('playBtn').addEventListener('click', () => { unlockAudio(); resetRun(); });
  document.getElementById('againBtn').addEventListener('click', () => { unlockAudio(); resetRun(); });
}
bindTitle();

function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight, false);
}
window.addEventListener('resize', resize);

const clock = new THREE.Clock();
camera.position.set(0, heightAt(0, 0) + 4.2, -9.4);

function tick() {
  const dt = Math.min(0.05, clock.getDelta());
  const t = clock.elapsedTime;
  const yGround = heightAt(state.x, state.z);
  const sample = input.sample();

  if (state.mode === 'intro') {
    state.intro -= dt;
    state.z += 6 * dt;
    state.distance = state.z;
    if (state.intro <= 0) state.mode = 'play';
  } else if (state.mode === 'play' || state.mode === 'crash') {
    if (state.crash > 0) {
      state.crash -= dt;
      state.speed = Math.max(8, state.speed);
    } else {
      const slope = 0.195;
      state.speed += (slope * 18 + (sample.tuck ? 6 : 0) - (sample.brake ? 8 : 0)) * dt;
      state.speed = clamp(state.speed + (state.boost > 0 ? 10 : 0) * dt, 8, easy ? 28 : 38);
      state.heading += sample.steer * (state.air > 0 ? 1.8 : 1.35) * dt;
      if (sample.jump) {
        if (state.air <= 0) {
          state.vy = 7.2;
          state.air = 0.01;
          sfx.jump();
        } else if (Math.abs(sample.steer) > 0.2) state.spin += Math.sign(sample.steer) * Math.PI * 2;
        else state.flip += Math.PI * 2;
      }
    }

    state.x += Math.sin(state.heading) * state.speed * dt;
    state.z += Math.cos(state.heading) * state.speed * dt;
    state.x = clamp(state.x, -20, 20);
    state.distance = state.z;
    state.vy -= 18 * dt;
    state.y = Math.max(0, state.y + state.vy * dt);
    if (state.y <= 0 && state.vy < 0) {
      if (state.air > 0.35) {
        addScore(180 + state.air * 220, `${state.air.toFixed(1)} s air`);
        if (state.flip >= Math.PI * 1.6) addScore(6400, 'Backflip');
        if (Math.abs(state.spin) >= Math.PI * 1.6) addScore(2200, 'Spin');
      }
      if (state.air > 0.2) sfx.land();
      state.y = 0; state.vy = 0; state.air = 0; state.spin = 0; state.flip = 0;
    } else if (state.y > 0) state.air += dt;

    for (const ramp of world.ramps) {
      if (!ramp.used && Math.hypot(ramp.x - state.x, ramp.z - state.z) < 2.4 && state.y < 0.4) {
        state.vy = 8.4; state.air = 0.01; ramp.used = true;
      }
    }
    for (const obs of world.obstacles) {
      if (obs.type === 'gate') {
        if (!obs.scored && Math.abs(obs.z - state.z) < 1.2 && Math.abs(state.x) < obs.r) {
          obs.scored = true; addScore(400, 'Gate');
        }
        continue;
      }
      const d = Math.hypot(obs.x - state.x, obs.z - state.z);
      if (d < obs.r + 0.7 && state.y < 1.1 && state.crash <= 0) crash();
      else if (!obs.near && d < obs.r + 2.1 && d > obs.r + 0.8) {
        obs.near = true; addScore(250, 'Near miss');
      }
    }
    for (const p of world.pickups) {
      if (p.taken) continue;
      let dx = p.x - state.x, dz = p.z - state.z;
      if (state.magnet > 0 && Math.hypot(dx, dz) < 14) {
        p.x -= dx * 3 * dt; p.z -= dz * 3 * dt;
        p.mesh.position.x = p.x; p.mesh.position.z = p.z;
      }
      if (Math.hypot(p.x - state.x, p.z - state.z) < 1.6) {
        p.taken = true; p.mesh.visible = false;
        sfx.pickup();
        if (p.type === 'flake') {
          addScore(120, 'Snowflake');
          flakeCount += 1;
          if (flakeCount === 5) fx.egg('❄');
        }
        if (p.type === 'boost') { state.boost = 3.2; addScore(300, 'Boost'); }
        if (p.type === 'shield') { state.shield = 8; addScore(300, 'Shield'); }
        if (p.type === 'magnet') { state.magnet = 7; addScore(300, 'Magnet'); }
        if (p.type === 'cocoa') { state.yetiGap += 22; addScore(400, 'Cocoa!'); }
      }
    }

    state.boost = Math.max(0, state.boost - dt);
    state.shield = Math.max(0, state.shield - dt);
    state.magnet = Math.max(0, state.magnet - dt);
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) state.combo = Math.max(1, state.combo - dt * 0.6);
    state.score += state.speed * dt * 2;

    const yetiSpeed = (easy ? 14.2 : 16.4) + state.distance / 900;
    state.yetiGap += (state.speed - yetiSpeed) * dt;
    if (state.crash > 0) state.yetiGap -= 6 * dt;
    if (state.yetiGap < 2.6) {
      state.mode = 'scoop';
      state.scoop = 2.2;
      sfx.scoop();
    }
  } else if (state.mode === 'scoop') {
    state.scoop -= dt;
    if (state.scoop <= 0) {
      state.mode = 'over';
      if (state.score > best) {
        best = Math.floor(state.score);
        localStorage.setItem(bestKey, String(best));
      }
      hud.showOver({ caught: true, distance: state.distance, score: state.score, best });
    }
  }

  const y = heightAt(state.x, state.z) + state.y;
  rider.position.set(state.x, y, state.z);
  rider.rotation.y = state.heading;
  rider.rotation.z = -sample.steer * 0.28;
  rider.rotation.x = state.flip;
  if (state.scoop > 0) rider.position.y += (2.2 - state.scoop) * 0.8;

  const yetiZ = state.z - state.yetiGap;
  yeti.position.x = state.x * 0.35;
  yeti.position.z = yetiZ;
  poseYeti(yeti, t, heightAt(yeti.position.x, yetiZ), state.mode !== 'over');
  if (state.mode === 'scoop') {
    yeti.position.z = state.z - 1.6;
    yeti.rotation.y = Math.PI;
  } else yeti.rotation.y = 0;

  world.update(state.z, t);
  const biome = biomeAt(state.z);
  if (state.mode !== 'title') hud.showBiome(biome.name);

  const kmh = state.speed * 3.6;
  let fov = 64 + clamp((kmh - 50) / 8, 0, 18);
  camera.fov += (fov - camera.fov) * 0.08;
  camera.updateProjectionMatrix();

  if (state.mode === 'intro') {
    const k = 1 - state.intro / 2.6;
    if (k < 0.45) {
      camera.position.set(yeti.position.x - 3.2, yeti.position.y + 3.1, yeti.position.z - 6.5);
      camera.lookAt(state.x, y + 1.3, state.z + 4);
    } else {
      camera.position.lerp(new THREE.Vector3(state.x, y + 4.2, state.z - 9.4), 0.12);
      camera.lookAt(state.x, y + 1.2, state.z + 18);
    }
  } else {
    camera.position.lerp(new THREE.Vector3(state.x * 0.3, y + 4.2, state.z - 9.4), 0.16);
    camera.lookAt(state.x, y + 1.2, state.z + 18);
    camera.rotation.z += -sample.steer * 0.08;
    if (!reduced && (kmh > 120 || state.crash > 0 || state.yetiGap < 16)) {
      camera.position.x += (Math.random() - 0.5) * 0.08;
      camera.position.y += (Math.random() - 0.5) * 0.06;
    }
  }

  sun.position.set(state.x - 50, y + 36, state.z - 18);
  sun.target.position.set(state.x, y, state.z + 10);
  hud.update({
    score: state.score, combo: state.combo, distance: state.distance,
    altitude: 4200 - state.distance * 0.195, kmh, yetiGap: state.yetiGap,
    powerLabel: state.boost > 0 ? 'BOOST' : state.shield > 0 ? 'SHIELD' : state.magnet > 0 ? 'MAGNET' : '',
  }, dt);

  setWind(kmh, state.mode === 'play' || state.mode === 'intro');
  fx.draw(kmh);
  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}
tick();

window.FrostByte = {
  ready: true,
  stage: 'play',
  start: resetRun,
  setDistance(d) {
    state.z = d;
    state.distance = d;
    state.intro = 0;
    state.mode = 'play';
    const y = heightAt(state.x, state.z);
    camera.position.set(state.x, y + 4.2, state.z - 9.4);
    camera.lookAt(state.x, y + 1.2, state.z + 18);
  },
  lookBack() {
    camera.position.set(yeti.position.x - 3.2, yeti.position.y + 3.1, yeti.position.z - 6.5);
    camera.lookAt(state.x, heightAt(state.x, state.z) + 1.3, state.z + 4);
  },
  biomeAt,
};
