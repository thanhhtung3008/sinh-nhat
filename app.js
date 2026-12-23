"use strict";
const $ = id => document.getElementById(id);
const stage = $("stage"), calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
const wait = ms => new Promise(r => setTimeout(r, ms));
const NAME = (CONFIG.TEN || "").trim() || "Bạn Thân";

/* ---------- nội dung ---------- */
$("to").textContent = NAME;
$("from").textContent = CONFIG.NGUOI_GUI;
for (const t of CONFIG.LOI_CHUC) {
  const p = document.createElement("p"); p.textContent = t; $("body").append(p);
}
for (const a of CONFIG.ANH) {
  const f = document.createElement("figure"), i = new Image(), c = document.createElement("figcaption");
  i.src = a.file; i.alt = a.chuThich || "Ảnh kỷ niệm"; c.textContent = a.chuThich || "";
  f.append(i, c); $("photos").append(f); $("photos").hidden = false;
}

/* ---------- nến ---------- */
const N = Math.min(9, Math.max(1, Math.round(CONFIG.SO_NEN) || 5));
const colors = ["#ef5a43", "#ffc555", "#8fb4ff"];
for (let i = 0; i < N; i++) {
  const x = N === 1 ? 200 : 128 + 144 * i / (N - 1), y = 114 - (i % 2) * 6;
  $("candles").insertAdjacentHTML("beforeend", `<g class="candle" aria-label="Nến ${i + 1}">
    <rect x="${x - 13}" y="${y - 92}" width="26" height="92" fill="transparent"/>
    <g class="wax"><rect x="${x - 4.5}" y="${y - 50}" width="9" height="50" rx="2" fill="${colors[i % 3]}"/>
    <path d="M${x - 4.5} ${y - 34}l9-6v6l-9 6zM${x - 4.5} ${y - 16}l9-6v6l-9 6z" fill="#fff1d2"/>
    <path d="M${x} ${y - 50}v-7" stroke="#2a2233" stroke-width="2"/></g>
    <path class="smoke" d="M${x} ${y - 60}c-7-7 7-12 0-20"/>
    <g class="flame"><path d="M${x} ${y - 84}c11 13 10 27 0 28-10-1-11-15 0-28z" fill="#ffb02e"/>
    <path d="M${x} ${y - 72}c5 7 5 14 0 15-5-1-5-8 0-15z" fill="#fff7d6"/></g></g>`);
}
const candles = [...document.querySelectorAll(".candle")];
const lit = () => candles.filter(c => c.classList.contains("on"));
const glow = () => stage.style.setProperty("--lit", lit().length / N);

function setText(title, sub, hint = "") {
  $("title").textContent = title; $("sub").textContent = sub; $("hint").textContent = hint;
}

async function lightUp() {
  $("main").disabled = true;
  playTune();
  for (const c of candles) { c.classList.remove("out"); c.classList.add("on"); glow(); await wait(260); }
  stage.dataset.phase = "lit";
  candles.forEach(c => { c.setAttribute("role", "button"); c.setAttribute("tabindex", "0"); });
  setText("Nhắm mắt, ước đi!", "Ước xong thì chạm vào từng ngọn nến để thổi.");
  $("main").textContent = "Thổi hết một hơi"; $("main").disabled = false;
  $("mic").hidden = !navigator.mediaDevices?.getUserMedia;
}

function putOut(c) {
  if (stage.dataset.phase !== "lit" || !c.classList.contains("on")) return;
  c.classList.replace("on", "out"); puff(); glow();
  if (!lit().length) showStars();
}
candles.forEach(c => {
  c.addEventListener("click", () => putOut(c));
  c.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); putOut(c); } });
});
async function blowAll() {
  $("main").disabled = true;
  for (const c of lit()) { putOut(c); await wait(110); }
}

/* ---------- thổi bằng micro (chỉ đo độ to, không ghi âm) ---------- */
let micStream;
function stopMic() { micStream?.getTracks().forEach(t => t.stop()); micStream = null; }
$("mic").addEventListener("click", async () => {
  $("mic").disabled = true;
  try {
    const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false } });
    if (stage.dataset.phase !== "lit") { s.getTracks().forEach(t => t.stop()); return; }
    micStream = s;
    stopTune();
    const ctx = audio(), an = ctx.createAnalyser(); an.fftSize = 1024;
    ctx.createMediaStreamSource(s).connect(an);
    const buf = new Float32Array(an.fftSize); let loud = 0;
    $("hint").textContent = "Thổi vào micro đi! Âm thanh không được ghi lại.";
    while (micStream && lit().length) {
      an.getFloatTimeDomainData(buf);
      const rms = Math.sqrt(buf.reduce((a, v) => a + v * v, 0) / buf.length);
      loud = rms > .07 ? loud + 1 : 0;
      if (loud >= 3) { putOut(lit()[0]); loud = 1; }
      await wait(70);
    }
    stopMic();
  } catch {
    $("hint").textContent = "Không mở được micro. Chạm vào nến để thổi nhé.";
  }
  $("mic").disabled = false;
});

