// Portfolio interactions: typing roles, counters, filters, reveal, theme.

const roles = [
  "verifiable AI agents",
  "fail-closed execution systems",
  "deterministic evaluation pipelines",
  "robot intelligence you own",
];
let roleIndex = 0;
const typedEl = document.getElementById("typed");

function typeRole() {
  const word = roles[roleIndex % roles.length];
  let i = 0;
  typedEl.textContent = "";
  const typer = setInterval(() => {
    typedEl.textContent = word.slice(0, ++i);
    if (i >= word.length) {
      clearInterval(typer);
      setTimeout(() => {
        roleIndex += 1;
        typeRole();
      }, 2200);
    }
  }, 45);
}
typeRole();

// Animated counters when hero stats scroll into view.
const counters = document.querySelectorAll("[data-count]");
const counterObs = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    const el = entry.target;
    counterObs.unobserve(el);
    const target = parseFloat(el.dataset.count);
    const decimals = parseInt(el.dataset.decimals || "0", 10);
    const start = performance.now();
    const tick = (now) => {
      const p = Math.min(1, (now - start) / 1200);
      el.textContent = (target * p).toFixed(decimals);
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}, { threshold: 0.4 });
counters.forEach((el) => counterObs.observe(el));

// Project filter chips.
document.querySelectorAll(".chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    document.querySelectorAll(".chip").forEach((c) => c.classList.remove("active"));
    chip.classList.add("active");
    const filter = chip.dataset.filter;
    document.querySelectorAll(".card[data-tags]").forEach((card) => {
      const show = filter === "all" || card.dataset.tags.split(" ").includes(filter);
      card.classList.toggle("hidden", !show);
    });
  });
});

// Scroll reveal.
const revealObs = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) entry.target.classList.add("visible");
  });
}, { threshold: 0.12 });
document.querySelectorAll(".reveal").forEach((el) => revealObs.observe(el));

// Theme toggle (persisted).
const toggle = document.getElementById("theme-toggle");
if (localStorage.getItem("theme") === "light") document.body.classList.add("light");
toggle.addEventListener("click", () => {
  document.body.classList.toggle("light");
  localStorage.setItem(
    "theme",
    document.body.classList.contains("light") ? "light" : "dark"
  );
});

// --- 3D tilt on cards ---
document.querySelectorAll(".card").forEach((card) => {
  card.addEventListener("mousemove", (e) => {
    const r = card.getBoundingClientRect();
    const dx = (e.clientX - r.left) / r.width - 0.5;
    const dy = (e.clientY - r.top) / r.height - 0.5;
    card.style.transform = `rotateY(${(dx * 10).toFixed(2)}deg) rotateX(${(-dy * 10).toFixed(2)}deg) translateZ(4px)`;
  });
  card.addEventListener("mouseleave", () => {
    card.style.transform = "";
  });
});

