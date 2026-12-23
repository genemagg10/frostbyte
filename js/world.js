import * as THREE from 'three';
import { fbm, mulberry32, seedFrom, clamp, lerp, smooth } from './noise.js';

export const CHUNK_LEN = 32;
export const PLAY_HALF = 22;

const BIOMES = [
  { id: 'ridge', name: 'Summit Ridge', len: 380 },
  { id: 'forest', name: 'Pine Hollow', len: 460 },
  { id: 'gorge', name: 'The Gully', len: 400 },
  { id: 'cliff', name: 'Frostbite Drop', len: 260 },
  { id: 'cave', name: 'Crystal Cave', len: 340 },
  { id: 'village', name: 'Lantern Village', len: 500 },
];

const CYCLE = BIOMES.reduce((s, b) => s + b.len, 0);

export function biomeAt(z) {
  const zz = Math.max(0, z);
  let t = zz % CYCLE;
  const lap = Math.floor(zz / CYCLE);
  for (const b of BIOMES) {
    if (t < b.len) {
      return { ...b, local: t, lap, start: zz - t, cycle: CYCLE };
    }
    t -= b.len;
  }
  return { ...BIOMES[0], local: 0, lap, start: zz, cycle: CYCLE };
}

export function heightAt(x, z) {
  const b = biomeAt(z);
  let h = 4200 - z * 0.195;
  h += (fbm(x * 0.018, z * 0.016, 4) - 0.5) * 7.5;
  h += (fbm(x * 0.07, z * 0.06, 3) - 0.5) * 1.6;

  if (b.id === 'ridge') {
    h += 2.4 - Math.abs(x) * 0.035;
    h += Math.sin(z * 0.03) * 0.8;
  } else if (b.id === 'forest') {
    h += (fbm(x * 0.03, z * 0.03, 2) - 0.5) * 2.2;
  } else if (b.id === 'gorge') {
    const wall = smooth(clamp((Math.abs(x) - 14) / 16, 0, 1));
    h += wall * (18 + fbm(x * 0.05, z * 0.04, 2) * 8);
    h -= 1.4;
  } else if (b.id === 'cliff') {
    const lip = smooth(clamp((b.local - 108) / 10, 0, 1)) * (1 - smooth(clamp((b.local - 128) / 16, 0, 1)));
    h += lip * 3.2;
    const drop = smooth(clamp((b.local - 124) / 22, 0, 1));
    h -= drop * 22;
    if (b.local > 156) h -= 6;
  } else if (b.id === 'cave') {
    h += 0.6;
    const wall = smooth(clamp((Math.abs(x) - 11) / 8, 0, 1));
    h += wall * 10;
  } else if (b.id === 'village') {
    const side = smooth(clamp((Math.abs(x) - 20) / 24, 0, 1));
    h -= side * 18;
  }

  if (z > 1500) {
    const side = smooth(clamp((Math.abs(x) - 26) / 30, 0, 1));
    h -= side * Math.min(36, (z - 1500) * 0.018);
  }
  return h;
}

export function slopeAt(x, z) {
  const e = 0.6;
  const hx = heightAt(x + e, z) - heightAt(x - e, z);
  const hz = heightAt(x, z + e) - heightAt(x, z - e);
  return { dx: hx / (2 * e), dz: hz / (2 * e) };
}

function snowMaterial() {
  const mat = new THREE.MeshStandardMaterial({
    color: '#f3f6fb',
    roughness: 0.88,
    metalness: 0.03,
  });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace(
        '#include <dithering_fragment>',
        `
        float sparkN = fract(sin(dot(vWPos.xz, vec2(12.9898, 78.233))) * 43758.5453);
        float spark = pow(max(0.0, dot(normalize(vNormal), normalize(vViewPosition))), 22.0);
        gl_FragColor.rgb += vec3(1.0, 0.96, 0.88) * spark * sparkN * 0.42;
        #include <dithering_fragment>
        `
      );
  };
  return mat;
}

function skyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: new THREE.Color('#2a4d86') },
      mid: { value: new THREE.Color('#f0a36a') },
      bot: { value: new THREE.Color('#ffd7a8') },
    },
    vertexShader: `
      varying vec3 vP;
      void main() {
        vP = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vP;
      uniform vec3 top; uniform vec3 mid; uniform vec3 bot;
      void main() {
        float h = normalize(vP).y;
        vec3 col = mix(bot, mid, smoothstep(-0.08, 0.18, h));
        col = mix(col, top, smoothstep(0.16, 0.72, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

function cloudMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    uniforms: { time: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vP;
      void main() {
        vUv = uv;
        vP = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 vP;
      uniform float time;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float noise(vec2 p){
        vec2 i = floor(p); vec2 f = fract(p);
        float a = hash(i); float b = hash(i+vec2(1,0));
        float c = hash(i+vec2(0,1)); float d = hash(i+vec2(1,1));
        vec2 u = f*f*(3.0-2.0*f);
        return mix(mix(a,b,u.x), mix(c,d,u.x), u.y);
      }
      void main() {
        vec2 p = vP.xz * 0.012 + vec2(time * 0.01, 0.0);
        float n = noise(p) * 0.6 + noise(p * 2.3) * 0.3 + noise(p * 5.1) * 0.1;
        float edge = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x)
                   * smoothstep(0.0, 0.18, vUv.y) * smoothstep(1.0, 0.82, vUv.y);
        float a = smoothstep(0.32, 0.68, n) * 0.9 * edge;
        gl_FragColor = vec4(vec3(0.96, 0.93, 0.90), a);
      }
    `,
  });
}

function makePeakBand(count, height, color, spread) {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.96, metalness: 0 });
  const capMat = new THREE.MeshStandardMaterial({ color: '#f4f8fc', roughness: 0.82 });
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const x = (t - 0.5) * spread + (hashish(i, 9) - 0.5) * 18;
    const z = (hashish(i, 4) - 0.5) * 40;
    const h = height * (0.62 + hashish(i, 2) * 0.55);
    const mesh = new THREE.Mesh(new THREE.ConeGeometry(22 + hashish(i, 3) * 18, h, 9, 4), mat);
    mesh.position.set(x, h * 0.42, z);
    group.add(mesh);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(10 + hashish(i, 5) * 7, h * 0.3, 9, 2), capMat);
    cap.position.set(x, h * 0.78, z);
    group.add(cap);
  }
  return group;
}

function hashish(a, b) {
  const n = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return n - Math.floor(n);
}

function makeTown(scale, warm) {
  const g = new THREE.Group();
  const wall = new THREE.MeshStandardMaterial({ color: '#d9c2a4', roughness: 0.8 });
  const roof = new THREE.MeshStandardMaterial({ color: '#6a3a32', roughness: 0.7 });
  const win = new THREE.MeshStandardMaterial({
    color: '#ffe2a0',
    emissive: warm ? '#ffb14a' : '#000000',
    emissiveIntensity: warm ? 0.85 : 0,
  });
  for (let i = 0; i < 14; i++) {
    const w = 2.2 + hashish(i, 1) * 2.4;
    const h = 2.4 + hashish(i, 2) * 3.2;
    const house = new THREE.Mesh(new THREE.BoxGeometry(w, h, w * 0.8), wall);
    house.position.set((i - 7) * 3.4 * scale, h * 0.5 * scale, (hashish(i, 4) - 0.5) * 8);
    house.scale.setScalar(scale);
    g.add(house);
    const r = new THREE.Mesh(new THREE.ConeGeometry(w * 0.78, 1.6, 4), roof);
    r.rotation.y = Math.PI / 4;
    r.position.set(house.position.x, (h + 0.7) * scale, house.position.z);
    r.scale.setScalar(scale);
    g.add(r);
    const windowMesh = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, 0.08), win);
    windowMesh.position.set(house.position.x, h * 0.45 * scale, house.position.z + w * 0.42 * scale);
    g.add(windowMesh);
  }
  return g;
}

export function createChalet() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(5.2, 3.2, 4.2),
    new THREE.MeshStandardMaterial({ color: '#c9a27a', roughness: 0.78 })
  );
  body.position.y = 1.6;
  body.castShadow = true;
  g.add(body);
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(4.1, 2.2, 4),
    new THREE.MeshStandardMaterial({ color: '#5c322c', roughness: 0.7 })
  );
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 4.1;
  roof.castShadow = true;
  g.add(roof);
  const snowCap = new THREE.Mesh(
    new THREE.ConeGeometry(3.5, 0.7, 4),
    new THREE.MeshStandardMaterial({ color: '#f4f8fc', roughness: 0.84 })
  );
  snowCap.rotation.y = Math.PI / 4;
  snowCap.position.y = 4.85;
  g.add(snowCap);
  const chimney = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 1.1, 0.45),
    new THREE.MeshStandardMaterial({ color: '#6d5348', roughness: 0.86 })
  );
  chimney.position.set(1.3, 4.7, -0.6);
  g.add(chimney);
  const winMat = new THREE.MeshStandardMaterial({
    color: '#ffe7b0',
    emissive: '#ffb24a',
    emissiveIntensity: 1.1,
  });
  for (const x of [-1.4, 1.4]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.9, 0.08), winMat);
    w.position.set(x, 1.7, 2.12);
    g.add(w);
  }
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 1.6, 0.08),
    new THREE.MeshStandardMaterial({ color: '#4a2c22' })
  );
  door.position.set(0, 0.8, 2.12);
  g.add(door);
  return g;
}