/* ---------- âm thanh ---------- */
let ac, master, soundOn = true, tune = [];
function audio() {
  if (!ac) {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = soundOn ? .5 : 0; master.connect(ac.destination);
  }
  if (ac.state === "suspended") ac.resume();
  return ac;
}
function playTune() {
  stopTune();
  const ctx = audio(), beat = .46;
  // [nốt MIDI, số phách]
  const notes = [[67,.75],[67,.25],[69,1],[67,1],[72,1],[71,2],[67,.75],[67,.25],[69,1],[67,1],[74,1],[72,2],
    [67,.75],[67,.25],[79,1],[76,1],[72,1],[71,1],[69,2],[77,.75],[77,.25],[76,1],[72,1],[74,1],[72,3]];
  let t = ctx.currentTime + .1;
  for (const [n, d] of notes) {
    for (const [mul, vol] of [[1, .3], [2, .1], [4, .04]]) {   // tiếng hộp nhạc
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = 440 * 2 ** ((n + 12 - 69) / 12) * mul;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008);
      g.gain.exponentialRampToValueAtTime(.0005, t + 1.3 / Math.sqrt(mul));
      o.connect(g).connect(master); o.start(t); o.stop(t + 1.4); tune.push(o);
    }
    t += d * beat;
  }
}
function stopTune() { tune.forEach(o => { try { o.stop(); } catch {} }); tune = []; }
function puff() {
  const ctx = audio(), b = ctx.createBuffer(1, ctx.sampleRate * .2, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = b; f.type = "lowpass"; f.frequency.value = 900; g.gain.value = .5;
  s.connect(f).connect(g).connect(master); s.start();
}
$("sound").addEventListener("click", () => {
  soundOn = !soundOn;
  $("sound").textContent = "Nhạc: " + (soundOn ? "bật" : "tắt");
  $("sound").setAttribute("aria-pressed", soundOn);
  if (master) master.gain.value = soundOn ? .5 : 0;
});

/* ---------- bầu trời: sao xếp thành tên + pháo hoa ---------- */
const cv = $("sky"), g = cv.getContext("2d");
let W, H, stars = [], sparks = [], formed = 0;
function targets() {
  // vẽ tên lên canvas ẩn rồi lấy các điểm có mực
  const c = document.createElement("canvas"), x = c.getContext("2d", { willReadFrequently: true });
  c.width = W; c.height = H;
  const stageTop = stage.getBoundingClientRect().top;
  const top = 56, bottom = Math.max(top + 90, $("title").getBoundingClientRect().top - stageTop - 14);
  const font = s => `800 ${s}px Phudu, "Be Vietnam Pro", sans-serif`;
  const words = NAME.toUpperCase().split(/\s+/); let best = { size: 0 };
  for (let n = 1; n <= words.length; n++) {
    const lines = []; let i = 0;
    for (let l = 0; l < n; l++) { const k = Math.ceil((words.length - i) / (n - l)); lines.push(words.slice(i, i + k).join(" ")); i += k; }
    x.font = font(100);
    const w = Math.max(...lines.map(l => x.measureText(l).width));
    const size = Math.min(100 * Math.min(W * .9, 1000) / w, (bottom - top) / (n * 1.3), 230);
    if (size > best.size) best = { size, lines };
  }
  x.font = font(best.size); x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#fff";
  const lh = best.size * 1.3, mid = (top + bottom) / 2;
  best.lines.forEach((l, i) => x.fillText(l, W / 2, mid + (i - (best.lines.length - 1) / 2) * lh + best.size * .06));
  const px = x.getImageData(0, 0, W, H).data, step = Math.max(3, Math.round(best.size / 26)), out = [];
  for (let yy = 0; yy < H; yy += step) for (let xx = 0; xx < W; xx += step)
    if (px[(yy * W + xx) * 4 + 3] > 128) out.push([xx + (Math.random() - .5) * step * .5, yy + (Math.random() - .5) * step * .5]);
  return { pts: out, r: step * .42 };
}
function layout() {
  const d = Math.min(devicePixelRatio || 1, 2), r = stage.getBoundingClientRect();
  if (!r.width) return;
  const w = Math.round(r.width), h = Math.round(r.height);
  if (w === W && h === H) return;
  W = w; H = h; cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
  const sky = Array.from({ length: Math.round(W * H / 7000) }, () => star());
  stars = sky;
  if (stage.dataset.phase === "stars") formName();
}
function star() {
  const x = Math.random() * W, y = Math.random() * H * .8;
  return { x, y, r: Math.random() * 1.1 + .4, p: Math.random() * 6.3 };
}
function formName() {
  const { pts, r } = targets();
  stars = stars.filter(s => !s.to);
  for (const to of pts) {
    const s = star();
    s.r = Math.max(.9, r * (.7 + Math.random() * .5)); s.fx = s.x; s.fy = s.y; s.to = to; s.delay = Math.random() * .8;
    stars.push(s);
  }
  formed = performance.now();
}
function burst(x, y) {
  if (calm) return;
  const col = ["#ffc555", "#ef5a43", "#79c2b0", "#8fb4ff", "#fff1d2"][Math.random() * 5 | 0], n = 60;
  for (let i = 0; i < n; i++) {
    const a = i / n * 6.283, v = (1.2 + Math.random() * 2.4);
    sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, col });
  }
}
let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (scrollY > innerHeight) return;
  const dt = Math.min(3, (now - last) / 16.7); last = now;
  g.clearRect(0, 0, W, H);
  const dim = 1 - .75 * lit().length / N;
  for (const s of stars) {
    if (s.to) {
      const k = calm ? 1 : Math.min(1, Math.max(0, (now - formed) / 1900 - s.delay)), e = 1 - (1 - k) ** 3;
      s.x = s.fx + (s.to[0] - s.fx) * e; s.y = s.fy + (s.to[1] - s.fy) * e;
    }
    g.globalAlpha = dim * (calm ? .9 : .72 + .28 * Math.sin(now / 420 + s.p));
    g.fillStyle = s.to ? "#ffdf9a" : "#dfe8ff";
    g.beginPath(); g.arc(s.x, s.y, s.r, 0, 6.283); g.fill();
  }
  for (const p of sparks) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += .025 * dt; p.vx *= .985; p.vy *= .985; p.life -= .013 * dt;
    g.globalAlpha = Math.max(0, p.life); g.fillStyle = p.col;
    g.beginPath(); g.arc(p.x, p.y, 2, 0, 6.283); g.fill();
  }
  sparks = sparks.filter(p => p.life > 0);
  g.globalAlpha = 1;
}

