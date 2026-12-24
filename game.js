
(() => {
  "use strict";

  const $ = id => document.getElementById(id);

  const FRUITS = [
    "apple", "strawberry", "lemon", "grapes",
    "watermelon", "cherries", "kiwi", "pineapple",
    "orange", "peach", "blueberry", "mango",
    "banana", "coconut", "papaya", "passionfruit",
    "avocado", "pomegranate", "pear", "plum",
    "guava", "dragonfruit", "raspberry", "blackberry"
  ];

  const EMOJI = {
    apple: "🍎", strawberry: "🍓", lemon: "🍋",
    grapes: "🍇", watermelon: "🍉", cherries: "🍒",
    kiwi: "🥝", pineapple: "🍍", orange: "🍊",
    peach: "🍑", blueberry: "🫐", mango: "🥭",
    banana: "🍌", coconut: "🥥", papaya: "🍈",
    passionfruit: "🟣", avocado: "🥑", pomegranate: "🍎",
    pear: "🍐", plum: "🫐", guava: "🍐",
    dragonfruit: "🐉", raspberry: "🍓", blackberry: "🫐"
  };
// Preload all fruit images
const fruitImageCache = {};

function preloadFruitImages() {
  return Promise.all(
    fruits.map(fruit => {
      return new Promise(resolve => {
        const img = new Image();

        img.onload = () => {
          fruitImageCache[fruit] = img;
          resolve();
        };

        img.onerror = () => resolve();

        img.src = `assets/fruits/${fruit}.png`;
      });
    })
  );
}

preloadFruitImages();
  const themes = [
    ["#281044", "#16072f", "#7532b8"],
    ["#092e40", "#061b32", "#087e9c"],
    ["#40204d", "#1d1037", "#a0448e"],
    ["#153c32", "#09251f", "#39a878"],
    ["#49301a", "#21130c", "#d18a37"],
    ["#253052", "#10162e", "#617cce"],
    ["#4b2440", "#210e29", "#c15d9b"],
    ["#17404b", "#0b1d32", "#3eb5bb"]
  ];

  let tiles = [];
  let tray = [];
  let level = 1;
  let score = 0;
  let coins = 100;
  let history = [];
  let soundOn = true;
  let audioContext = null;
  let hintTimer = null;
  let toastTimer = null;
  let paused = false;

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
      `radial-gradient(ellipse at 50% 12%, ${theme[2]}, transparent 45%),
       linear-gradient(155deg, ${theme[0]}, ${theme[1]})`;
  }

  function playTone(frequency, duration = 0.12, type = "sine") {
    if (!soundOn) return;

    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;

      if (!audioContext) audioContext = new Audio();

      if (audioContext.state === "suspended") {
        audioContext.resume();
      }

      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();

      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, audioContext.currentTime);

      gain.gain.setValueAtTime(0.0001, audioContext.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.12, audioContext.currentTime + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + duration);

      oscillator.connect(gain);
      gain.connect(audioContext.destination);

      oscillator.start();
      oscillator.stop(audioContext.currentTime + duration);
    } catch (e) {}
  }

  function playMatchSound() {
    playTone(523, 0.18, "triangle");
    setTimeout(() => playTone(659, 0.18, "triangle"), 100);
    setTimeout(() => playTone(784, 0.3, "triangle"), 200);
  }

  function vibrate(pattern = 20) {
    if (navigator.vibrate) navigator.vibrate(pattern);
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

    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 6; c++) {
        positions.push({ x: c, y: r, z: 0 });
      }
    }

    for (let r = 0; r < 3; r++) {
      for (let c = 1; c < 5; c++) {
        positions.push({
          x: c + 0.32,
          y: r + 0.27,
          z: 1
        });
      }
    }

    return positions;
  }

  function fruitsForLevel() {
    const count = Math.min(12 + Math.floor((level - 1) / 3), FRUITS.length);
    return shuffleArray([...FRUITS]).slice(0, count);
  }

  function makeLayout() {
    const positions = makePositions();
    const selected = fruitsForLevel();
    const symbols = [];

    // Every fruit appears three times.
    for (let i = 0; i < positions.length / 3; i++) {
      const fruit = selected[i % selected.length];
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
    paused = false;

    $("modal").classList.add("hidden");
    $("pauseScreen").classList.add("hidden");

    applyTheme();
    render();
    saveProgress();
  }

  function fruitMarkup(symbol) {
  const cachedImage = fruitImageCache[symbol];

  if (cachedImage) {
    return `<img
      class="fruit-image"
      src="${cachedImage.src}"
      alt="${symbol}"
      draggable="false"
    >`;
  }

  return `<span class="fruit-emoji">${fruitEmoji[symbol] || "🍎"}</span>`;
}

  function getRect(tile) {
    const w = 100 / 6;
    const h = 100 / 4.45;

    return {
      l: tile.x * w,
      r: tile.x * w + 15.9,
      top: tile.y * h,
      bottom: tile.y * h + 21.5
    };
  }

  function overlaps(a, b) {
    const A = getRect(a);
    const B = getRect(b);

    const width = Math.max(0, Math.min(A.r, B.r) - Math.max(A.l, B.l));
    const height = Math.max(0, Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top));

    return width * height > 20;
  }

  function isFree(tile) {
    return !tiles.some(other =>
      !other.removed &&
      other.z > tile.z &&
      overlaps(tile, other)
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

  function render() {
    const board = $("board");
    board.innerHTML = "";

    const live = tiles.filter(t => !t.removed).sort((a, b) => a.z - b.z);

    live.forEach((tile, index) => {
      const free = isFree(tile);
      const el = document.createElement("button");

      el.type = "button";
      el.className = "tile " + (tile.z ? "top " : "") + (free ? "" : "blocked");
      el.style.left = tile.x * 100 / 6 + "%";
      el.style.top = tile.y * 100 / 4.45 + "%";
      el.style.zIndex = String(2 + tile.z);
      el.style.animationDelay = Math.min(index * 7, 180) + "ms";
      el.setAttribute("aria-label", free ? "Select " + tile.symbol : "Covered tile");
      el.disabled = !free;

      el.appendChild(fruitMarkup(tile.symbol));
      el.addEventListener("click", () => selectTile(tile.id));

      board.appendChild(el);
    });

    const trayElement = $("tray");
    trayElement.innerHTML = "";

    for (let i = 0; i < 7; i++) {
      if (tray[i]) {
        const item = document.createElement("div");
        item.className = "tray-tile";
        item.appendChild(fruitMarkup(tray[i]));
        trayElement.appendChild(item);
      } else {
        const empty = document.createElement("div");
        empty.className = "tray-empty";
        trayElement.appendChild(empty);
      }
    }

    $("score").textContent = score;
    $("coins").textContent = coins;
    $("level").textContent = level;
    $("remaining").textContent = live.length + " tiles left";
    $("trayCount").textContent = tray.length + " / 7";

    $("undoBtn").disabled = history.length === 0;
    $("shuffleBtn").disabled = coins < 10 || live.length === 0;
    $("hintBtn").disabled = coins < 5 || live.length === 0;
  }

  function showToast(message) {
    let toast = $("gameToast");

    if (!toast) {
      toast = document.createElement("div");
      toast.id = "gameToast";
      $("board").appendChild(toast);
    }

    toast.textContent = message;
    toast.style.display = "block";

    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.style.display = "none";
    }, 1100);
  }

  function celebrateMatch(fruit) {
    score += 30;
    coins += 3;

    const old = $("matchCelebration");
    if (old) old.remove();

    const effect = document.createElement("div");
    effect.id = "matchCelebration";
    effect.className = "match-celebration";

    const fruits = document.createElement("div");
    fruits.className = "match-fruits";

    for (let i = 0; i < 3; i++) {
      const img = document.createElement("img");
      img.src = `assets/fruits/${fruit}.png`;
      img.alt = fruit;
      img.onerror = () => {
        img.replaceWith(document.createTextNode(EMOJI[fruit] || "🍎"));
      };
      fruits.appendChild(img);
    }

    const banner = document.createElement("div");
    banner.className = "match-banner";
    banner.textContent = "PERFECT MATCH!";

    const stars = document.createElement("div");
    stars.className = "match-stars";
    stars.textContent = "★ ★ ★";

    effect.append(fruits, banner, stars);
    $("board").appendChild(effect);

    playMatchSound();
    vibrate([35, 40, 35]);

    setTimeout(() => effect.remove(), 1700);
  }

  function selectTile(id) {
  if (paused) return;

  const tile = tiles.find(t => t.id === id);
  if (!tile || tile.removed || !isFree(tile)) return;
  if (tray.length >= 7) return;

  snapshot();
  tile.removed = true;
  tray.push(tile.symbol);

  let matchedFruit = null;

  const count = tray.filter(s => s === tile.symbol).length;

  if (count >= 3) {
    let removed = 0;

    tray = tray.filter(symbol => {
      if (symbol === tile.symbol && removed < 3) {
        removed++;
        return false;
      }
      return true;
    });

    matchedFruit = tile.symbol;
  } else {
    playTone(390, 0.07);
    vibrate(10);
  }

  render();

  if (matchedFruit) {
    celebrateMatch(matchedFruit);
    $("score").textContent = score;
    $("coins").textContent = coins;
  }

  if (tiles.every(t => t.removed)) {
    score += 100;
    coins += 20;
    saveProgress();

    showModal(
      "🏆",
      "LEVEL COMPLETE!",
      "Amazing! You cleared the board and earned 100 bonus points and 20 coins.",
      "NEXT LEVEL",
      nextLevel
    );
  } else if (tray.length >= 7) {
    showModal(
      "💫",
      "TRAY IS FULL!",
      "Try again and plan your fruit matches carefully.",
      "TRY AGAIN",
      restartLevel
    );
  }

  saveProgress();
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
    showToast("LEVEL " + level + "!");
    playTone(660, 0.2, "triangle");
  }

  function restartLevel() {
    makeLayout();
  }

  function undo() {
    if (!history.length) return;

    const previous = history.pop();
    tiles = previous.tiles;
    tray = previous.tray;
    score = previous.score;
    coins = previous.coins;

    render();
    saveProgress();
    playTone(330, 0.1);
  }

  function shuffleRemaining() {
    if (coins < 10) return;

    snapshot();
    coins -= 10;

    const live = tiles.filter(t => !t.removed);
    const symbols = shuffleArray(live.map(t => t.symbol));

    live.forEach((tile, i) => {
      tile.symbol = symbols[i];
    });

    render();
    saveProgress();
    showToast("SHUFFLED!");
    playTone(520, 0.15);
  }

  function hint() {
    if (coins < 5) return;

    const free = tiles.filter(t => !t.removed && isFree(t));
    if (!free.length) return;

    const counts = {};
    free.forEach(t => {
      counts[t.symbol] = (counts[t.symbol] || 0) + 1;
    });

    const candidate = free.find(t => counts[t.symbol] >= 2) || free[0];

    coins -= 5;
    render();

    const el = [...$("board").children].find(e =>
      e.getAttribute("aria-label") === "Select " + candidate.symbol
    );

    if (el) {
      el.classList.add("selected-hint");
      clearTimeout(hintTimer);
      hintTimer = setTimeout(() => el.classList.remove("selected-hint"), 1600);
    }

    saveProgress();
    playTone(740, 0.18, "sine");
  }

  function toggleSound() {
    soundOn = !soundOn;
    $("soundBtn").textContent = soundOn ? "♫" : "♪";
    $("soundBtn").setAttribute("aria-label", soundOn ? "Turn sound off" : "Turn sound on");

    if (soundOn) playTone(660, 0.15);
  }

  function pauseGame() {
    paused = true;
    $("pauseScreen").classList.remove("hidden");
  }

  function resumeGame() {
    paused = false;
    $("pauseScreen").classList.add("hidden");
    playTone(520, 0.1);
  }

  $("undoBtn").addEventListener("click", undo);
  $("shuffleBtn").addEventListener("click", shuffleRemaining);
  $("hintBtn").addEventListener("click", hint);
  $("restartBtn").addEventListener("click", () => {
    showModal(
      "🔄",
      "RESTART LEVEL?",
      "Your current board will be reset.",
      "RESTART",
      restartLevel
    );
  });

  $("soundBtn").addEventListener("click", toggleSound);
  $("pauseBtn").addEventListener("click", pauseGame);
  $("resumeBtn").addEventListener("click", resumeGame);

  loadProgress();
  makeLayout();
})();
