
(() => {
  "use strict";

  const $ = id => document.getElementById(id);

  // All 24 CubeCrest fruits
  const FRUITS = [
    "apple",
    "strawberry",
    "lemon",
    "grapes",
    "watermelon",
    "cherries",
    "kiwi",
    "pineapple",
    "orange",
    "peach",
    "blueberry",
    "mango",
    "banana",
    "coconut",
    "papaya",
    "passionfruit",
    "avocado",
    "pomegranate",
    "pear",
    "plum",
    "guava",
    "dragonfruit",
    "raspberry",
    "blackberry"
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
    plum: "🟣",
    guava: "🍐",
    dragonfruit: "🐉",
    raspberry: "🍓",
    blackberry: "🫐"
  };

  let tiles = [];
  let tray = [];
  let level = 1;
  let score = 0;
  let coins = 100;
  let history = [];
  let soundOn = true;
  let hintTimer = null;

  function shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  }

  function fruitImage(fruit) {
    const img = document.createElement("img");

    img.className = "fruit-photo";
    img.src = "assets/fruits/" + fruit + ".png";
    img.alt = fruit;
    img.draggable = false;

    img.style.width = "88%";
    img.style.height = "88%";
    img.style.objectFit = "contain";
    img.style.position = "relative";
    img.style.zIndex = "1";
    img.style.pointerEvents = "none";

    img.onerror = () => {
      img.replaceWith(
        document.createTextNode(EMOJI[fruit] || "🍎")
      );
    };

    return img;
  }

  function makePositions() {
    const positions = [];

    // Bottom layer: 24 tiles
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 6; c++) {
        positions.push({
          x: c,
          y: r,
          z: 0
        });
      }
    }

    // Top layer: 12 tiles
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        positions.push({
          x: c + 1,
          y: r + 0.35,
          z: 1
        });
      }
    }

    return positions;
  }

  function fruitsForLevel() {
    const start = ((level - 1) * 6) % FRUITS.length;

    const selected = [];

    for (let i = 0; i < 12; i++) {
      selected.push(
        FRUITS[(start + i) % FRUITS.length]
      );
    }

    return selected;
  }

  function makeLayout() {
    const positions = makePositions();
    const selectedFruits = fruitsForLevel();
    const symbols = [];

    // Three copies of every selected fruit
    selectedFruits.forEach(fruit => {
      symbols.push(fruit, fruit, fruit);
    });

    shuffleArray(symbols);

    tiles = positions.map((position, index) => ({
      id: index,
      x: position.x,
      y: position.y,
      z: position.z,
      symbol: symbols[index],
      removed: false
    }));

    tray = [];
    history = [];

    render();
  }

  function getRect(tile) {
    const width = 100 / 6;
    const height = 100 / 4.45;

    return {
      left: tile.x * width,
      right: tile.x * width + 15.9,
      top: tile.y * height,
      bottom: tile.y * height + 21.5
    };
  }

  function overlaps(a, b) {
    const A = getRect(a);
    const B = getRect(b);

    const width = Math.max(
      0,
      Math.min(A.right, B.right) - Math.max(A.left, B.left)
    );

    const height = Math.max(
      0,
      Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top)
    );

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
      tiles: tiles.map(tile => ({ ...tile })),
      tray: [...tray],
      score,
      coins
    });

    if (history.length > 30) {
      history.shift();
    }
  }

  function render() {
    const board = $("board");
    board.innerHTML = "";

    const live = tiles
      .filter(tile => !tile.removed)
      .sort((a, b) => a.z - b.z);

    live.forEach((tile, index) => {
      const free = isFree(tile);
      const el = document.createElement("button");

      el.type = "button";
      el.className =
        "tile " +
        (tile.z ? "top " : "") +
        (free ? "" : "blocked");

      el.appendChild(fruitImage(tile.symbol));

      el.style.left = tile.x * 100 / 6 + "%";
      el.style.top = tile.y * 100 / 4.45 + "%";
      el.style.zIndex = String(2 + tile.z);
      el.style.animationDelay =
        Math.min(index * 7, 180) + "ms";

      el.setAttribute(
        "aria-label",
        free ? "Select " + tile.symbol : "Covered tile"
      );

      el.dataset.tileId = tile.id;
      el.disabled = !free;

      el.addEventListener("click", () => {
        selectTile(tile.id);
      });

      board.appendChild(el);
    });

    const trayElement = $("tray");
    trayElement.innerHTML = "";

    tray.forEach(fruit => {
      const el = document.createElement("div");

      el.className = "tray-tile";
      el.appendChild(fruitImage(fruit));

      trayElement.appendChild(el);
    });

    $("score").textContent = score;
    $("coins").textContent = coins;
    $("level").textContent = level;
    $("remaining").textContent =
      live.length + " tiles left";

    $("trayCount").textContent = tray.length + " / 7";

    $("undoBtn").disabled = history.length === 0;
    $("shuffleBtn").disabled = coins < 10 || live.length === 0;
    $("hintBtn").disabled = coins < 5 || live.length === 0;
  }

  function selectTile(id) {
    const tile = tiles.find(item => item.id === id);

    if (!tile || tile.removed || !isFree(tile)) {
      return;
    }

    if (tray.length >= 7) return;

    snapshot();

    tile.removed = true;
    tray.push(tile.symbol);

    const matches = tray.filter(
      fruit => fruit === tile.symbol
    ).length;

    if (matches === 3) {
      let removed = 0;

      tray = tray.filter(fruit => {
        if (fruit === tile.symbol && removed < 3) {
          removed++;
          return false;
        }

        return true;
      });

      score += 30;
      coins += 3;

      vibrate(35);
      showMatchEffect();
    } else {
      vibrate(12);
    }

    render();

    if (tiles.every(item => item.removed)) {
      score += 100;
      coins += 20;

      render();

      showModal(
        "🏆",
        "LEVEL COMPLETE!",
        "Amazing! You earned 100 bonus points and 20 coins.",
        "NEXT LEVEL",
        nextLevel
      );

    } else if (tray.length >= 7) {
      showModal(
        "💫",
        "COLLECTION FULL!",
        "Your collection tray is full. Try the level again.",
        "TRY AGAIN",
        restartLevel
      );
    }

    saveProgress();
  }

  function showMatchEffect() {
    const board = $("board");
    board.classList.remove("match-effect");

    void board.offsetWidth;

    board.classList.add("match-effect");

    setTimeout(() => {
      board.classList.remove("match-effect");
    }, 650);
  }

  function vibrate(duration) {
    if (navigator.vibrate) {
      navigator.vibrate(duration);
    }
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
    saveProgress();
  }

  function restartLevel() {
    makeLayout();
    saveProgress();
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
  }

  function shuffleRemaining() {
    if (coins < 10) return;

    const live = tiles.filter(tile => !tile.removed);

    if (!live.length) return;

    snapshot();

    coins -= 10;

    const symbols = shuffleArray(
      live.map(tile => tile.symbol)
    );

    live.forEach((tile, index) => {
      tile.symbol = symbols[index];
    });

    render();
    saveProgress();
  }

  function hint() {
    if (coins < 5) return;

    const free = tiles.filter(
      tile => !tile.removed && isFree(tile)
    );

    if (!free.length) return;

    const counts = {};

    free.forEach(tile => {
      counts[tile.symbol] =
        (counts[tile.symbol] || 0) + 1;
    });

    const candidate =
      free.find(tile =>
        counts[tile.symbol] +
        tray.filter(fruit => fruit === tile.symbol).length >= 2
      ) || free[0];

    coins -= 5;

    render();

    const el = [...$("board").children].find(
      element =>
        element.dataset.tileId === String(candidate.id)
    );

    if (el) {
      el.classList.add("selected-hint");

      clearTimeout(hintTimer);

      hintTimer = setTimeout(() => {
        el.classList.remove("selected-hint");
      }, 1800);
    }

    saveProgress();
  }

  function saveProgress() {
    try {
      localStorage.setItem(
        "cubeCrestProgress",
        JSON.stringify({
          level,
          score,
          coins
        })
      );
    } catch (error) {
      // Game continues if browser storage is unavailable.
    }
  }

  function loadProgress() {
    try {
      const saved = JSON.parse(
        localStorage.getItem("cubeCrestProgress")
      );

      if (saved) {
        level = Math.max(1, Number(saved.level) || 1);
        score = Math.max(0, Number(saved.score) || 0);
        coins = Math.max(0, Number(saved.coins) || 100);
      }
    } catch (error) {
      level = 1;
      score = 0;
      coins = 100;
    }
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

  $("soundBtn").addEventListener("click", () => {
    soundOn = !soundOn;
    $("soundBtn").textContent = soundOn ? "♫" : "♪";
  });

  loadProgress();
  makeLayout();

})();
