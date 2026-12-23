import * as THREE from 'three';

const canvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#f0b27a');
scene.fog = new THREE.Fog('#e8c4a4', 40, 280);

const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.1, 900);
camera.position.set(0, 6, -10);
camera.lookAt(0, 2, 12);

const hemi = new THREE.HemisphereLight('#ffe2b8', '#8aa0b8', 0.85);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffd2a0', 1.55);
sun.position.set(-40, 28, -10);
scene.add(sun);

const snow = new THREE.Mesh(
  new THREE.PlaneGeometry(240, 420, 1, 1),
  new THREE.MeshStandardMaterial({ color: '#f4f7fb', roughness: 0.92, metalness: 0.02 })
);
snow.rotation.x = -Math.PI / 2;
snow.position.z = 80;
scene.add(snow);

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
}
window.addEventListener('resize', resize);

function tick() {
  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}
tick();

window.FrostByte = { ready: true, stage: 'scaffold' };
