import * as THREE from 'three';

function std(color, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.58, metalness: 0.04, ...extra });
}

function mesh(geo, color, extra) {
  const m = new THREE.Mesh(geo, std(color, extra));
  m.castShadow = true;
  return m;
}

function add(parent, obj, x, y, z) {
  obj.position.set(x, y, z);
  parent.add(obj);
  return obj;
}

export function createRider(kind = 'skier') {
  const g = new THREE.Group();
  const isSB = kind === 'snowboarder';
  const jacket = '#2878C8';
  const pants = '#1858C0';

  if (isSB) {
    const board = mesh(new THREE.BoxGeometry(0.34, 0.06, 1.45), '#3A3A44');
    board.position.y = 0.05;
    g.add(board);
  } else {
    for (const sx of [-0.16, 0.16]) {
      const ski = mesh(new THREE.BoxGeometry(0.1, 0.04, 1.55), '#DD2200');
      ski.position.set(sx, 0.04, 0.08);
      g.add(ski);
    }
  }

  add(g, mesh(new THREE.CapsuleGeometry(0.11, 0.38, 4, 10), pants), -0.12, 0.42, 0);
  add(g, mesh(new THREE.CapsuleGeometry(0.11, 0.38, 4, 10), pants), 0.12, 0.42, 0);
  add(g, mesh(new THREE.CapsuleGeometry(0.22, 0.42, 6, 12), jacket), 0, 0.92, 0);
  add(g, mesh(new THREE.SphereGeometry(0.16, 16, 12), '#F0B880'), 0, 1.32, 0.02);

  const helmet = add(g, mesh(new THREE.SphereGeometry(0.19, 16, 12), '#707880'), 0, 1.4, 0);
  helmet.scale.set(1, 0.82, 1.05);
  const goggle = add(g, mesh(new THREE.TorusGeometry(0.12, 0.035, 8, 16), '#4488CC'), 0, 1.34, 0.12);
  goggle.rotation.x = 0.2;

  const armL = add(g, mesh(new THREE.CapsuleGeometry(0.07, 0.34, 4, 8), jacket), -0.3, 0.95, 0.02);
  const armR = add(g, mesh(new THREE.CapsuleGeometry(0.07, 0.34, 4, 8), jacket), 0.3, 0.95, 0.02);
  armL.rotation.z = 0.45;
  armR.rotation.z = -0.45;

  if (!isSB) {
    for (const sx of [-0.34, 0.34]) {
      const pole = mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.9, 6), '#A0A8B4');
      pole.position.set(sx, 0.55, 0.12);
      pole.rotation.x = 0.25;
      g.add(pole);
    }
  }

  g.userData.kind = kind;
  g.userData.arms = [armL, armR];
  return g;
}

export function createYeti() {
  const g = new THREE.Group();
  const fur = '#F4F7FF';
  const fur2 = '#D5DCEC';
  const body = add(g, mesh(new THREE.SphereGeometry(0.95, 22, 16), fur), 0, 1.15, 0);
  body.scale.set(1.05, 1.15, 0.95);
  const belly = add(g, mesh(new THREE.SphereGeometry(0.62, 18, 14), '#FFFFFF'), 0, 1.0, 0.38);
  belly.scale.set(1, 1.05, 0.7);
  add(g, mesh(new THREE.SphereGeometry(0.72, 22, 16), fur), 0, 2.15, 0.05);
  add(g, mesh(new THREE.SphereGeometry(0.22, 12, 10), fur2), -0.62, 2.28, 0);
  add(g, mesh(new THREE.SphereGeometry(0.22, 12, 10), fur2), 0.62, 2.28, 0);
  add(g, mesh(new THREE.SphereGeometry(0.1, 10, 8), '#F0B0C0'), -0.58, 2.22, 0.08);
  add(g, mesh(new THREE.SphereGeometry(0.1, 10, 8), '#F0B0C0'), 0.58, 2.22, 0.08);

  for (const sx of [-0.28, 0.28]) {
    add(g, mesh(new THREE.SphereGeometry(0.16, 12, 10), '#FFFFFF'), sx, 2.22, 0.58);
    add(g, mesh(new THREE.SphereGeometry(0.09, 10, 8), '#3A2A22'), sx, 2.22, 0.7);
    add(g, mesh(new THREE.SphereGeometry(0.035, 8, 6), '#FFFFFF'), sx + 0.03, 2.26, 0.76);
  }
  add(g, mesh(new THREE.SphereGeometry(0.12, 12, 10), '#C9A0C8'), 0, 2.02, 0.66);
  const smile = add(g, mesh(new THREE.TorusGeometry(0.16, 0.035, 8, 14, Math.PI), '#5A3A48'), 0, 1.9, 0.62);
  smile.rotation.x = Math.PI;
  add(g, mesh(new THREE.SphereGeometry(0.12, 10, 8), '#F2A0B4'), -0.38, 2.02, 0.52);
  add(g, mesh(new THREE.SphereGeometry(0.12, 10, 8), '#F2A0B4'), 0.38, 2.02, 0.52);

  const armL = add(g, mesh(new THREE.CapsuleGeometry(0.2, 0.7, 6, 10), fur), -0.95, 1.35, 0.05);
  const armR = add(g, mesh(new THREE.CapsuleGeometry(0.2, 0.7, 6, 10), fur), 0.95, 1.35, 0.05);
  armL.rotation.z = 0.55;
  armR.rotation.z = -0.55;
  const legL = add(g, mesh(new THREE.CapsuleGeometry(0.24, 0.45, 6, 10), fur2), -0.38, 0.42, 0);
  const legR = add(g, mesh(new THREE.CapsuleGeometry(0.24, 0.45, 6, 10), fur2), 0.38, 0.42, 0);

  g.userData.arms = [armL, armR];
  g.userData.legs = [legL, legR];
  g.scale.setScalar(1.15);
  return g;
}

export function poseYeti(yeti, t, baseY, chasing = true) {
  const bounce = chasing ? Math.abs(Math.sin(t * 7.2)) * 0.28 : 0;
  yeti.position.y = baseY + bounce;
  const swing = chasing ? Math.sin(t * 7.2) * 0.45 : 0;
  yeti.userData.arms[0].rotation.x = swing;
  yeti.userData.arms[1].rotation.x = -swing;
  yeti.userData.legs[0].rotation.x = -swing * 0.7;
  yeti.userData.legs[1].rotation.x = swing * 0.7;
}

