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

// --- 3D backdrop: rotating point-sphere + wireframe cube (pure canvas) ---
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

  // Fibonacci sphere points + near-neighbour edges.
  const N = 130, pts = [], edges = [];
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

  let mx = 0, my = 0, tx = 0, ty = 0, t = 0;
  window.addEventListener("mousemove", (e) => {
    tx = e.clientX / window.innerWidth - 0.5;
    ty = e.clientY / window.innerHeight - 0.5;
  });

  function project(p, cx, cy, scale) {
    const [x, y, z] = p;
    const cosY = Math.cos(t * 0.00035 + mx * 0.9), sinY = Math.sin(t * 0.00035 + mx * 0.9);
    const cosX = Math.cos(0.5 + my * 0.8), sinX = Math.sin(0.5 + my * 0.8);
    const x1 = x * cosY + z * sinY;
    const z1 = -x * sinY + z * cosY;
    const y2 = y * cosX - z1 * sinX;
    const z2 = y * sinX + z1 * cosX;
    const f = scale / (3.2 - z2);
    return [cx + x1 * f, cy + y2 * f, z2];
  }

  function draw() {
    mx += (tx - mx) * 0.05;
    my += (ty - my) * 0.05;
    const light = document.body.classList.contains("light");
    ctx.clearRect(0, 0, W, H);
    const cx = W * 0.78, cy = H * 0.42, scale = Math.min(W, H) * 0.62;
    const accent = light ? "rgba(232,93,4," : "rgba(255,122,24,";
    const proj = pts.map((p) => project(p, cx, cy, scale));
    ctx.lineWidth = 1;
    for (const [a, b] of edges) {
      const alpha = 0.05 + 0.10 * ((proj[a][2] + 1) / 2);
      ctx.strokeStyle = accent + alpha.toFixed(3) + ")";
      ctx.beginPath();
      ctx.moveTo(proj[a][0], proj[a][1]);
      ctx.lineTo(proj[b][0], proj[b][1]);
      ctx.stroke();
    }
    for (const [x, y, z] of proj) {
      ctx.fillStyle = accent + (0.25 + 0.5 * ((z + 1) / 2)).toFixed(3) + ")";
      ctx.beginPath();
      ctx.arc(x, y, 1.7, 0, Math.PI * 2);
      ctx.fill();
    }
    // Wireframe cube orbiting lower-left.
    const cube = cubeEdges.map((p) => project(p, W * 0.14, H * 0.78, scale * 0.34));
    ctx.strokeStyle = accent + "0.35)";
    ctx.lineWidth = 1.4;
    for (const [a, b] of cubePairs) {
      ctx.beginPath();
      ctx.moveTo(cube[a][0], cube[a][1]);
      ctx.lineTo(cube[b][0], cube[b][1]);
      ctx.stroke();
    }
  }

  function loop(now) {
    t = now;
    draw();
    requestAnimationFrame(loop);
  }
  if (reduced) { draw(); } else { requestAnimationFrame(loop); }
})();