async function showStars() {
  stopMic();
  stage.dataset.phase = "stars";
  $("mic").hidden = true; $("main").disabled = true;
  candles.forEach(c => { c.removeAttribute("role"); c.removeAttribute("tabindex"); });
  setText("Suỵt… nhìn lên trời kìa", "");
  await Promise.race([document.fonts.load("800 100px Phudu", NAME.toUpperCase()).catch(() => {}), wait(1500)]);
  await wait(500);
  setText("Chúc mừng sinh nhật, " + NAME + "!", "", "Chạm lên trời để bắn pháo hoa.");
  formName(); playTune();
  $("main").textContent = "Đọc thư"; $("main").disabled = false;
  $("after").hidden = false;
  for (let i = 0; i < 7; i++) { await wait(i ? 650 : 2300); burst(W * (.15 + Math.random() * .7), H * (.12 + Math.random() * .3)); }
}
stage.addEventListener("pointerdown", e => {
  if (stage.dataset.phase !== "stars" || e.target.closest("button")) return;
  const r = stage.getBoundingClientRect(); burst(e.clientX - r.left, e.clientY - r.top);
});
$("main").addEventListener("click", () => {
  const p = stage.dataset.phase;
  if (p === "dark") lightUp(); else if (p === "lit") blowAll();
  else document.querySelector(".desk").scrollIntoView();
});
$("again").addEventListener("click", () => { scrollTo(0, 0); location.reload(); });
if ("scrollRestoration" in history) history.scrollRestoration = "manual";

const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: .3 });
document.querySelectorAll("#body p").forEach(p => io.observe(p));

/* ---------- phiếu quà: gửi về email người tặng qua Web3Forms ---------- */
$("form").addEventListener("submit", async e => {
  e.preventDefault();
  const wish = $("wish").value.trim();
  if (!wish) { $("status").textContent = "Mày chưa viết món quà nào cả."; $("wish").focus(); return; }
  $("send").disabled = true; $("copy").hidden = true; $("status").textContent = "Đang gửi…";
  try {
    if (!CONFIG.ACCESS_KEY) throw new Error("Chưa điền ACCESS_KEY trong config.js");
    const res = await fetch("https://api.web3forms.com/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        access_key: CONFIG.ACCESS_KEY,
        subject: "Phiếu đổi quà sinh nhật",
        from_name: "Web sinh nhật",
        "Món quà mong muốn": wish,
        ...($("form").botcheck.checked && { botcheck: true }),
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.message || data.body?.message || res.status);
    $("wished").textContent = wish;
    $("form").hidden = true; $("done").hidden = false; $("done").focus({ preventScroll: true });
  } catch (err) {
    console.error("Gửi thất bại:", err);
    $("status").textContent = "Chưa gửi được. Mày thử lại, hoặc chép nội dung rồi nhắn thẳng cho tao nhé.";
    $("copy").hidden = false;
  }
  $("send").disabled = false;
});
$("copy").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText($("wish").value); $("status").textContent = "Đã chép. Dán vào tin nhắn gửi tao nhé."; }
  catch { $("wish").select(); $("status").textContent = "Nội dung đã được bôi đen, mày chép giúp tao nhé."; }
});

addEventListener("resize", layout);
new ResizeObserver(layout).observe(stage);
layout(); requestAnimationFrame(frame);
