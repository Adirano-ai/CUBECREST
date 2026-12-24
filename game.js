(() => {
  "use strict";

  const FRUITS = [
    "apple", "strawberry", "lemon", "grapes",
    "watermelon", "cherries", "kiwi", "pineapple",
    "orange", "peach", "blueberry", "mango",
    "banana", "coconut", "papaya", "avocado",
    "pear", "dragonfruit"
  ];

  const EMOJI = {
    apple: "🍎", strawberry: "🍓", lemon: "🍋", grapes: "🍇",
    watermelon: "🍉", cherries: "🍒", kiwi: "🥝", pineapple: "🍍",
    orange: "🍊", peach: "🍑", blueberry: "🫐", mango: "🥭",
    banana: "🍌", coconut: "🥥", papaya: "🍈", passionfruit: "🟣",
    avocado: "🥑", pomegranate: "🍎", pear: "🍐", plum: "🫐",
    guava: "🍐", dragonfruit: "🐉", raspberry: "🍓", blackberry: "🫐"
  };

  const THEMES = [
    ["#281044", "#16072f", "#7532b8"],
    ["#092e40", "#061b32", "#087e9c"],
    ["#40204d", "#1d1037", "#a0448e"],
    ["#153c32", "#09251f", "#39a878"],
    ["#49301a", "#21130c", "#d18a37"],
    ["#253052", "#10162e", "#617cce"],
    ["#4b2440", "#210e29", "#c15d9b"],
    ["#17404b", "#0b1d32", "#3eb5bb"]
  ];

  const IMAGE_PATH = "assets/fruits/";
  const IMAGE_CACHE = Object.create(null);

  let tiles = [];
  let trayItems = [];
  let level = 1;
  let score = 0;
  let coins = 100;
  let history = [];
  let soundEnabled = true;
  let audioContext = null;
  let toastTimer = null;
  let paused = false;
  let inputLocked = false;
  let levelEnding = false;

  function preloadFruitImages() {
    FRUITS.forEach(fruit => {
      const image = new Image();
      image.decoding = "async";
      image.src = IMAGE_PATH + fruit + ".png";
      IMAGE_CACHE[fruit] = image;
    });
  }

  function fruitNode(fruit) {
    const image = document.createElement("img");
    image.className = "fruit-image";
    image.alt = fruit;
    image.draggable = false;
    image.decoding = "async";

    image.onerror = () => {
      const fallback = document.createElement("span");
      fallback.className = "fruit-emoji";
      fallback.textContent = EMOJI[fruit] || "🍎";
      fallback.style.fontSize = "clamp(22px, 7vw, 35px)";
      image.replaceWith(fallback);
    };

    image.src = IMAGE_PATH + fruit + ".png";
    return image;
  }

  function saveProgress() {
    try {
      localStorage.setItem(
        "cubecrest-save",
        JSON.stringify({ level, score, coins })
      );
    } catch (error) {}
  }

  function loadProgress() {
    try {
      const saved = JSON.parse(
        localStorage.getItem("cubecrest-save") || "null"
      );
      if (!saved || typeof saved !== "object") return;

      level = Math.max(1, Number(saved.level) || 1);
      score = Math.max(0, Number(saved.score) || 0);
      coins = Math.max(0, Number(saved.coins ?? 100) || 0);
    } catch (error) {}
  }

  function applyTheme() {
    const theme = THEMES[Math.floor((level - 1) / 10) % THEMES.length];

    document.body.style.background =
      `radial-gradient(ellipse at 50% 12%, ${theme[2]}, transparent 45%),` +
      `linear-gradient(155deg, ${theme[0]}, ${theme[1]})`;
  }

  function playTone(frequency, duration = 0.12, type = "sine") {
    if (!soundEnabled) return;

    try {
      const AudioContextClass =
        window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;

      if (!audioContext) audioContext = new AudioContextClass();
      if (audioContext.state === "suspended") audioContext.resume();

      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      const now = audioContext.currentTime;

      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.12, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start(now);
      oscillator.stop(now + duration);
    } catch (error) {}
  }

  function playTapSound() {
    playTone(420, 0.08);
  }

  function playMatchSound() {
    playTone(523, 0.18, "triangle");
    setTimeout(() => playTone(659, 0.18, "triangle"), 110);
    setTimeout(() => playTone(784, 0.28, "triangle"), 220);
  }

  function vibrate(pattern = 20) {
    try {
      if (navigator.vibrate) navigator.vibrate(pattern);
    } catch (error) {}
  }

  function shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  }

  // Positions for the two-layer fruit board
  function makePositions() {
    const positions = [];

    // Bottom layer: 4 rows x 6 columns
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 6; col++) {
        positions.push({ x: 5 + col * 15, y: 12 + row * 19, layer: 0 });
      }
    }

    // Top layer: 3 rows x 4 columns
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 4; col++) {
        positions.push({ x: 20 + col * 15, y: 21.5 + row * 19, layer: 1 });
      }
    }

    return positions;
  }

  // Build a fresh level
  function makeLayout() {
    const positions = makePositions();
    const chosenFruits = shuffleArray([...FRUITS]).slice(0, 12);
    const fruitBag = [];

    chosenFruits.forEach(fruit => fruitBag.push(fruit, fruit, fruit));
    shuffleArray(fruitBag);

    tiles = positions.map((position, index) => ({
      id: index,
      fruit: fruitBag[index],
      x: position.x,
      y: position.y,
      layer: position.layer,
      removed: false
    }));

    trayItems = [];
    history = [];
    inputLocked = false;
    paused = false;
    levelEnding = false;

    hideElement("pauseScreen");
    hideElement("modal");

    applyTheme();
    render();
    saveProgress();
  }

  function hideElement(id) {
    const element = document.getElementById(id);
    if (element) element.classList.add("hidden");
  }

  function setText(id, value) {
    const element = document.getElementById(id);
    if (element) element.textContent = value;
  }

  function overlaps(a, b) {
    return (
      a.x < b.x + 14.6 &&
      a.x + 14.6 > b.x &&
      a.y < b.y + 18 &&
      a.y + 18 > b.y
    );
  }

  // A tile is blocked if a remaining tile is above it
  function isFree(tile) {
    if (tile.removed) return false;

    return !tiles.some(other =>
      !other.removed &&
      other.layer > tile.layer &&
      overlaps(tile, other)
    );
  }

  // Save the current state for undo
  function snapshot() {
    history.push({
      tiles: tiles.map(tile => ({ ...tile })),
      trayItems: [...trayItems],
      score,
      coins
    });

    if (history.length > 20) history.shift();
  }

  // Draw the board and tray
  function render() {
    const board = document.getElementById("board");
    const tray = document.getElementById("tray");

    if (!board || !tray) {
      console.error("CubeCrest: board or tray element is missing.");
      return;
    }

    board.innerHTML = "";
    tray.innerHTML = "";

    // Size the board so the tiles can be stacked inside it
    Object.assign(board.style, {
      display: "block", position: "relative",
      width: "100%", minHeight: "0"
    });
    if (board.clientWidth) {
      board.style.height = Math.round(board.clientWidth * 0.8) + "px";
    }

    tiles.forEach(tile => {
      if (tile.removed) return;

      const free = isFree(tile);
      const button = document.createElement("button");
      button.type = "button";
      button.className = "fruit-tile";
      button.dataset.id = tile.id;
      Object.assign(button.style, {
        position: "absolute",
        left: tile.x + "%",
        top: tile.y + "%",
        width: "14.6%",
        height: "18%",
        minWidth: "0",
        minHeight: "0",
        margin: "0",
        padding: "0",
        boxSizing: "border-box",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: "28px",
        background: "#fff8e8",
        border: "1px solid #d9b96a",
        borderRadius: "10px",
        boxShadow: tile.layer
          ? "0 6px 8px rgba(0,0,0,0.55)"
          : "0 3px 0 #a8843f",
        filter: free ? "none" : "brightness(0.5)",
        opacity: "1",
        zIndex: String(10 + tile.layer)
      });
      button.disabled = !free;
      if (!free) button.classList.add("blocked");

      button.appendChild(fruitNode(tile.fruit));
      button.addEventListener("click", () => selectTile(tile.id));
      board.appendChild(button);
    });

    // Seven tray spaces
    for (let i = 0; i < 7; i++) {
      const slot = document.createElement("div");
      slot.className = "tray-slot";

      if (trayItems[i]) {
        slot.classList.add("filled");
        slot.appendChild(fruitNode(trayItems[i]));
      } else {
        slot.classList.add("empty");
      }

      tray.appendChild(slot);
    }

    setText("score", score);
    setText("coins", coins);
    setText("level", level);
    setText("remaining", tiles.filter(tile => !tile.removed).length);
    setText("trayCount", trayItems.length);

    const undoBtn = document.getElementById("undoBtn");
    if (undoBtn) undoBtn.disabled = history.length === 0;

    const hintBtn = document.getElementById("hintBtn");
    if (hintBtn) hintBtn.disabled = !tiles.some(tile => isFree(tile));
  }

  function showToast(message) {
    let toast = document.getElementById("gameToast");

    if (!toast) {
      toast = document.createElement("div");
      toast.id = "gameToast";
      toast.className = "game-toast";

      const container =
        document.querySelector(".board-wrap") ||
        document.getElementById("board")?.parentElement ||
        document.body;

      container.appendChild(toast);
    }

    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 1800);
  }

  // Celebrate a three-fruit match
  function celebrateMatch(fruit) {
    const board = document.getElementById("board");
    if (!board) return;

    const container =
      document.querySelector(".board-wrap") ||
      board.parentElement ||
      board;

    const celebration = document.createElement("div");
    celebration.className = "match-celebration";

    const stars = document.createElement("div");
    stars.className = "match-stars";
    stars.textContent = "✦  ✦  ✦";

    const fruitRow = document.createElement("div");
    fruitRow.className = "match-fruits";
    for (let i = 0; i < 3; i++) {
      fruitRow.appendChild(fruitNode(fruit));
    }

    const banner = document.createElement("div");
    banner.className = "match-banner";
    banner.textContent = "PERFECT MATCH!";

    celebration.append(stars, fruitRow, banner);
    container.appendChild(celebration);

    playMatchSound();
    vibrate([70, 40, 70]);

    setTimeout(() => celebration.remove(), 1500);
  }

  function showModal(title, message, buttonText, action) {
    const modal = document.getElementById("modal");

    if (!modal) {
      showToast(message);
      setTimeout(action, 1800);
      return;
    }

    setText("modalTitle", title);
    setText("modalText", message);
    setText("modalEmoji", "🏆");

    const modalAction = document.getElementById("modalAction");
    if (modalAction) {
      modalAction.textContent = buttonText;
      modalAction.onclick = action;
    }

    modal.classList.remove("hidden");
  }

  function finishLevel() {
    if (levelEnding) return;

    levelEnding = true;
    inputLocked = true;
    score += 100;
    coins += 10;

    render();
    saveProgress();

    showModal(
      "LEVEL COMPLETE!",
      "Amazing work! You cleared every fruit.",
      "NEXT LEVEL",
      nextLevel
    );
  }

  // Select a fruit tile
  function selectTile(id) {
    if (inputLocked || paused || levelEnding) return;

    const tile = tiles.find(item => item.id === id);
    if (!tile || tile.removed || !isFree(tile)) return;

    if (trayItems.length >= 7) {
      showToast("Your tray is full!");
      return;
    }

    snapshot();
    tile.removed = true;
    trayItems.push(tile.fruit);

    const matched =
      trayItems.filter(fruit => fruit === tile.fruit).length >= 3;

    if (matched) {
      trayItems = trayItems.filter(fruit => fruit !== tile.fruit);
      score += 30;
      coins += 3;
    }

    render();

    if (matched) {
      celebrateMatch(tile.fruit);
    } else {
      playTapSound();
    }

    const remainingTiles = tiles.filter(item => !item.removed).length;
    const currentBoard = tiles;
    saveProgress();

    if (remainingTiles === 0) {
      inputLocked = true;
      setTimeout(() => {
        if (currentBoard === tiles) finishLevel();
      }, matched ? 1550 : 250);
    } else if (trayItems.length >= 7) {
      inputLocked = true;
      setTimeout(() => {
        if (currentBoard !== tiles) return;
        showModal(
          "TRAY FULL",
          "The tray is full. Try the level again.",
          "TRY AGAIN",
          restartLevel
        );
      }, matched ? 1550 : 300);
    }
  }

  function nextLevel() {
    level++;
    makeLayout();
    showToast("LEVEL " + level);
  }

  function restartLevel() {
    // If the level is already won, restarting moves on instead
    if (levelEnding) {
      nextLevel();
      return;
    }
    makeLayout();
    showToast("LEVEL RESTARTED");
  }

  function undoMove() {
    if (inputLocked || paused || history.length === 0) return;

    const previous = history.pop();
    tiles = previous.tiles;
    trayItems = previous.trayItems;
    score = previous.score;
    coins = previous.coins;

    render();
    saveProgress();
    showToast("MOVE UNDONE");
  }

  // Take coins for a helper; undo will not refund them
  function spendCoins(cost) {
    coins -= cost;
    history.forEach(step => {
      step.coins = Math.max(0, step.coins - cost);
    });
  }

  function shuffleRemaining() {
    if (inputLocked || paused) return;

    const remaining = tiles.filter(tile => !tile.removed);

    if (remaining.length < 2) {
      showToast("Not enough tiles to shuffle");
      return;
    }

    if (coins < 10) {
      showToast("You need 10 coins");
      return;
    }

    snapshot();
    spendCoins(10);

    const fruits = shuffleArray(remaining.map(tile => tile.fruit));
    remaining.forEach((tile, index) => {
      tile.fruit = fruits[index];
    });

    render();
    saveProgress();
    showToast("FRUITS SHUFFLED");
  }

  // Hint: prefer a fruit that is already in the tray
  function showHint() {
    if (inputLocked || paused) return;

    const free = tiles.filter(tile => isFree(tile));
    const inTray = fruit => trayItems.filter(item => item === fruit).length;
    free.sort((a, b) => inTray(b.fruit) - inTray(a.fruit));

    if (!free.length) {
      showToast("No available move");
      return;
    }

    if (coins < 5) {
      showToast("You need 5 coins");
      return;
    }

    spendCoins(5);
    render();
    saveProgress();

    const button = document.querySelector(
      `.fruit-tile[data-id="${free[0].id}"]`
    );

    if (button) {
      button.classList.add("hint-highlight");
      setTimeout(() => button.classList.remove("hint-highlight"), 1200);
    }

    showToast("Try this fruit!");
  }

  function updateSoundButton() {
    const soundBtn = document.getElementById("soundBtn");
    if (!soundBtn) return;

    soundBtn.textContent = soundEnabled ? "🔊" : "🔇";
    soundBtn.setAttribute(
      "aria-label",
      soundEnabled ? "Turn sound off" : "Turn sound on"
    );
  }

  function toggleSound() {
    soundEnabled = !soundEnabled;
    updateSoundButton();

    try {
      localStorage.setItem("cubecrest_sound", String(soundEnabled));
    } catch (error) {}

    showToast(soundEnabled ? "SOUND ON" : "SOUND OFF");
  }

  function pauseGame() {
    if (levelEnding) return;

    paused = true;
    const pauseScreen = document.getElementById("pauseScreen");
    if (pauseScreen) pauseScreen.classList.remove("hidden");
  }

  function resumeGame() {
    paused = false;
    hideElement("pauseScreen");
  }

  function connectButtons() {
    const buttonActions = {
      undoBtn: undoMove,
      shuffleBtn: shuffleRemaining,
      hintBtn: showHint,
      restartBtn: restartLevel,
      soundBtn: toggleSound,
      pauseBtn: pauseGame,
      resumeBtn: resumeGame
    };

    Object.entries(buttonActions).forEach(([id, action]) => {
      const button = document.getElementById(id);
      if (button) button.addEventListener("click", action);
    });
  }

  // Wait for fruit images (12 seconds at most)
  function waitForFruitImages() {
    const loading = Promise.all(FRUITS.map(fruit => {
      const image = IMAGE_CACHE[fruit];
      if (!image || image.complete) return Promise.resolve();

      return new Promise(resolve => {
        image.addEventListener("load", resolve, { once: true });
        image.addEventListener("error", resolve, { once: true });
      });
    }));

    const timeout = new Promise(resolve => setTimeout(resolve, 12000));
    return Promise.race([loading, timeout]);
  }

  function startGame() {
    connectButtons();

    try {
      const savedSound = localStorage.getItem("cubecrest_sound");
      if (savedSound !== null) soundEnabled = savedSound === "true";
    } catch (error) {}

    updateSoundButton();
    preloadFruitImages();

    waitForFruitImages().then(() => {
      loadProgress();
      makeLayout();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startGame, { once: true });
  } else {
    startGame();
  }
})();
