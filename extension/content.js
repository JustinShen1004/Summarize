/* Mochi — desktop cat content script. Injected into the top frame of every page.
   All DOM lives under #mochi-root; nothing here mutates the host page. */
(function () {
  "use strict";
  // Top frame only + don't inject twice (e.g. SPA re-runs).
  if (window.top !== window) return;
  if (document.getElementById("mochi-root")) return;

  // ---- Build the DOM (no innerHTML on host-trusted nodes beyond our own root) ----
  const root = document.createElement("div");
  root.id = "mochi-root";
  root.innerHTML = `
    <div id="cat" class="cat">
      <div class="speech" id="speech"></div>
      <div class="body">
        <div class="ear left"></div><div class="ear right"></div>
        <div class="tail"></div>
        <div class="face">
          <div class="eye left"><span class="pupil"></span></div>
          <div class="eye right"><span class="pupil"></span></div>
          <div class="nose"></div><div class="mouth"></div>
          <div class="whiskers left"><i></i><i></i><i></i></div>
          <div class="whiskers right"><i></i><i></i><i></i></div>
          <div class="blush left"></div><div class="blush right"></div>
        </div>
        <div class="paw left"></div><div class="paw right"></div>
      </div>
    </div>
    <div id="tray">
      <div class="food" data-food="🍣">🍣</div>
      <div class="food" data-food="🐟">🐟</div>
      <div class="food" data-food="🥛">🥛</div>
      <div class="tray-label">drag a snack →</div>
    </div>
    <div id="meters">
      <div class="meter"><span>Hunger</span><div class="bar"><i id="hungerBar"></i></div></div>
      <div class="meter"><span>Happy</span><div class="bar"><i id="happyBar"></i></div>
        <button class="meter-x" id="hideBtn" title="hide Mochi">×</button></div>
    </div>
    <div id="menu" class="hidden">
      <button data-act="summarize">📝 Summarize selection</button>
      <button data-act="pet">💖 Pet me</button>
      <button data-act="play">🧶 Play</button>
      <button data-act="speak">💬 Say something</button>
    </div>
    <div id="panel" class="hidden">
      <div class="panel-head"><span>📝 Mochi's Summarizing Service™</span>
        <button id="panelClose" aria-label="close">×</button></div>
      <div class="panel-body">
        <p class="meow-line">mrrp. paste text (or select some on the page first), I make it smol. 🐾</p>
        <textarea id="input" placeholder="Paste text, or select something on the page and reopen me..."></textarea>
        <div class="controls">
          <label for="length">How smol?</label>
          <select id="length">
            <option value="short">tiny kitten</option>
            <option value="medium" selected>normal cat</option>
            <option value="long">chonky</option>
          </select>
          <button id="summarize">Summarize, hooman</button>
        </div>
        <div id="output" class="output hidden">
          <h3>😼 Here's the gist</h3><p id="summary"></p>
          <h3>🐾 Words I batted around</h3><div id="keywords" class="keywords"></div>
        </div>
        <p id="status" class="status"></p>
      </div>
    </div>`;
  (document.body || document.documentElement).appendChild(root);

  const $ = (id) => root.querySelector("#" + id);
  const cat = $("cat"), speech = $("speech");

  // ---- World state ----
  const W = () => window.innerWidth, H = () => window.innerHeight;
  const FLOOR_PAD = 92;            // keep Mochi above the tray/meters bars at the bottom
  const FLOOR = () => H() - FLOOR_PAD;
  const CW = 96, CH = 84;
  const GRAV = 0.7, FRICTION = 0.82, BOUNCE = 0.45;
  const state = {
    x: Math.min(120, Math.max(20, W() - CW - 20)), y: 60, vx: 0, vy: 0,
    lifted: false, walking: false, dir: 1, target: null, nextThink: 0,
    hunger: 70, happy: 70,
  };
  const place = () => { cat.style.transform = `translate(${state.x}px, ${state.y}px)`; };

  // ---- Physics + AI loop ----
  function tick(now) {
    if (!state.lifted) {
      state.vy += GRAV; state.x += state.vx; state.y += state.vy;
      const floorY = FLOOR() - CH;
      if (state.y >= floorY) {
        state.y = floorY;
        if (state.vy > 2) { state.vy = -state.vy * BOUNCE; squish(); } else state.vy = 0;
        state.vx *= FRICTION;
        if (Math.abs(state.vx) < 0.05) state.vx = 0;
      }
      if (state.x < 0) { state.x = 0; state.vx = Math.abs(state.vx) * BOUNCE; }
      if (state.x > W() - CW) { state.x = W() - CW; state.vx = -Math.abs(state.vx) * BOUNCE; }
      const grounded = state.y >= floorY - 1 && Math.abs(state.vy) < 1;
      if (grounded) brain(now);
    }
    place();
    requestAnimationFrame(tick);
  }
  function squish() { cat.classList.add("squish"); setTimeout(() => cat.classList.remove("squish"), 130); }
  requestAnimationFrame(tick);
  window.addEventListener("resize", () => {
    state.x = Math.min(state.x, W() - CW); state.y = Math.min(state.y, FLOOR() - CH); place();
  });

  // ---- Wandering brain ----
  function brain(now) {
    if (state.target !== null) {
      const dx = state.target - state.x;
      if (Math.abs(dx) < 3) stopWalk();
      else { state.dir = dx > 0 ? 1 : -1; state.vx = state.dir * (1.1 + state.happy / 200); startWalk(); }
    }
    if (now > state.nextThink) {
      state.nextThink = now + 2500 + Math.random() * 4000;
      if (Math.random() < 0.7) state.target = 30 + Math.random() * (W() - CW - 60);
      else { state.target = null; stopWalk(); maybeIdleMeow(); }
    }
  }
  function startWalk() { state.walking = true; cat.classList.add("walking"); cat.classList.toggle("walk-left", state.dir < 0); }
  function stopWalk() { state.walking = false; state.target = null; state.vx = 0; cat.classList.remove("walking"); }

  // ---- Speech ----
  let speechTimer = null;
  function say(msg, ms = 2200) {
    speech.textContent = msg; speech.classList.add("show");
    clearTimeout(speechTimer); speechTimer = setTimeout(() => speech.classList.remove("show"), ms);
  }
  const IDLE_MEOWS = ["meow.", "purr~", "mrrp?", "*licks paw*", "feed me 🐟", "nap time?", "zzz...", "hooman?"];
  function maybeIdleMeow() { if (Math.random() < 0.5) say(IDLE_MEOWS[(Math.random() * IDLE_MEOWS.length) | 0]); }

  // ---- Eyes follow cursor + blink ----
  const pupils = cat.querySelectorAll(".pupil");
  window.addEventListener("mousemove", (e) => {
    const cx = state.x + CW / 2, cy = state.y + 36;
    const ang = Math.atan2(e.clientY - cy, e.clientX - cx);
    const px = Math.cos(ang) * 3, py = Math.sin(ang) * 3;
    pupils.forEach((p) => { p.style.transform = `translate(calc(-50% + ${px}px), calc(-50% + ${py}px))`; });
  });
  setInterval(() => { cat.classList.add("blink"); setTimeout(() => cat.classList.remove("blink"), 150); }, 3500 + Math.random() * 2500);

  // ---- Drag to lift / toss ----
  let drag = null;
  cat.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".speech")) return;
    e.preventDefault();
    try { cat.setPointerCapture(e.pointerId); } catch (_) {}
    stopWalk();
    drag = { dx: e.clientX - state.x, dy: e.clientY - state.y, lastX: e.clientX, lastY: e.clientY,
      vx: 0, vy: 0, moved: false, startX: e.clientX, startY: e.clientY };
    state.lifted = true; cat.classList.add("lifted"); say("wheee~", 800);
  });
  window.addEventListener("pointermove", (e) => {
    if (!drag) return;
    drag.vx = e.clientX - drag.lastX; drag.vy = e.clientY - drag.lastY;
    drag.lastX = e.clientX; drag.lastY = e.clientY;
    if (Math.abs(e.clientX - drag.startX) + Math.abs(e.clientY - drag.startY) > 6) drag.moved = true;
    state.x = Math.max(0, Math.min(W() - CW, e.clientX - drag.dx));
    state.y = Math.max(0, Math.min(FLOOR() - CH, e.clientY - drag.dy));
    place();
  });
  cat.addEventListener("pointerup", () => {
    if (!drag) return;
    state.lifted = false; cat.classList.remove("lifted");
    if (!drag.moved) openMenu();
    else { state.vx = drag.vx * 0.9; state.vy = drag.vy * 0.9; bump("happy", 4); }
    drag = null;
  });

  // ---- Function menu ----
  const menu = $("menu");
  function openMenu() {
    menu.classList.remove("hidden");
    const mw = 200, mh = 190;
    let mx = Math.max(8, Math.min(W() - mw - 8, state.x + CW / 2 - mw / 2));
    let my = state.y - mh - 6; if (my < 8) my = state.y + CH + 6;
    menu.style.left = mx + "px"; menu.style.top = my + "px";
  }
  const closeMenu = () => menu.classList.add("hidden");
  document.addEventListener("pointerdown", (e) => {
    if (!root.contains(e.target)) closeMenu();
    else if (!menu.contains(e.target) && !cat.contains(e.target)) closeMenu();
  }, true);
  menu.addEventListener("click", (e) => {
    const act = e.target.dataset.act; if (!act) return;
    closeMenu();
    if (act === "summarize") openPanel();
    else if (act === "pet") petCat();
    else if (act === "play") playCat();
    else say(IDLE_MEOWS[(Math.random() * IDLE_MEOWS.length) | 0]);
  });

  // ---- Pet & play ----
  function petCat() {
    bump("happy", 12); say("purrrr 💕", 1600);
    for (let i = 0; i < 5; i++) setTimeout(spawnHeart, i * 120);
  }
  function spawnHeart() {
    const h = document.createElement("div");
    h.className = "heart"; h.textContent = ["💖","💕","💗","😻"][(Math.random()*4)|0];
    h.style.left = (state.x + 20 + Math.random() * 50) + "px";
    h.style.top = (state.y + 10) + "px";
    root.appendChild(h); setTimeout(() => h.remove(), 1000);
  }
  function playCat() {
    bump("happy", 8); say("got the zoomies! 🧶", 1500);
    state.vx = (Math.random() < .5 ? -1 : 1) * 14; state.vy = -12;
  }

  // ---- Mood ----
  function bump(k, amt) { state[k] = Math.max(0, Math.min(100, state[k] + amt)); renderMood(); }
  function renderMood() {
    $("hungerBar").style.width = state.hunger + "%";
    $("happyBar").style.width = state.happy + "%";
    cat.classList.toggle("happy", state.happy >= 60 && state.hunger >= 30);
    cat.classList.toggle("sad", state.happy < 30 || state.hunger < 20);
  }
  setInterval(() => {
    state.hunger = Math.max(0, state.hunger - 2);
    state.happy = Math.max(0, state.happy - 1);
    if (state.hunger < 25 && Math.random() < .4) say("I'm hungwy 🥺", 1800);
    renderMood();
  }, 6000);
  renderMood();

  // ---- Feeding ----
  let food = null;
  root.querySelectorAll("#tray .food").forEach((el) => {
    el.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      const clone = el.cloneNode(true); clone.className = "food flying";
      clone.style.left = (e.clientX - 15) + "px"; clone.style.top = (e.clientY - 15) + "px";
      root.appendChild(clone); food = { el: clone, emoji: el.dataset.food };
      try { el.setPointerCapture(e.pointerId); } catch (_) {}
    });
    el.addEventListener("pointermove", (e) => {
      if (!food) return;
      food.el.style.left = (e.clientX - 15) + "px"; food.el.style.top = (e.clientY - 15) + "px";
    });
    el.addEventListener("pointerup", (e) => {
      if (!food) return;
      const cx = state.x + CW / 2, cy = state.y + CH / 2;
      if (Math.hypot(e.clientX - cx, e.clientY - cy) < 80) eat(food.emoji);
      food.el.remove(); food = null;
    });
  });
  function eat(emoji) {
    bump("hunger", 28); bump("happy", 6); stopWalk(); squish();
    say(emoji === "🥛" ? "*lap lap lap*" : "om nom nom " + emoji, 1600);
  }

  // ---- Hide ----
  $("hideBtn").addEventListener("click", () => { root.remove(); });

  // ---- Summarizer (pure JS, no network — MV3 forbids remote code) ----
  const panel = $("panel");
  function openPanel() {
    panel.classList.remove("hidden");
    const sel = (window.getSelection && window.getSelection().toString().trim()) || "";
    if (sel) { $("input").value = sel; say("ooh, you picked text for me 😻", 1400); }
    else say("to the summarizing cave! 📝", 1400);
  }
  $("panelClose").addEventListener("click", () => panel.classList.add("hidden"));

  const STOPWORDS = new Set(("a an and are as at be by for from has have he in is it its of on " +
    "that the to was were will with i you we they this these those but or not no so if then " +
    "there their them his her she him do does did can could would should our your my me also " +
    "which who whom what when where why how all any each more most other some such than too very " +
    "into out up down over under again further once here about against between through during before after").split(" "));

  function wordFreq(text) {
    const freq = Object.create(null);
    for (const w of text.toLowerCase().match(/[a-z][a-z'-]+/g) || []) {
      if (STOPWORDS.has(w) || w.length < 3) continue;
      freq[w] = (freq[w] || 0) + 1;
    }
    return freq;
  }
  function extractKeywords(freq, max) {
    return Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, max).map(([w]) => w);
  }
  // Extractive: score each sentence by summed frequency of its (normalized) words,
  // pick the top N, then restore original order. Ratio controls N.
  function summarize(text, ratio) {
    const sentences = text.replace(/\s+/g, " ").match(/[^.!?]+[.!?]+|\S[^.!?]*$/g) || [];
    if (sentences.length <= 2) return text.trim();
    const freq = wordFreq(text);
    const scored = sentences.map((s, i) => {
      const words = s.toLowerCase().match(/[a-z][a-z'-]+/g) || [];
      let score = 0;
      for (const w of words) if (!STOPWORDS.has(w)) score += freq[w] || 0;
      return { s: s.trim(), i, score: words.length ? score / Math.sqrt(words.length) : 0 };
    });
    const n = Math.max(1, Math.round(sentences.length * ratio));
    const keep = scored.slice().sort((a, b) => b.score - a.score).slice(0, n)
      .sort((a, b) => a.i - b.i).map((o) => o.s);
    return keep.join(" ");
  }

  const RATIOS = { short: 0.18, medium: 0.33, long: 0.55 };
  const DONE = ["there. now go nap. 😼", "tl;dr, served fresh 🐟", "I read it so you didn't have to. purr.", "smol words for smol attention span 🐾"];
  const inputEl = $("input"), lengthEl = $("length"), sumBtn = $("summarize");
  const outputEl = $("output"), summaryEl = $("summary"), keywordsEl = $("keywords"), statusEl = $("status");
  function setStatus(m, err) { statusEl.textContent = m; statusEl.classList.toggle("error", !!err); }
  function renderKeywords(words) {
    keywordsEl.textContent = "";
    for (const w of words) { const s = document.createElement("span"); s.textContent = w; keywordsEl.appendChild(s); }
  }
  sumBtn.addEventListener("click", () => {
    const text = inputEl.value.trim();
    if (!text) { setStatus("hsss! give me some text first.", true); outputEl.classList.add("hidden"); return; }
    setStatus("reading… *knocks something off the table*");
    try {
      const gist = summarize(text, RATIOS[lengthEl.value] || 0.33);
      summaryEl.textContent = gist;
      renderKeywords(extractKeywords(wordFreq(text), 10));
      outputEl.classList.remove("hidden");
      setStatus(DONE[(Math.random() * DONE.length) | 0]);
      bump("happy", 6);
    } catch (e) {
      setStatus("mrrrow, that broke: " + (e.message || "unknown"), true);
    }
  });
})();
