// Interactive illustration: difference-in-differences in an imaginary city.
// One district gets flood protection: how much property tax revenue did it really save?
// All data are simulated. Nothing here comes from a real study.
(() => {
  const root = document.querySelector(".lab");
  if (!root) return;
  const $ = (s) => root.querySelector(s);
  const map = $(".lab-map"), chart = $(".lab-chart");
  const N = 14, YEARS = 10, START = 5, RADIUS = 2.5, FLOODS = [2, 4, 6, 8], LOSS = 9, MID = (N - 1) / 2;
  const darkMode = matchMedia("(prefers-color-scheme: dark)");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const palette = () => darkMode.matches
    ? { block: [150, 163, 172], treated: [196, 178, 168], accent: [255, 122, 77], ground: "#232a2f", district: "#5b3426", hover: "#39434a", water: [74, 134, 160], band: "#24414e", text: "#b3bcc3", grid: "#2b3136", other: "#93a5b1", line: "#ff8a61" }
    : { block: [232, 235, 236], treated: [250, 226, 214], accent: [240, 84, 35], ground: "#eef0f0", district: "#f9cdb9", hover: "#d5dadc", water: [150, 200, 222], band: "#dceef5", text: "#5d646a", grid: "#e6e9ea", other: "#5f7280", line: "#d9431a" };

  // Seeded random numbers, so every visitor starts from the same city
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const normal = () => Math.sqrt(-2 * Math.log(rand())) * Math.cos(6.28318 * rand());
  // Number of floods so far; a flood unfolds during the year before its mark
  const floods = (t, from = 0) => FLOODS.filter((f) => f >= from).reduce((s, f) => s + Math.max(0, Math.min(1, t - f + 1)), 0);
  const water = (t) => Math.max(0, ...FLOODS.map((f) => 1 - (2 * (t - f + 0.5)) ** 2)); // 0 = dry, 1 = peak
  const cells = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const base = 58 + 26 * Math.exp(-((i - 6) ** 2 + (j - 6) ** 2) / 22) + 14 * rand();
    cells.push({ i, j, value: Array.from({ length: YEARS }, (_, y) => base - LOSS * floods(y) + 1.5 * normal()) });
  }

  let zone = { i: 9, j: 6 }, hover = null, year = YEARS - 1, stops = 0.8, timer = null;
  let angle = Math.PI / 4, rise = 1;

  // ---- Data and estimation ----
  const inside = (c, z) => Math.hypot(c.i - z.i, c.j - z.j) <= RADIUS;
  const mean = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length;
  const series = (treated) => Array.from({ length: YEARS }, (_, y) =>
    mean(cells.filter((c) => inside(c, zone) === treated).map((c) => c.value[y])) + (treated ? saved(y) : 0));
  const saved = (t) => stops * LOSS * floods(t, START); // revenue kept thanks to the protection
  const without = (c) => { // smooth value between two years
    const a = Math.floor(year), b = Math.min(a + 1, YEARS - 1);
    return c.value[a] + (c.value[b] - c.value[a]) * (year - a);
  };
  const added = (c) => inside(c, zone) ? saved(year) : 0;

  // ---- Drawing ----
  function prepare(canvas, ratio) {
    const w = canvas.clientWidth || 300, h = Math.round(w * ratio), d = devicePixelRatio || 1;
    if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) {
      canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); canvas.style.height = h + "px";
    }
    const g = canvas.getContext("2d");
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h);
    return [g, w, h];
  }
  // Turn the city by `angle`, then flatten it: returns screen x, y and depth
  function project(i, j, w) {
    const s = w / (N * 1.43), a = i - MID, b = j - MID;
    const u = a * Math.cos(angle) - b * Math.sin(angle), v = a * Math.sin(angle) + b * Math.cos(angle);
    return [w / 2 + u * s, w * 0.43 + v * s * 0.5, v];
  }
  const HEIGHT = 0.0025;

  function drawMap() {
    const [g, w] = prepare(map, 0.71), p = palette();
    const fill = (pts, colour) => { g.fillStyle = colour; g.beginPath(); pts.forEach((q) => g.lineTo(q[0], q[1])); g.closePath(); g.fill(); };
    const shade = (c, f) => `rgb(${c.map((x) => Math.round(Math.min(255, x * f))).join()})`;
    const corners = (c, r) => [[-r, -r], [r, -r], [r, r], [-r, r]].map(([a, b]) => project(c.i + a, c.j + b, w));
    for (const c of cells) fill(corners(c, 0.5), inside(c, zone) ? p.district : hover && inside(c, hover) ? p.hover : p.ground);

    // Walls facing the viewer, with light coming from the left
    const normals = [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([a, b]) =>
      [a * Math.cos(angle) - b * Math.sin(angle), a * Math.sin(angle) + b * Math.cos(angle)]);
    const box = (base, z0, z1, colour) => {
      if (z1 - z0 < 0.3) return;
      const at = (q, z) => [q[0], q[1] - z];
      normals.forEach(([nx, ny], k) => {
        if (ny <= 0.001) return;
        const a = base[k], b = base[(k + 1) % 4];
        fill([at(a, z0), at(b, z0), at(b, z1), at(a, z1)], shade(colour, 0.76 - 0.14 * nx));
      });
      fill(base.map((q) => at(q, z1)), shade(colour, 1.04));
    };
    const order = cells.map((c) => [project(c.i, c.j, w)[2], c]).sort((a, b) => a[0] - b[0]);
    for (const [, c] of order) {
      const base = corners(c, 0.38), k = w * HEIGHT * rise;
      const low = without(c) * k, high = low + added(c) * k;
      const dry = inside(c, zone) && year >= START - 1 ? 1 - stops : 1, level = 24 * water(year) * dry * k;
      box(corners(c, 0.505), 0, level, p.water);
      box(base, level, low, inside(c, zone) ? p.treated : p.block);
      box(base, low, high, p.accent); // the revenue saved by the protection
    }
  }

  const signed = (v) => v === null ? "–" : (v < 0 ? "−" : "+") + "$" + Math.abs(v).toFixed(1) + "k";

  function drawChart() {
    const [g, w, h] = prepare(chart, 0.56), p = palette();
    const L = 40, R = 8, T = 8, B = 22, A = series(true), C = series(false);
    const X = (y) => L + y / (YEARS - 1) * (w - L - R), Y = (v) => T + (110 - v) / 90 * (h - T - B);
    g.font = "12px 'Segoe UI', sans-serif"; g.lineWidth = 1;
    g.fillStyle = p.band;
    for (const f of FLOODS) g.fillRect(X(f - 1), T, X(f) - X(f - 1), h - T - B);
    for (const v of [20, 50, 80, 110]) {
      g.strokeStyle = p.grid; g.beginPath(); g.moveTo(L, Y(v)); g.lineTo(w - R, Y(v)); g.stroke();
      g.fillStyle = p.text; g.textAlign = "right"; g.fillText("$" + v + "k", L - 6, Y(v) + 4);
    }
    g.textAlign = "left"; g.fillText("Year 1", L, h - 4);
    g.textAlign = "right"; g.fillText("Year 10", w - R, h - 4);
    const px = X(START - 1);
    g.strokeStyle = p.text; g.setLineDash([2, 4]); g.beginPath(); g.moveTo(px, T); g.lineTo(px, h - B); g.stroke(); g.setLineDash([]);
    g.textAlign = "center"; g.fillText("Protection", px, h - 4);

    const gap = mean(A.slice(0, START)) - mean(C.slice(0, START)), F = C.map((v) => v + gap);
    const path = (s, from = 0) => { g.beginPath(); s.forEach((v, y) => y >= from && g.lineTo(X(y), Y(v))); };
    g.save(); g.beginPath(); g.rect(0, 0, X(year) + 1.5, h); g.clip();
    path(A, START - 1); // shaded area between reality and the estimated counterfactual
    for (let y = YEARS - 1; y >= START - 1; y--) g.lineTo(X(y), Y(F[y]));
    g.globalAlpha = 0.2; g.fillStyle = p.line; g.fill(); g.globalAlpha = 1;
    g.lineWidth = 2; g.strokeStyle = p.line; g.setLineDash([4, 4]); path(F, START - 1); g.stroke(); g.setLineDash([]);
    g.lineWidth = 2.5; g.strokeStyle = p.other; path(C); g.stroke();
    g.lineWidth = 3; g.strokeStyle = p.line; path(A); g.stroke();
    g.restore();

    const last = Math.floor(year + 1e-6), post = last >= START;
    const before = post ? A[last] - mean(A.slice(0, START)) : null;
    const did = post ? A[last] - C[last] - gap : null;
    $(".lab-naive").textContent = signed(before);
    $(".lab-estimate").textContent = signed(did);
    $(".lab-true").textContent = signed(post ? saved(last) : null);
  }

  function render() {
    drawMap(); drawChart();
    $(".lab-year").value = year;
    $(".lab-year-text").textContent = Math.floor(year + 1e-6) + 1;
    $(".lab-effect-text").textContent = Math.round(stops * 100);
  }

  // ---- Animation ----
  function stop() { clearInterval(timer); timer = null; rise = 1; $(".lab-play").textContent = "Play"; }
  function play(intro = false) {
    stop(); year = 0; rise = intro ? 0 : 1; $(".lab-play").textContent = "Pause";
    let t = performance.now();
    timer = setInterval(() => {
      const now = performance.now(), dt = Math.min(0.1, (now - t) / 1000); t = now;
      if (rise < 1) rise = Math.min(1, rise + dt / 0.9);
      else year = Math.min(YEARS - 1, year + dt * 1.3);
      if (year === YEARS - 1) stop();
      render();
    }, 25);
  }

  // ---- Choosing a district (click) and turning the city (drag) ----
  function cellAt(e) {
    const r = map.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    let best = null, d = Infinity;
    for (const c of cells) {
      const [x, y] = project(c.i, c.j, r.width), top = y - (without(c) + added(c)) * r.width * HEIGHT;
      const k = Math.hypot(x - mx, (top - my) * 1.9);
      if (k < d) { d = k; best = c; }
    }
    return d < r.width / 12 ? { i: keep(best.i), j: keep(best.j) } : null;
  }
  const keep = (v) => Math.max(2, Math.min(N - 3, v)); // keep the whole district on the map
  let drag = null;
  map.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, angle, moved: false }; });
  map.addEventListener("pointermove", (e) => {
    if (drag) {
      const dx = e.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) > 5) { drag.moved = true; hover = null; map.setPointerCapture(e.pointerId); }
      if (drag.moved) angle = drag.angle - dx / map.clientWidth * 3;
    } else if (e.pointerType === "mouse") hover = cellAt(e);
    drawMap();
  });
  map.addEventListener("pointerup", (e) => {
    const z = drag && !drag.moved && cellAt(e);
    drag = null;
    if (z) { zone = z; render(); }
  });
  map.addEventListener("pointercancel", () => { drag = null; });
  map.addEventListener("pointerleave", () => { hover = null; if (drag && !drag.moved) drag = null; drawMap(); });
  map.addEventListener("keydown", (e) => {
    const m = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (m) { e.preventDefault(); zone = { i: keep(zone.i + m[0]), j: keep(zone.j + m[1]) }; render(); }
  });

  $(".lab-play").addEventListener("click", () => { if (timer) { stop(); render(); } else play(); });
  $(".lab-year").addEventListener("input", (e) => { const v = +e.target.value; stop(); year = v; render(); });
  $(".lab-effect").addEventListener("input", (e) => { stops = e.target.value / 100; render(); });

  // "Enlarge" moves the lab into a dialog; closing puts it back in the page
  const home = root.parentElement, dialog = document.createElement("dialog"), size = $(".lab-size");
  dialog.className = "lab-dialog"; dialog.setAttribute("aria-labelledby", "lab-title");
  document.body.append(dialog);
  size.addEventListener("click", () => {
    if (dialog.open) return dialog.close();
    home.style.minHeight = home.offsetHeight + "px";
    dialog.append(root); root.classList.add("large"); size.textContent = "Close"; dialog.showModal(); render();
  });
  dialog.addEventListener("close", () => {
    home.append(root); root.classList.remove("large"); size.textContent = "Enlarge"; home.style.minHeight = "";
    render(); size.focus({ preventScroll: true });
  });
  dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });

  darkMode.addEventListener("change", render);
  new ResizeObserver(render).observe(root);
  render();

  // Play once, the first time the lab is visible
  if (!calm) new IntersectionObserver((seen, watcher) => {
    if (seen.some((s) => s.isIntersecting)) { watcher.disconnect(); play(true); }
  }, { threshold: 0.4 }).observe(map);
})();
