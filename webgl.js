// Bold WebGL hero scene (Three.js via CDN import map in index.html).
// Layered above the 2D canvas backdrop (#bg3d), which remains the fallback
// if WebGL or the CDN module is unavailable (e.g. offline preview).
import * as THREE from 'three';

const canvas = document.getElementById('webgl3d');
if (canvas && window.WebGLRenderingContext) {
  try {
    initWebGL(canvas);
  } catch (err) {
    console.warn('WebGL hero unavailable, keeping 2D canvas backdrop.', err);
  }
}

function initWebGL(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 0, 7.2);

  // Lights for the metallic knot.
  scene.add(new THREE.AmbientLight(0xffffff, 0.55));
  const key = new THREE.DirectionalLight(0xffa04d, 2.4);
  key.position.set(4, 3, 5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xff4d8d, 1.8);
  rim.position.set(-4, -2, 3);
  scene.add(rim);
  const fill = new THREE.PointLight(0x7a3fff, 18, 30);
  fill.position.set(0, -3, 2);
  scene.add(fill);

  const group = new THREE.Group();
  scene.add(group);

  // Hero model: metallic torus knot (the bold centerpiece).
  const knot = new THREE.Mesh(
    new THREE.TorusKnotGeometry(1.12, 0.36, 200, 28),
    new THREE.MeshStandardMaterial({ color: 0xff7a18, metalness: 0.85, roughness: 0.28 })
  );
  group.add(knot);

  // Wireframe icosahedron shell rotating the other way.
  const shell = new THREE.Mesh(
    new THREE.IcosahedronGeometry(2.05, 1),
    new THREE.MeshBasicMaterial({ color: 0xff4d8d, wireframe: true, transparent: true, opacity: 0.32 })
  );
  group.add(shell);

  // Tilted orbit ring.
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(2.55, 0.035, 10, 140),
    new THREE.MeshBasicMaterial({ color: 0xffa04d, transparent: true, opacity: 0.75 })
  );
  ring.rotation.set(1.15, 0.3, 0.2);
  group.add(ring);

  // Particle sphere shell around the model.
  const pCount = 900;
  const pPos = new Float32Array(pCount * 3);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < pCount; i++) {
    const y = 1 - (i / (pCount - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = golden * i;
    pPos[i * 3] = Math.cos(theta) * r * 2.75;
    pPos[i * 3 + 1] = y * 2.75;
    pPos[i * 3 + 2] = Math.sin(theta) * r * 2.75;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const particles = new THREE.Points(
    pGeo,
    new THREE.PointsMaterial({ color: 0xffb066, size: 0.05, transparent: true, opacity: 0.75 })
  );
  group.add(particles);

  // Orbiting moons (orange / pink / white).
  const moons = [];
  const moonSpecs = [
    { r: 2.55, s: 0.16, c: 0xff7a18, speed: 0.9, phase: 0 },
    { r: 2.55, s: 0.12, c: 0xff4d8d, speed: 0.9, phase: 2.1 },
    { r: 2.9, s: 0.09, c: 0xffffff, speed: -0.55, phase: 4.2 },
  ];
  for (const spec of moonSpecs) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(spec.s, 20, 20), new THREE.MeshBasicMaterial({ color: spec.c }));
    moons.push({ mesh: m, ...spec });
    group.add(m);
  }

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let tx = 0, ty = 0, mx = 0, my = 0;
  window.addEventListener('mousemove', (e) => {
    tx = e.clientX / window.innerWidth - 0.5;
    ty = e.clientY / window.innerHeight - 0.5;
  });

  function layout() {
    const aspect = window.innerWidth / window.innerHeight;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    if (aspect < 0.85) {
      group.position.set(0, 1.35, 0);
      group.scale.setScalar(0.62);
    } else if (aspect < 1.25) {
      group.position.set(1.35, 0.5, 0);
      group.scale.setScalar(0.8);
    } else {
      // Shifted right + slightly smaller so hero description text stays clear.
      group.position.set(2.7, 0.2, 0);
      group.scale.setScalar(0.92);
    }
  }
  layout();
  window.addEventListener('resize', layout);

  // First successful frame: mark body, fade the 2D sphere back (stars/cube stay subtle).
  document.body.classList.add('webgl-on');

  const clock = new THREE.Clock();
  function tick() {
    const t = clock.getElapsedTime();
    mx += (tx - mx) * 0.045;
    my += (ty - my) * 0.045;

    knot.rotation.x = t * 0.32;
    knot.rotation.y = t * 0.42;
    shell.rotation.x = -t * 0.16;
    shell.rotation.y = -t * 0.21;
    particles.rotation.y = t * 0.07;
    ring.rotation.z = t * 0.12;
    for (const moon of moons) {
      const a = t * moon.speed + moon.phase;
      moon.mesh.position.set(Math.cos(a) * moon.r, Math.sin(a * 1.3) * 0.55, Math.sin(a) * moon.r * 0.55);
    }
    group.rotation.y = mx * 0.85;
    group.rotation.x = my * 0.55;

    // Fade the WebGL layer down as the visitor scrolls into the content.
    // Base opacity respects the theme (calmer in light mode, live toggle-safe).
    const fade = THREE.MathUtils.clamp(1 - window.scrollY / 1100, 0.3, 1);
    const base = document.body.classList.contains('light') ? 0.48 : 0.92;
    canvas.style.opacity = String(base * fade);

    renderer.render(scene, camera);
    if (!reduced) requestAnimationFrame(tick);
  }
  tick();
}
