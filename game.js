
(() => {
  "use strict";

  const $ = id => document.getElementById(id);

  const FRUITS = [
    "apple", "strawberry", "lemon", "grapes",
    "watermelon", "cherries", "kiwi", "pineapple",
    "orange", "peach", "blueberry", "mango"
  ];

  let tiles = [];
  let tray = [];
  let level = 1;
  let score = 0;
  let coins = 100;
  let history = [];
  let soundOn = true;
  let hintTimer = null;
  let toastTimer = null;

  const themes = [
    ["#171039", "#100b2d", "#5933a8"],
    ["#092e40", "#061b32", "#087e9c"],
    ["#40204d", "#1d1037", "#a0448e"],
    ["#153c32", "#09251f", "#39a878"],
    ["#49301a", "#21130c", "#d18a37"],
    ["#253052", "#10162e", "#617cce"],
    ["#4b2440", "#210e29", "#c15d9b"],
    ["#17404b", "#0b1d32", "#3eb5bb"]
  ];

  function saveProgress() {
    try {
      localStorage.setItem("cubecrest-save", JSON.stringify({
        level, score, coins
      }));
    } catch (e) {}
  }

  function loadProgress() {
    try {
      const saved = JSON.parse(localStorage.getItem("cubecrest-save"));
      if (saved) {
        level = Math.max(1, saved.level || 1);
        score = saved.score || 0;
        coins = saved.coins ?? 100;
      }
    } catch (e) {}
  }

  function applyTheme() {
    const theme = themes[Math.floor((level - 1) / 10) % themes.length];
    document.body.style.background =
      `radial-gradient(ellipse at 50% 10%, ${theme[2]}, transparent 48%),
       linear-gradient(155deg, ${theme[0]}, ${theme[1]})`;
  }

  function shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  }

  function makePositions() {
    const positions = [];

    // Main bottom layer
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 6; c++) {
        positions.push({ x: c, y: r, z: 0 });
      }
    }

    // Raised middle layer
    for (let r = 0; r < 3; r++) {
      for (let c = 1; c < 5; c++) {
        positions.push({
          x: c + 0.32,
          y: r + 0.27,
          z: 1
        });
      }
    }

    // Extra tiles as levels become harder
    const extra = Math.min(
      Math.floor((level - 1) / 5) * 6,
      36
    );

    const extraPositions = [
      [0.2, 0.2], [2.2, 0.2], [4.2, 0.2],
      [0.2, 2.2], [2.2, 2.2], [4.2, 2.2]
    ];

    for (let i = 0; i < extra; i++) {
      const p = extraPositions[i % 6];
      positions.push({
        x: p[0] + (Math.floor(i / 6) % 2) * 0.15,
        y: p[1] + (Math.floor(i / 6) % 2) * 0.15,
        z: 2 + Math.floor(i / 6)
      });
    }

    return positions;
  }

  function fruitSVG(fruit) {
    const pictures = {
      apple: `
        <path d="M32 20 C17 10 5 25 12 44 C17 60 28 66 33 61 C39 67 54 58 58 42 C64 23 48 12 32 20Z" fill="url(#f)"/>
        <path d="M33 21 Q28 10 34 5" stroke="#68401d" stroke-width="4" fill="none"/>
        <path d="M34 12 Q43 1 51 10 Q43 20 34 12" fill="#55a83d"/>
        <ellipse cx="23" cy="29" rx="5" ry="9" fill="#fff" opacity=".35"/>
      `,
      strawberry: `
        <path d="M13 22 Q32 10 53 22 Q55 43 33 63 Q10 44 13 22Z" fill="url(#f)"/>
        <path d="M32 20 Q17 4 10 14 Q21 13 32 22 Q43 4 55 14 Q46 13 32 22" fill="#58ae4c"/>
        <g fill="#ffe68a">
          <ellipse cx="22" cy="30" rx="1.7" ry="2.8"/>
          <ellipse cx="40" cy="29" rx="1.7" ry="2.8"/>
          <ellipse cx="30" cy="40" rx="1.7" ry="2.8"/>
          <ellipse cx="20" cy="43" rx="1.7" ry="2.8"/>
          <ellipse cx="43" cy="43" rx="1.7" ry="2.8"/>
        </g>
      `,
      lemon: `
        <path d="M8 34 Q19 10 33 17 Q48 10 58 34 Q46 57 32 53 Q17 59 8 34Z" fill="url(#f)"/>
        <path d="M32 18 Q40 5 49 11 Q45 22 32 22" fill="#64ad45"/>
        <ellipse cx="22" cy="29" rx="5" ry="9" fill="#fff" opacity=".35"/>
      `,
      grapes: `
        <g fill="url(#f)">
          <circle cx="24" cy="25" r="11"/><circle cx="42" cy="25" r="11"/>
          <circle cx="15" cy="42" r="10"/><circle cx="33" cy="42" r="11"/>
          <circle cx="51" cy="42" r="10"/><circle cx="33" cy="58" r="9"/>
        </g>
        <path d="M33 17 Q31 7 39 6" stroke="#69401e" stroke-width="3" fill="none"/>
        <path d="M37 12 Q46 2 53 10 Q45 19 37 12" fill="#59a844"/>
        <circle cx="21" cy="23" r="3" fill="#fff" opacity=".4"/>
      `,
      watermelon: `
        <path d="M7 18 Q32 61 57 18Z" fill="#328f47"/>
        <path d="M12 19 Q32 51 52 19Z" fill="#f75e68"/>
        <path d="M12 19 Q32 51 52 19" stroke="#b7ed81" stroke-width="3" fill="none"/>
        <g fill="#49253a">
          <ellipse cx="25" cy="29" rx="2" ry="4"/>
          <ellipse cx="36" cy="35" rx="2" ry="4"/>
          <ellipse cx="44" cy="27" rx="2" ry="4"/>
        </g>
      `,
      cherries: `
        <path d="M27 34 Q17 10 31 7 M42 34 Q48 10 34 7" stroke="#64a34b" stroke-width="3" fill="none"/>
        <circle cx="22" cy="43" r="15" fill="url(#f)"/>
        <circle cx="46" cy="43" r="15" fill="url(#f)"/>
        <ellipse cx="16" cy="36" rx="4" ry="6" fill="#fff" opacity=".4"/>
      `,
      kiwi: `
        <circle cx="33" cy="35" r="27" fill="#8b542e"/>
        <circle cx="33" cy="35" r="22" fill="#8dc64b"/>
        <circle cx="33" cy="35" r="7" fill="#fff0c6"/>
        <g fill="#33271c">
          <circle cx="33" cy="17" r="1.8"/><circle cx="48" cy="25" r="1.8"/>
          <circle cx="49" cy="43" r="1.8"/><circle cx="33" cy="53" r="1.8"/>
          <circle cx="17" cy="43" r="1.8"/><circle cx="18" cy="25" r="1.8"/>
        </g>
      `,
      pineapple: `
        <path d="M32 23 Q8 5 20 2 Q30 4 33 19 Q35 0 45 3 Q52 13 36 24" fill="#58a94b"/>
        <path d="M17 20 Q32 11 49 20 L44 58 Q32 68 21 58Z" fill="url(#f)"/>
        <path d="M19 29 L46 48 M18 43 L42 59 M44 27 L20 48" stroke="#a86c24" stroke-width="2" opacity=".7"/>
      `,
      orange: `
        <circle cx="33" cy="36" r="25" fill="url(#f)"/>
        <path d="M32 11 Q33 2 41 6 Q41 14 33 15" fill="#4d9c42"/>
        <ellipse cx="22" cy="26" rx="5" ry="9" fill="#fff" opacity=".35"/>
      `,
      peach: `
        <path d="M33 17 Q8 5 9 34 Q10 61 33 62 Q57 60 57 34 Q57 7 33 17Z" fill="url(#f)"/>
        <path d="M33 17 Q25 39 33 60" stroke="#cf5366" stroke-width="2" fill="none" opacity=".5"/>
        <path d="M34 17 Q38 4 47 8 Q44 19 34 17" fill="#5b9e42"/>
      `,
      blueberry: `
        <g fill="url(#f)">
          <circle cx="21" cy="31" r="13"/><circle cx="43" cy="29" r="13"/>
          <circle cx="31" cy="48" r="14"/><circle cx="50" cy="49" r="9"/>
        </g>
        <g fill="#d8c9ff">
          <path d="M21 24 L25 28 L21 32 L17 28Z"/>
          <path d="M43 22 L47 26 L43 30 L39 26Z"/>
          <path d="M31 41 L35 45 L31 49 L27 45Z"/>
        </g>
      `,
      mango: `
        <path d="M12 45 Q6 17 34 12 Q61 11 55 38 Q50 63 28 61 Q15 58 12 45Z" fill="url(#f)"/>
        <path d="M34 13 Q39 4 48 9 Q43 18 34 16" fill="#5da448"/>
        <ellipse cx="25" cy="28" rx="5" ry="9" fill="#fff" opacity=".35"/>
      `
    };

    const colors = {
      apple: ["#ff6b65", "#ad183b"],
      strawberry: ["#ff777c", "#c71f49"],
      lemon: ["#fff27b", "#f3ad17"],
      grapes: ["#c49aff", "#6333bd"],
      watermelon: ["#ff9a77", "#dc344d"],
      cherries: ["#ff6e76", "#a90036"],
      kiwi: ["#b4e56c", "#548c29"],
      pineapple: ["#ffe68b", "#d58a19"],
      orange: ["#ffc15e", "#e45a13"],
      peach: ["#ffc1a0", "#e66c6c"],
      blueberry: ["#a6a6ff", "#373d9f"],
      mango: ["#ffdd69", "#ed7427"]
    };

    const c = colors[fruit] || colors.apple;

    return `
      <svg viewBox="0 0 66 70" width="100%" height="100%"
        xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="f" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="${c[0]}"/>
            <stop offset="100%" stop-color="${c[1]}"/>
          </linearGradient>
        </defs>
        <ellipse cx="34" cy="65" rx="21" ry="3" fill="#251342" opacity=".2"/>
        ${pictures[fruit] || pictures.apple}
      </svg>`;
  }

  function rect(t) {
    const w = 100 / 6;
    const h = 100 / 4.45;
    return {
      l: t.x * w,
      r: t.x * w + 15.9,
      top: t.y * h,
      bottom: t.y * h + 21.5
    };
  }

  function overlaps(a, b) {
    const A = rect(a);
    const B = rect(b);
    const iw = Math.max(0, Math.min(A.r, B.r) - Math.max(A.l, B.l));
    const ih = Math.max(0, Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top));
    return iw * ih > 20;
  }

  function isFree(t) {
    return !tiles.some(other =>
      !other.removed && other.z > t.z && overlaps(t, other)
    );
  }

  function snapshot() {
    history.push({
      tiles: tiles.map(t => ({ ...t })),
      tray: [...tray],
      score,
      coins
    });

    if (history.length > 30) history.shift();
  }

  function makeLayout() {
    const positions = makePositions();
    const symbols = [];

    for (let i = 0; i < positions.length / 3; i++) {
      const fruit = FRUITS[i % FRUITS.length];
      symbols.push(fruit, fruit, fruit);
    }

    shuffleArray(symbols);

    tiles = positions.map((p, i) => ({
      id: i,
      ...p,
      symbol: symbols[i],
      removed: false
    }));

    tray = [];
    history = [];
    applyTheme();
    render();
    saveProgress();
  }

  function showToast(message) {
    const board = $("board");
    let toast = $("gameToast");

    if (!toast) {
      toast = document.createElement("div");
      toast.id = "gameToast";
      toast.style.cssText = `
        position:absolute; z-index:30; top:40%; left:50%;
        transform:translate(-50%,-50%) scale(.7);
        padding:13px 19px; border-radius:18px;
        background:linear-gradient(145deg,#ffe49a,#e99a36);
        color:#48200e; font-size:17px; font-weight:1000;
        white-space:nowrap; box-shadow:0 7px 24px #0008;
        opacity:0; pointer-events:none; transition:.2s;
      `;
      board.appendChild(toast);
    }

    toast.textContent = message;
    toast.style.opacity = "1";
    toast.style.transform = "translate(-50%,-50%) scale(1)";
    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translate(-50%,-50%) scale(.7)";
    }, 1100);
  }

  function render() {
    const board = $("board");
    board.innerHTML = "";

    const live = tiles.filter(t => !t.removed);
    live.sort((a, b) => a.z - b.z);

    live.forEach((t, index) => {
      const free = isFree(t);
      const el = document.createElement("button");

      el.className = "tile " +
        (t.z ? "top " : "") +
        (free ? "" : "blocked");

      el.innerHTML = `<span class="fruit-art">${fruitSVG(t.symbol)}</span>`;
      el.style.left = t.x * 100 / 6 + "%";
      el.style.top = t.y * 100 / 4.45 + "%";
      el.style.zIndex = String(2 + t.z);
      el.style.animationDelay = Math.min(index * 7, 180) + "ms";
      el.setAttribute("aria-label", free ? "Select " + t.symbol : "Covered tile");
      el.disabled = !free;
      el.addEventListener("click", () => selectTile(t.id));

      board.appendChild(el);
    });

    $("tray").innerHTML = "";

    tray.forEach(fruit => {
      const el = document.createElement("div");
      el.className = "tray-tile";
      el.innerHTML = `<span class="fruit-art">${fruitSVG(fruit)}</span>`;
      $("tray").appendChild(el);
    });

    $("score").textContent = score;
    $("coins").textContent = coins;
    $("level").textContent = level;
    $("remaining").textContent = live.length + " tiles left";
    $("trayCount").textContent = tray.length + " / 7";

    $("undoBtn").disabled = history.length === 0;
    $("shuffleBtn").disabled = coins < 10 || live.length === 0;
    $("hintBtn").disabled = coins < 5 || live.length === 0;
  }

  function celebrateMatch() {
    score += 30;
    coins += 3;
    showToast("✨ PERFECT MATCH! +30 ✨");
    vibrate([30, 35, 30]);
  }

  function selectTile(id) {
    const t = tiles.find(x => x.id === id);

    if (!t || t.removed || !isFree(t)) return;
    if (tray.length >= 7) return;

    snapshot();

    t.removed = true;
    tray.push(t.symbol);

    const count = tray.filter(s => s === t.symbol).length;

    if (count === 3) {
      let removed = 0;

      tray = tray.filter(s => {
        if (s === t.symbol && removed < 3) {
          removed++;
          return false;
        }
        return true;
      });

      celebrateMatch();
    } else {
      vibrate(10);
    }

    render();

    if (tiles.every(x => x.removed)) {
      score += 100;
      coins += 20;
      saveProgress();

      showModal(
        "🏆",
        "LEVEL COMPLETE!",
        "Fantastic! You cleared the board. You earned 100 bonus points and 20 coins!",
        "Next level",
        nextLevel
      );
    } else if (tray.length >= 7) {
      showModal(
        "💫",
        "Tray is full!",
        "Try again. Plan your fruit matches carefully.",
        "Try again",
        restartLevel
      );
    }

    saveProgress();
  }

  function vibrate(ms) {
    if (navigator.vibrate) navigator.vibrate(ms);
  }

  function showModal(emoji, title, message, button, action) {
    $("modalEmoji").textContent = emoji;
    $("modalTitle").textContent = title;
    $("modalText").textContent = message;
    $("modalAction").textContent = button;

    $("modalAction").onclick = () => {
      $("modal").classList.add("hidden");
      action();
    };

    $("modal").classList.remove("hidden");
  }

  function nextLevel() {
    level++;
    makeLayout();
    showToast("🌟 LEVEL " + level + "!");
  }

  function restartLevel() {
    makeLayout();
  }

  function undo() {
    if (!history.length) return;

    const s = history.pop();
    tiles = s.tiles;
    tray = s.tray;
    score = s.score;
    coins = s.coins;

    render();
    saveProgress();
  }

  function shuffleRemaining() {
    if (coins < 10) return;

    snapshot();
    coins -= 10;

    const live = tiles.filter(t => !t.removed);
    const symbols = shuffleArray(live.map(t => t.symbol));

    live.forEach((t, i) => {
      t.symbol = symbols[i];
    });

    render();
    saveProgress();
    showToast("🔀 SHUFFLED!");
  }

  function hint() {
    if (coins < 5) return;

    const free = tiles.filter(t => !t.removed && isFree(t));
    const counts = {};

    free.forEach(t => {
      counts[t.symbol] = (counts[t.symbol] || 0) + 1;
    });

    const candidate =
      free.find(t => counts[t.symbol] >= 2) || free[0];

    if (!candidate) return;

    coins -= 5;
    render();

    const el = [...$("board").children].find(e =>
      e.getAttribute("aria-label") === "Select " + candidate.symbol
    );

    if (el) {
      el.classList.add("selected-hint");
      clearTimeout(hintTimer);
      hintTimer = setTimeout(() => {
        el.classList.remove("selected-hint");
      }, 1500);
    }

    saveProgress();
  }

  $("undoBtn").addEventListener("click", undo);
  $("shuffleBtn").addEventListener("click", shuffleRemaining);
  $("hintBtn").addEventListener("click", hint);

  $("restartBtn").addEventListener("click", () => {
    showModal(
      "🔄",
      "Restart level?",
      "Your current board will be reset.",
      "Restart",
      restartLevel
    );
  });

  $("soundBtn").addEventListener("click", () => {
    soundOn = !soundOn;
    $("soundBtn").textContent = soundOn ? "♫" : "♪";
  });

  loadProgress();
  makeLayout();
})();