function makePine() {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.24, 1.5, 8),
    new THREE.MeshStandardMaterial({ color: '#5a3a24', roughness: 0.9 })
  );
  trunk.position.y = 0.75;
  trunk.castShadow = true;
  g.add(trunk);
  const greens = ['#1f5a38', '#246844', '#2b754c'];
  const snow = new THREE.MeshStandardMaterial({ color: '#eef4fa', roughness: 0.85 });
  for (let i = 0; i < 3; i++) {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(1.55 - i * 0.32, 1.7, 10),
      new THREE.MeshStandardMaterial({ color: greens[i], roughness: 0.82 })
    );
    cone.position.y = 1.7 + i * 0.85;
    cone.castShadow = true;
    g.add(cone);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.2 - i * 0.26, 0.45, 10), snow);
    cap.position.y = 2.25 + i * 0.85;
    g.add(cap);
  }
  return g;
}

function makeRock() {
  const mesh = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.9, 1),
    new THREE.MeshStandardMaterial({ color: '#7a7168', roughness: 0.92 })
  );
  mesh.scale.set(1.2, 0.75, 1);
  mesh.castShadow = true;
  const snow = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 10, 8),
    new THREE.MeshStandardMaterial({ color: '#f4f8fc', roughness: 0.8 })
  );
  snow.position.y = 0.45;
  snow.scale.set(1.1, 0.35, 1);
  mesh.add(snow);
  return mesh;
}

function makeFlag(color) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 2.2, 6),
    new THREE.MeshStandardMaterial({ color: '#f2f2f2' })
  );
  pole.position.y = 1.1;
  g.add(pole);
  const cloth = new THREE.Mesh(
    new THREE.PlaneGeometry(0.7, 0.42),
    new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide })
  );
  cloth.position.set(0.38, 1.85, 0);
  g.add(cloth);
  return g;
}

function makePickup(type) {
  const colors = { boost: '#FFD700', shield: '#00FF7F', magnet: '#87CEEB', cocoa: '#C9844A', flake: '#E8F6FF' };
  const mesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(type === 'flake' ? 0.38 : 0.55, 0),
    new THREE.MeshStandardMaterial({
      color: colors[type],
      emissive: colors[type],
      emissiveIntensity: 0.35,
      roughness: 0.35,
    })
  );
  mesh.castShadow = true;
  return mesh;
}

function makeRamp() {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 0.35, 5.4),
    new THREE.MeshStandardMaterial({ color: '#e8eef6', roughness: 0.7 })
  );
  mesh.rotation.x = -0.38;
  mesh.position.y = 0.7;
  mesh.castShadow = true;
  return mesh;
}

