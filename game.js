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
    apple: "🍎",
    strawberry: "🍓",
    lemon: "🍋",
    grapes: "🍇",
    watermelon: "🍉",
    cherries: "🍒",
    kiwi: "🥝",
    pineapple: "🍍",
    orange: "🍊",
    peach: "🍑",
    blueberry: "🫐",
    mango: "🥭",
    banana: "🍌",
    coconut: "🥥",
    papaya: "🍈",
    passionfruit: "🟣",
    avocado: "🥑",
    pomegranate: "🍎",
    pear: "🍐",
    plum: "🫐",
    guava: "🍐",
    dragonfruit: "🐉",
    raspberry: "🍓",
    blackberry: "🫐"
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
  let inputLocked = false;
  let levelEnding = false;

  function preloadFruitImages() {
    FRUITS.forEach(fruit => {
      const image = new Image();
      image.decoding = "async";
      image.loading = "eager";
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
    image.loading = "eager";

    const cached = IMAGE_CACHE[fruit];

    image.src = cached
      ? cached.src
      : IMAGE_PATH + fruit + ".png";

    image.onerror = () => {
      const fallback = document.createElement("span");
      fallback.className = "fruit-emoji";
      fallback.textContent = EMOJI[fruit] || "🍎";
      fallback.style.fontSize = "clamp(22px, 7vw, 35px)";
      image.replaceWith(fallback);
    };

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
      coins = Math.max(0, Number(saved.coins ?? 100));
    } catch (error) {
      level = 1;
      score = 0;
      coins = 100;
    }
  }

  function applyTheme() {
    const themeIndex =
      Math.floor((level - 1) / 10) % THEMES.length;

    const theme = THEMES[themeIndex];

    document.body.style.background =
      `radial-gradient(ellipse at 50% 12%, ${theme[2]}, transparent 45%),` +
      `linear-gradient(155deg, ${theme[0]}, ${theme[1]})`;
  }

  function playTone(frequency, duration = 0.12, type = "sine") {
    if (!soundOn) return;

    try {
      const AudioContextClass =
        window.AudioContext || window.webkitAudioContext;

      if (!AudioContextClass) return;

      if (!audioContext) {
        audioContext = new AudioContextClass();
      }

      if (audioContext.state === "suspended") {
        audioContext.resume();
      }

      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      const now = audioContext.currentTime;

      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.12, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        now + duration
      );

      oscillator.connect(gain);
      gain.connect(audioContext.destination);

      oscillator.start(now);
      oscillator.stop(now + duration);
    } catch (error) {}
  }

  function playMatchSound() {
    playTone(523, 0.18, "triangle");

    window.setTimeout(
      () => playTone(659, 0.18, "triangle"),
      110
    );

    window.setTimeout(
      () => playTone(784, 0.28, "triangle"),
      220
    );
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
    // Create the positions for the two-layer fruit board
  function makePositions() {
    const positions = [];

    // Bottom layer: 4 rows × 6 columns
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 6; col++) {
        positions.push({
          x: 5 + col * 15,
          y: 29 + row * 16,
          layer: 0,
          row,
          col
        });
      }
    }

    // Top layer: 3 rows × 4 columns
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 4; col++) {
        positions.push({
          x: 20 + col * 15,
          y: 37 + row * 16,
          layer: 1,
          row,
          col
        });
      }
    }

    return positions;
  }

  // Build a fresh level
  function makeLayout() {
    const positions = makePositions();
    const chosenFruits = shuffleArray([...FRUITS]).slice(0, 12);
    const fruitBag = [];

    chosenFruits.forEach(fruit => {
      fruitBag.push(fruit, fruit, fruit);
    });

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

    const pauseScreen = document.getElementById("pauseScreen");
    if (pauseScreen) pauseScreen.classList.add("hidden");

    const modal = document.getElementById("modal");
    if (modal) modal.classList.add("hidden");

    render();
    saveProgress();
  }

  // Calculate the approximate tile rectangle
  function tileRect(tile) {
    return {
      left: tile.x,
      right: tile.x + 14,
      top: tile.y,
      bottom: tile.y + 13
    };
  }

  // Check whether two tiles overlap
  function overlaps(a, b) {
    const rectA = tileRect(a);
    const rectB = tileRect(b);

    return (
      rectA.left < rectB.right &&
      rectA.right > rectB.left &&
      rectA.top < rectB.bottom &&
      rectA.bottom > rectB.top
    );
  }

  // A tile is blocked if another remaining tile is above it
  function isFree(tile) {
    if (tile.removed) return false;

    return !tiles.some(other =>
      !other.removed &&
      other.layer > tile.layer &&
      overlaps(tile, other)
    );
  }

  // Save the current game state for undo
  function snapshot() {
    history.push({
      tiles: tiles.map(tile => ({
        ...tile
      })),
      trayItems: [...trayItems],
      score,
      coins
    });

    if (history.length > 20) {
      history.shift();
    }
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

    // Draw remaining fruit tiles
    tiles.forEach(tile => {
      if (tile.removed) return;

      const button = document.createElement("button");
      button.type = "button";
      button.className = "fruit-tile";
      button.dataset.id = tile.id;

      button.style.left = tile.x + "%";
      button.style.top = tile.y + "%";
      button.style.zIndex = String(10 + tile.layer);
      button.disabled = !isFree(tile);

      if (!isFree(tile)) {
        button.classList.add("blocked");
      }

      button.appendChild(fruitNode(tile.fruit));

      button.addEventListener("click", () => {
        selectTile(tile.id);
      });

      board.appendChild(button);
    });

    // Draw the seven tray spaces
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

    // Update the game information
    const scoreElement = document.getElementById("score");
    const coinsElement = document.getElementById("coins");
    const levelElement = document.getElementById("level");
    const remainingElement = document.getElementById("remaining");
    const trayCountElement = document.getElementById("trayCount");

    if (scoreElement) scoreElement.textContent = score;
    if (coinsElement) coinsElement.textContent = coins;
    if (levelElement) levelElement.textContent = level;
    if (remainingElement) {
      remainingElement.textContent =
        tiles.filter(tile => !tile.removed).length;
    }

    if (trayCountElement) {
      trayCountElement.textContent = trayItems.length;
    }

    // Update button availability
    const undoBtn = document.getElementById("undoBtn");
    if (undoBtn) undoBtn.disabled = history.length === 0;

    const hintBtn = document.getElementById("hintBtn");
    if (hintBtn) {
      hintBtn.disabled = !tiles.some(tile =>
        !tile.removed && isFree(tile)
      );
    }
  }
    // Show a short message on the screen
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

    toastTimer = setTimeout(() => {
      toast.classList.remove("show");
    }, 1800);
  }

  // Celebrate every successful three-fruit match
  function celebrateMatch(fruit) {
    const board = document.getElementById("board");

    if (!board) return;

    const container =
      document.querySelector(".board-wrap") ||
      board.parentElement ||
      board;

    const celebration = document.createElement("div");
    celebration.className = "match-celebration";

    const fruitRow = document.createElement("div");
    fruitRow.className = "match-fruits";

    for (let i = 0; i < 3; i++) {
      fruitRow.appendChild(fruitNode(fruit));
    }

    const banner = document.createElement("div");
    banner.className = "match-banner";
    banner.textContent = "PERFECT MATCH!";

    const stars = document.createElement("div");
    stars.className = "match-stars";
    stars.textContent = "✦  ✦  ✦";

    celebration.appendChild(stars);
    celebration.appendChild(fruitRow);
    celebration.appendChild(banner);

    container.appendChild(celebration);

    playMatchSound();

    if (navigator.vibrate) {
      navigator.vibrate([70, 40, 70]);
    }

    setTimeout(() => {
      celebration.remove();
    }, 1500);
  }

  // Display a game modal
  function showModal(title, message, buttonText, action) {
    const modal = document.getElementById("modal");

    if (!modal) {
      showToast(message);
      return;
    }

    const modalTitle = document.getElementById("modalTitle");
    const modalText = document.getElementById("modalText");
    const modalAction = document.getElementById("modalAction");
    const modalEmoji = document.getElementById("modalEmoji");

    if (modalTitle) modalTitle.textContent = title;
    if (modalText) modalText.textContent = message;
    if (modalAction) {
      modalAction.textContent = buttonText;
      modalAction.onclick = action;
    }
    if (modalEmoji) modalEmoji.textContent = "🏆";

    modal.classList.remove("hidden");
  }

  // Finish the current level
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

    const matchingIndexes = [];

    trayItems.forEach((fruit, index) => {
      if (fruit === tile.fruit) {
        matchingIndexes.push(index);
      }
    });

    let matched = false;

    if (matchingIndexes.length >= 3) {
      const indexesToRemove = matchingIndexes.slice(0, 3);

      indexesToRemove
        .sort((a, b) => b - a)
        .forEach(index => {
          trayItems.splice(index, 1);
        });

      score += 30;
      coins += 3;
      matched = true;
    }

    render();

    if (matched) {
      celebrateMatch(tile.fruit);
    } else {
      playTapSound();
    }

    const remainingTiles = tiles.filter(item => !item.removed).length;

    if (remainingTiles === 0) {
      setTimeout(() => {
        finishLevel();
      }, matched ? 1550 : 250);
      return;
    }

    if (trayItems.length >= 7) {
      inputLocked = true;

      setTimeout(() => {
        showModal(
          "TRAY FULL",
          "The tray is full. Try the level again.",
          "TRY AGAIN",
          restartLevel
        );
      }, matched ? 1550 : 300);
      return;
    }

    saveProgress();
  }
    // Move to the next level
  function nextLevel() {
    level++;
    levelEnding = false;
    inputLocked = false;

    const modal = document.getElementById("modal");
    if (modal) modal.classList.add("hidden");

    makeLayout();
    showToast("LEVEL " + level);
  }

  // Restart the current level
  function restartLevel() {
    const modal = document.getElementById("modal");
    if (modal) modal.classList.add("hidden");

    levelEnding = false;
    inputLocked = false;

    makeLayout();
    showToast("LEVEL RESTARTED");
  }

  // Undo the previous move
  function undoMove() {
    if (inputLocked || paused || history.length === 0) return;

    const previous = history.pop();

    tiles = previous.tiles.map(tile => ({ ...tile }));
    trayItems = [...previous.trayItems];
    score = previous.score;
    coins = previous.coins;

    render();
    saveProgress();
    showToast("MOVE UNDONE");
  }

  // Shuffle the remaining fruit tiles
  function shuffleRemaining() {
    if (inputLocked || paused) return;

    const remaining = tiles.filter(tile => !tile.removed);

    if (remaining.length < 2) {
      showToast("Not enough tiles to shuffle");
      return;
    }

    snapshot();

    const fruits = shuffleArray(
      remaining.map(tile => tile.fruit)
    );

    remaining.forEach((tile, index) => {
      tile.fruit = fruits[index];
    });

    render();
    saveProgress();
    showToast("FRUITS SHUFFLED");
  }

  // Give the player a hint
  function showHint() {
    if (inputLocked || paused) return;

    const availableTile = tiles.find(tile =>
      !tile.removed && isFree(tile)
    );

    if (!availableTile) {
      showToast("No available move");
      return;
    }

    const button = document.querySelector(
      `.fruit-tile[data-id="${availableTile.id}"]`
    );

    if (button) {
      button.classList.add("hint-highlight");

      setTimeout(() => {
        button.classList.remove("hint-highlight");
      }, 1200);
    }

    showToast("Try this fruit!");
  }

  // Turn game sound on or off
  function toggleSound() {
    soundEnabled = !soundEnabled;

    const soundBtn = document.getElementById("soundBtn");

    if (soundBtn) {
      soundBtn.textContent = soundEnabled ? "🔊" : "🔇";
      soundBtn.setAttribute(
        "aria-label",
        soundEnabled ? "Turn sound off" : "Turn sound on"
      );
    }

    try {
      localStorage.setItem("cubecrest_sound", String(soundEnabled));
    } catch (error) {
      console.warn("Sound setting could not be saved.", error);
    }

    showToast(soundEnabled ? "SOUND ON" : "SOUND OFF");
  }

  // Pause the game
  function pauseGame() {
    if (levelEnding) return;

    paused = true;

    const pauseScreen = document.getElementById("pauseScreen");
    if (pauseScreen) pauseScreen.classList.remove("hidden");
  }

  // Resume the game
  function resumeGame() {
    paused = false;

    const pauseScreen = document.getElementById("pauseScreen");
    if (pauseScreen) pauseScreen.classList.add("hidden");
  }

  // Connect the game buttons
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

      if (button) {
        button.addEventListener("click", action);
      }
    });
  }

  // Wait for fruit images before showing the board
  function waitForFruitImages() {
    const imagePromises = FRUITS.map(fruit => {
      const image = IMAGE_CACHE[fruit];

      if (!image) return Promise.resolve();

      if (image.complete) return Promise.resolve();

      return new Promise(resolve => {
        image.addEventListener("load", resolve, { once: true });
        image.addEventListener("error", resolve, { once: true });
      });
    });

    const imageLoading = Promise.all(imagePromises);

    const safetyTimeout = new Promise(resolve => {
      setTimeout(resolve, 12000);
    });

    return Promise.race([imageLoading, safetyTimeout]);
  }

  // Start CubeCrest
  function startGame() {
    connectButtons();

    try {
      const savedSound = localStorage.getItem("cubecrest_sound");

      if (savedSound !== null) {
        soundEnabled = savedSound === "true";
      }
    } catch (error) {
      console.warn("Sound preference could not be loaded.", error);
    }

    const soundBtn = document.getElementById("soundBtn");

    if (soundBtn) {
      soundBtn.textContent = soundEnabled ? "🔊" : "🔇";
    }

    preloadFruitImages();

    waitForFruitImages().then(() => {
      loadProgress();
      makeLayout();
    });
  }

  // Start only after the page is ready
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startGame, {
      once: true
    });
  } else {
    startGame();
  }

})();
