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

// --- Clean AI backdrop: drifting neural network (2D canvas, no libraries) ---
// Subtle nodes + connections; links brighten gently near the cursor.
// Kept faint on purpose so all text stays perfectly readable.
(function initNeural() {
  const canvas = document.getElementById("bg3d");
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext("2d");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let W = 0, H = 0, nodes = [];

  function seed() {
    const count = Math.max(28, Math.min(85, Math.floor((W * H) / 19000)));
    nodes = [];
    for (let i = 0; i < count; i++) {
      nodes.push({
        x: Math.random() * W,
        y: Math.random() * H,
        vx: (Math.random() - 0.5) * 0.35,
        vy: (Math.random() - 0.5) * 0.35,
        r: 1.2 + Math.random() * 1.4,
        pink: i % 7 === 0,
        ph: Math.random() * Math.PI * 2,
      });
    }
  }

  function resize() {
    W = canvas.width = window.innerWidth;
    H = canvas.height = window.innerHeight;
    seed();
  }
  resize();
  window.addEventListener("resize", resize);

  let tx = -9999, ty = -9999, mx = -9999, my = -9999;
  window.addEventListener("mousemove", (e) => { tx = e.clientX; ty = e.clientY; });
  document.addEventListener("mouseleave", () => { tx = -9999; ty = -9999; });

  function draw(now) {
    if (tx > -9000) {
      mx += (tx - mx) * 0.08;
      my += (ty - my) * 0.08;
    } else {
      mx = -9999; my = -9999;
    }
    const light = document.body.classList.contains("light");
    const orange = light ? "232,93,4" : "255,140,50";
    const pink = light ? "219,39,119" : "255,90,150";
    const lineScale = light ? 0.7 : 1;
    ctx.clearRect(0, 0, W, H);

    for (const n of nodes) {
      n.x += n.vx; n.y += n.vy;
      if (n.x < -10) n.x = W + 10; else if (n.x > W + 10) n.x = -10;
      if (n.y < -10) n.y = H + 10; else if (n.y > H + 10) n.y = -10;
    }

    // Node-to-node connections (fade with distance).
    ctx.lineWidth = 1;
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i], b = nodes[j];
        const dx = a.x - b.x, dy = a.y - b.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 22500) { // 150px
          const alpha = (1 - Math.sqrt(d2) / 150) * 0.2 * lineScale;
          ctx.strokeStyle = `rgba(${orange},${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
    }

    // Gentle links from the cursor to nearby nodes.
    if (mx > -9000) {
      for (const n of nodes) {
        const dx = n.x - mx, dy = n.y - my;
        const d = Math.hypot(dx, dy);
        if (d < 170) {
          ctx.strokeStyle = `rgba(${n.pink ? pink : orange},${((1 - d / 170) * 0.35 * lineScale).toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(mx, my);
          ctx.lineTo(n.x, n.y);
          ctx.stroke();
        }
      }
    }

    // Nodes (soft pulse).
    for (const n of nodes) {
      const pulse = 0.85 + 0.3 * Math.sin(now * 0.002 + n.ph);
      ctx.fillStyle = `rgba(${n.pink ? pink : orange},${(0.42 * lineScale).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r * pulse, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function loop(now) {
    draw(now);
    requestAnimationFrame(loop);
  }
  if (reduced) { draw(0); } else { requestAnimationFrame(loop); }
})();