export function createWorld(scene, quality) {
  const segsX = quality === 'low' ? 16 : quality === 'med' ? 24 : 36;
  const segsZ = quality === 'low' ? 12 : quality === 'med' ? 16 : 22;
  const ahead = quality === 'low' ? 7 : 10;
  const behind = 3;
  const snowMat = snowMaterial();
  const chunks = new Map();
  const propsRoot = new THREE.Group();
  scene.add(propsRoot);

  const sky = new THREE.Mesh(new THREE.SphereGeometry(700, 24, 16), skyMaterial());
  scene.add(sky);

  const clouds = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400, 1, 1), cloudMaterial());
  clouds.rotation.x = -Math.PI / 2;
  scene.add(clouds);

  const peaksFar = makePeakBand(13, 88, '#8aa0b4', 640);
  const peaksMid = makePeakBand(9, 58, '#73889c', 420);
  scene.add(peaksFar);
  scene.add(peaksMid);

  const townA = makeTown(2.4, true);
  const townB = makeTown(1.8, true);
  const townC = makeTown(1.5, true);
  scene.add(townA);
  scene.add(townB);
  scene.add(townC);

  const village = new THREE.Group();
  scene.add(village);
  for (let i = 0; i < 16; i++) {
    const c = createChalet();
    const side = i % 2 === 0 ? -1 : 1;
    c.position.set(side * (34 + (i % 5) * 5), 0, i * 18);
    c.rotation.y = side > 0 ? -0.5 : 0.5;
    c.scale.setScalar(1.7);
    village.add(c);
  }

  const caveRoot = new THREE.Group();
  scene.add(caveRoot);
  const iceMat = new THREE.MeshStandardMaterial({
    color: '#9fd8ff',
    roughness: 0.25,
    metalness: 0.05,
    transparent: true,
    opacity: 0.55,
    emissive: '#3aa0d8',
    emissiveIntensity: 0.25,
  });
  const caveBits = [];
  for (let k = 0; k < 6; k++) {
    const ceil = new THREE.Mesh(new THREE.BoxGeometry(26, 0.6, 14), iceMat);
    const left = new THREE.Mesh(new THREE.BoxGeometry(1.2, 9, 14), iceMat);
    const right = new THREE.Mesh(new THREE.BoxGeometry(1.2, 9, 14), iceMat);
    caveRoot.add(ceil, left, right);
    caveBits.push({ ceil, left, right });
  }
  caveRoot.visible = false;

  const obstacles = [];
  const pickups = [];
  const ramps = [];

  function buildChunk(index) {
    const z0 = index * CHUNK_LEN;
    const geo = new THREE.PlaneGeometry(PLAY_HALF * 2 + 70, CHUNK_LEN, segsX, segsZ);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = z0 + CHUNK_LEN / 2 + pos.getZ(i);
      pos.setY(i, heightAt(x, z));
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, snowMat);
    mesh.receiveShadow = true;
    mesh.position.z = z0 + CHUNK_LEN / 2;
    scene.add(mesh);

    const group = new THREE.Group();
    propsRoot.add(group);
    const rand = mulberry32(seedFrom(index, 17));
    const midZ = z0 + CHUNK_LEN * 0.5;
    const biome = biomeAt(midZ);
    const dens = biome.id === 'forest' ? 1 : biome.id === 'ridge' ? 0.35 : biome.id === 'cave' ? 0.08 : biome.id === 'village' ? 0.4 : 0.55;
    const treeN = Math.floor((quality === 'low' ? 5 : 9) * dens + rand() * 3);
    const rockN = Math.floor((biome.id === 'gorge' ? 6 : 3) + rand() * 2);

    for (let i = 0; i < treeN; i++) {
      const x = (rand() * 2 - 1) * (biome.id === 'gorge' || biome.id === 'cave' ? 10 : 28);
      const z = z0 + 2 + rand() * (CHUNK_LEN - 4);
      if (Math.abs(x) < 5.5) continue;
      const tree = makePine();
      const s = 0.85 + rand() * 0.7;
      tree.scale.setScalar(s);
      tree.position.set(x, heightAt(x, z), z);
      group.add(tree);
      obstacles.push({ type: 'tree', x, z, r: 0.85 * s, mesh: tree, hit: false, near: false });
    }
    for (let i = 0; i < rockN; i++) {
      const x = (rand() * 2 - 1) * (biome.id === 'gorge' ? 11 : 24);
      const z = z0 + 2 + rand() * (CHUNK_LEN - 4);
      const rock = makeRock();
      const s = 0.7 + rand() * 0.9;
      rock.scale.multiplyScalar(s);
      rock.position.set(x, heightAt(x, z) + 0.2, z);
      group.add(rock);
      obstacles.push({ type: 'rock', x, z, r: 0.9 * s, mesh: rock, hit: false, near: false });
    }
    if (biome.id === 'forest' || biome.id === 'ridge') {
      if (rand() < 0.55) {
        const z = z0 + 8 + rand() * 12;
        const gap = 3.4;
        const left = makeFlag('#e24b4b');
        const right = makeFlag('#3d7dff');
        left.position.set(-gap, heightAt(-gap, z), z);
        right.position.set(gap, heightAt(gap, z), z);
        group.add(left, right);
        obstacles.push({ type: 'gate', x: 0, z, r: gap, mesh: left, hit: false, near: false, scored: false });
      }
    }
    if (rand() < 0.42) {
      const types = ['boost', 'shield', 'magnet', 'cocoa', 'flake', 'flake'];
      const type = types[Math.floor(rand() * types.length)];
      const x = (rand() * 2 - 1) * 10;
      const z = z0 + 6 + rand() * 18;
      const mesh = makePickup(type);
      mesh.position.set(x, heightAt(x, z) + 1.3, z);
      group.add(mesh);
      pickups.push({ type, x, z, mesh, taken: false });
    }
    if (rand() < 0.38) {
      const x = (rand() * 2 - 1) * 8;
      const z = z0 + 10 + rand() * 10;
      const ramp = makeRamp();
      ramp.position.set(x, heightAt(x, z), z);
      group.add(ramp);
      ramps.push({ x, z, mesh: ramp, used: false });
    }

    chunks.set(index, { mesh, group, index });
  }

  function dropChunk(index) {
    const c = chunks.get(index);
    if (!c) return;
    scene.remove(c.mesh);
    c.mesh.geometry.dispose();
    propsRoot.remove(c.group);
    chunks.delete(index);
    for (let i = obstacles.length - 1; i >= 0; i--) {
      if (obstacles[i].mesh && (obstacles[i].mesh.parent === c.group || obstacles[i].mesh.parent?.parent === c.group)) {
        obstacles.splice(i, 1);
      }
    }
    for (let i = ramps.length - 1; i >= 0; i--) {
      if (ramps[i].mesh.parent === c.group) ramps.splice(i, 1);
    }
    for (let i = pickups.length - 1; i >= 0; i--) {
      if (pickups[i].mesh.parent === c.group) pickups.splice(i, 1);
    }
  }

  function sync(playerZ) {
    const i0 = Math.floor(playerZ / CHUNK_LEN);
    const want = new Set();
    for (let i = i0 - behind; i <= i0 + ahead; i++) {
      if (i < 0) continue;
      want.add(i);
      if (!chunks.has(i)) buildChunk(i);
    }
    for (const idx of [...chunks.keys()]) {
      if (!want.has(idx)) dropChunk(idx);
    }
    for (let i = obstacles.length - 1; i >= 0; i--) {
      if (obstacles[i].z < playerZ - 50) obstacles.splice(i, 1);
    }
    for (let i = ramps.length - 1; i >= 0; i--) {
      if (ramps[i].z < playerZ - 50) ramps.splice(i, 1);
    }
    for (let i = pickups.length - 1; i >= 0; i--) {
      if (pickups[i].z < playerZ - 40 || pickups[i].taken) pickups.splice(i, 1);
    }
    for (const p of pickups) {
      if (p.mesh) p.mesh.rotation.y += 0.04;
    }
  }

  function update(playerZ, time) {
    sync(playerZ);
    const h = heightAt(0, playerZ);
    sky.position.set(0, h, playerZ);
    clouds.position.set(0, h - 42, playerZ + 30);
    clouds.material.uniforms.time.value = time;
    peaksFar.position.set(0, h - 78, playerZ + 560);
    peaksMid.position.set(0, h - 52, playerZ + 340);
    townA.position.set(-78, h - 34, playerZ + 250);
    townB.position.set(92, h - 38, playerZ + 310);
    townC.position.set(-20, h - 46, playerZ + 380);

    const villageStart = 1680;
    const showVillage = playerZ > 1480 && biomeAt(playerZ).id !== 'cave';
    village.visible = showVillage;
    if (showVillage) {
      const approach = clamp((playerZ - 1480) / 420, 0, 1);
      const baseZ = Math.max(villageStart, playerZ + 70 - approach * 28);
      village.children.forEach((c, i) => {
        const side = i % 2 === 0 ? -1 : 1;
        const z = baseZ + i * 14;
        const x = side * (18 + (i % 4) * 2.8);
        c.position.set(x, heightAt(x, z) - 0.4, z);
        c.scale.setScalar(1.85 + approach * 0.4);
      });
    }

    const b = biomeAt(playerZ);
    caveRoot.visible = b.id === 'cave';
    if (caveRoot.visible) {
      caveBits.forEach((bit, k) => {
        const z = playerZ + k * 14;
        const y = heightAt(0, z);
        bit.ceil.position.set(0, y + 7.6, z);
        bit.ceil.scale.set(1, 1, 1.15);
        bit.left.position.set(-12.2, y + 3.6, z);
        bit.right.position.set(12.2, y + 3.6, z);
      });
    }
  }

  return {
    update,
    obstacles,
    pickups,
    ramps,
    heightAt,
    biomeAt,
    slopeAt,
    debugVillage() {
      village.updateMatrixWorld(true);
      const c = village.children[0];
      const wp = new THREE.Vector3();
      c.getWorldPosition(wp);
      return {
        visible: village.visible,
        parent: !!village.parent,
        childVisible: c.visible,
        childCount: c.children.length,
        world: { x: +wp.x.toFixed(1), y: +wp.y.toFixed(1), z: +wp.z.toFixed(1) },
        kids: village.children.slice(0, 4).map((ch) => ({
          x: +ch.position.x.toFixed(1),
          y: +ch.position.y.toFixed(1),
          z: +ch.position.z.toFixed(1),
        })),
      };
    },
  };
}