// --- 3D backdrop: glowing point-sphere + orbit rings + wireframe cube + starfield (pure canvas) ---
(function init3d() {
  const canvas = document.getElementById("bg3d");
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext("2d");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let W = 0, H = 0;
  function resize() {
    W = canvas.width = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener("resize", resize);

  // Fibonacci sphere points + near-neighbour edges (dense + large).
  const N = 180, pts = [], edges = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = golden * i;
    pts.push([Math.cos(theta) * r, y, Math.sin(theta) * r]);
  }
  for (let i = 0; i < N; i++) {
    const near = pts
      .map((p, j) => [j, Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1], p[2] - pts[i][2])])
      .filter(([, d]) => d > 0)
      .sort((a, b) => a[1] - b[1])
      .slice(0, 3);
    near.forEach(([j]) => { if (i < j) edges.push([i, j]); });
  }
  const cubeEdges = [
    [-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1],
  ];
  const cubePairs = [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];

  // Orbit rings (atom-style) around the sphere: two tilted circles.
  const rings = [];
  for (let r = 0; r < 2; r++) {
    const ringPts = [];
    for (let i = 0; i < 90; i++) {
      const a = (i / 90) * Math.PI * 2;
      ringPts.push([Math.cos(a) * 1.38, Math.sin(a) * 1.38, 0]);
    }
    rings.push({ pts: ringPts, tiltX: r === 0 ? 0.9 : 0.35, tiltZ: r === 0 ? 0.4 : -0.35, dir: r === 0 ? 1 : -1, phase: r * 1.7 });
  }

  // Twinkling starfield spread over the whole backdrop.
  let stars = [];
  function seedStars() {
    stars = [];
    const count = Math.min(130, Math.floor((W * H) / 13000));
    for (let i = 0; i < count; i++) {
      stars.push([Math.random() * W, Math.random() * H, Math.random(), Math.random() * Math.PI * 2]);
    }
  }
  seedStars();
  window.addEventListener("resize", seedStars);

  let mx = 0, my = 0, tx = 0, ty = 0, t = 0;
  window.addEventListener("mousemove", (e) => {
    tx = e.clientX / window.innerWidth - 0.5;
    ty = e.clientY / window.innerHeight - 0.5;
  });

  function project(p, cx, cy, scale, speed = 0.0004) {
    const [x, y, z] = p;
    const cosY = Math.cos(t * speed + mx * 0.9), sinY = Math.sin(t * speed + mx * 0.9);
    const cosX = Math.cos(0.5 + my * 0.8), sinX = Math.sin(0.5 + my * 0.8);
    const x1 = x * cosY + z * sinY;
    const z1 = -x * sinY + z * cosY;
    const y2 = y * cosX - z1 * sinX;
    const z2 = y * sinX + z1 * cosX;
    const f = scale / (3.2 - z2);
    return [cx + x1 * f, cy + y2 * f, z2];
  }

  function ringPoint(p, ring) {
    const a = t * 0.0011 * ring.dir + ring.phase;
    const cosA = Math.cos(a), sinA = Math.sin(a);
    const x1 = p[0] * cosA - p[1] * sinA;
    const y1 = p[0] * sinA + p[1] * cosA;
    const cosX = Math.cos(ring.tiltX), sinX = Math.sin(ring.tiltX);
    const y2 = y1 * cosX;
    const z2 = y1 * sinX;
    const cosZ = Math.cos(ring.tiltZ), sinZ = Math.sin(ring.tiltZ);
    return [x1 * cosZ - y2 * sinZ, x1 * sinZ + y2 * cosZ, z2];
  }

  function draw() {
    mx += (tx - mx) * 0.06;
    my += (ty - my) * 0.06;
    const light = document.body.classList.contains("light");
    ctx.clearRect(0, 0, W, H);
    const cx = W * (W < 700 ? 0.7 : 0.77), cy = H * 0.4, scale = Math.min(W, H) * 1.05;
    const orange = light ? "232,93,4" : "255,122,24";
    const pink = light ? "219,39,119" : "255,77,141";

    // Starfield (twinkles, drifts slightly with the mouse).
    for (const [sx, sy, sd, ph] of stars) {
      const tw = 0.55 + 0.45 * Math.sin(t * 0.002 + ph);
      const alpha = (light ? 0.08 : 0.16) + 0.32 * sd * tw;
      ctx.fillStyle = `rgba(${sd > 0.82 ? pink : orange},${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sx + mx * 16 * sd, sy + my * 12 * sd, 0.8 + sd * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }

    const proj = pts.map((p) => project(p, cx, cy, scale));
    ctx.lineWidth = 1.2;
    for (const [a, b] of edges) {
      const alpha = 0.1 + 0.24 * ((proj[a][2] + 1) / 2);
      ctx.strokeStyle = `rgba(${a % 5 === 0 ? pink : orange},${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(proj[a][0], proj[a][1]);
      ctx.lineTo(proj[b][0], proj[b][1]);
      ctx.stroke();
    }

    // Orbit rings around the sphere (drawn before the dots so the sphere sits inside).
    rings.forEach((ring, ri) => {
      const rp = ring.pts.map((p) => project(ringPoint(p, ring), cx, cy, scale));
      ctx.lineWidth = 2;
      for (let i = 0; i < rp.length; i++) {
        const a = rp[i], b = rp[(i + 1) % rp.length];
        const alpha = 0.16 + 0.36 * (((a[2] + b[2]) / 2 + 1) / 2);
        ctx.strokeStyle = `rgba(${ri === 0 ? orange : pink},${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
        ctx.stroke();
        if (i % 10 === 0) {
          ctx.fillStyle = `rgba(${ri === 0 ? pink : orange},0.85)`;
          ctx.beginPath();
          ctx.arc(a[0], a[1], 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    });

    // Sphere dots: glowing halo on the front face + bright core.
    proj.forEach(([x, y, z], idx) => {
      const depth = (z + 1) / 2;
      const col = idx % 5 === 0 ? pink : orange;
      const r = 1.9 + depth * 2.3;
      if (z > 0.15) {
        ctx.fillStyle = `rgba(${col},${(0.1 + 0.13 * depth).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(x, y, r * 2.7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = `rgba(${col},${(0.38 + 0.55 * depth).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    });

    // Wireframe cube, lower-left: larger, brighter, spinning faster.
    const cube = cubeEdges.map((p) => project(p, W * 0.15, H * 0.8, scale * 0.52, 0.0009));
    ctx.strokeStyle = `rgba(${orange},0.55)`;
    ctx.lineWidth = 2;
    for (const [a, b] of cubePairs) {
      ctx.beginPath();
      ctx.moveTo(cube[a][0], cube[a][1]);
      ctx.lineTo(cube[b][0], cube[b][1]);
      ctx.stroke();
    }
    for (const [x, y] of cube) {
      ctx.fillStyle = `rgba(${pink},0.8)`;
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function loop(now) {
    t = now;
    draw();
    requestAnimationFrame(loop);
  }
  if (reduced) { draw(); } else { requestAnimationFrame(loop); }
})();
