(() => {
  const SYMBOLS = ["🍓","🍋","🍇","🍉","🍒","🥝","🍍","🧁","🍩","🍪","🍭","🍊"];
  const $ = id => document.getElementById(id);
  let tiles = [], tray = [], level = 1, score = 0, coins = 100, history = [], soundOn = true, hintTimer = null;

  function shuffleArray(a) {
    for (let i=a.length-1;i>0;i--) { const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; }
    return a;
  }
  function makeLayout() {
    const positions = [];
    // Lower layer: 6 columns x 4 rows.
    for (let r=0;r<4;r++) for (let c=0;c<6;c++) positions.push({x:c,y:r,z:0});
    // Upper layer: 4 columns x 3 rows, offset to create visible overlaps.
    for (let r=0;r<3;r++) for (let c=1;c<5;c++) positions.push({x:c+0.32,y:r+0.27,z:1});
    const symbols = [];
    for (const s of SYMBOLS) for (let n=0;n<3;n++) symbols.push(s);
    shuffleArray(symbols);
    tiles = positions.map((p,i)=>({id:i, ...p, symbol:symbols[i], removed:false}));
    tray = []; history = [];
    render();
  }
  function rect(t) {
    const w=100/6, h=100/4.45;
    return {l:t.x*w, r:t.x*w+15.9, top:t.y*h, bottom:t.y*h+21.5};
  }
  function overlaps(a,b) {
    const A=rect(a), B=rect(b);
    const iw=Math.max(0,Math.min(A.r,B.r)-Math.max(A.l,B.l));
    const ih=Math.max(0,Math.min(A.bottom,B.bottom)-Math.max(A.top,B.top));
    return iw*ih > 20;
  }
  function isFree(t) {
    return !tiles.some(other=>!other.removed && other.z>t.z && overlaps(t,other));
  }
  function snapshot() {
    history.push({tiles:tiles.map(t=>({...t})),tray:[...tray],score,coins});
    if(history.length>30) history.shift();
  }
  function render() {
    const board=$("board"); board.innerHTML="";
    const live=tiles.filter(t=>!t.removed);
    live.sort((a,b)=>a.z-b.z);
    for(const t of live) {
      const el=document.createElement("button");
      el.className="tile "+(t.z?"top ":"")+(isFree(t)?"":"blocked");
      el.textContent=t.symbol;
      el.style.left=t.x*100/6+"%";
      el.style.top=t.y*100/4.45+"%";
      el.style.zIndex=String(2+t.z);
      el.setAttribute("aria-label",isFree(t)?"Select "+t.symbol:"Covered tile");
      el.disabled=!isFree(t);
      el.addEventListener("click",()=>selectTile(t.id));
      board.appendChild(el);
    }
    $("tray").innerHTML="";
    tray.forEach(s=>{const el=document.createElement("div");el.className="tray-tile";el.textContent=s;$("tray").appendChild(el);});
    $("score").textContent=score;
    $("coins").textContent=coins;
    $("level").textContent=level;
    $("remaining").textContent=live.length+" tiles left";
    $("trayCount").textContent=tray.length+" / 7";
    $("undoBtn").disabled=history.length===0;
    $("shuffleBtn").disabled=coins<10 || live.length===0;
    $("hintBtn").disabled=coins<5 || live.length===0;
  }
  function selectTile(id) {
    const t=tiles.find(x=>x.id===id);
    if(!t || t.removed || !isFree(t)) return;
    snapshot();
    t.removed=true;
    tray.push(t.symbol);
    const count=tray.filter(s=>s===t.symbol).length;
    if(count===3) {
      let removed=0;
      tray=tray.filter(s=>{if(s===t.symbol && removed<3){removed++;return false;}return true;});
      score+=30; coins+=3;
      vibrate(25);
    } else vibrate(10);
    render();
    if(tiles.every(x=>x.removed)) {
      score+=100; coins+=20;
      showModal("🎉","Level complete!","You cleared the board. Bonus: 100 points and 20 coins.","Next level",nextLevel);
    } else if(tray.length>=7) {
      showModal("💫","No more space!","Your collection tray is full. Try again and plan your matches.","Try again",restartLevel);
    }
  }
  function vibrate(ms){ if(navigator.vibrate) navigator.vibrate(ms); }
  function showModal(emoji,title,message,button,action) {
    $("modalEmoji").textContent=emoji; $("modalTitle").textContent=title;
    $("modalText").textContent=message; $("modalAction").textContent=button;
    $("modalAction").onclick=()=>{$("modal").classList.add("hidden");action();};
    $("modal").classList.remove("hidden");
  }
  function nextLevel(){level++;makeLayout();}
  function restartLevel(){makeLayout();}
  function undo(){
    if(!history.length)return;
    const s=history.pop(); tiles=s.tiles; tray=s.tray; score=s.score; coins=s.coins; render();
  }
  function shuffleRemaining(){
    if(coins<10)return;
    snapshot(); coins-=10;
    const live=tiles.filter(t=>!t.removed), symbols=shuffleArray(live.map(t=>t.symbol));
    live.forEach((t,i)=>t.symbol=symbols[i]); render();
  }
  function hint(){
    if(coins<5)return;
    const free=tiles.filter(t=>!t.removed && isFree(t));
    const counts={}; free.forEach(t=>counts[t.symbol]=(counts[t.symbol]||0)+1);
    const candidate=free.find(t=>counts[t.symbol]>=2) || free[0];
    if(!candidate)return;
    coins-=5; render();
    const el=[...$("board").children].find(e=>e.getAttribute("aria-label")==="Select "+candidate.symbol);
    if(el){el.classList.add("selected-hint");clearTimeout(hintTimer);hintTimer=setTimeout(()=>el.classList.remove("selected-hint"),1200);}
  }
  $("undoBtn").addEventListener("click",undo);
  $("shuffleBtn").addEventListener("click",shuffleRemaining);
  $("hintBtn").addEventListener("click",hint);
  $("restartBtn").addEventListener("click",()=>showModal("🔄","Restart level?","Your current board will be reset.","Restart",restartLevel));
  $("soundBtn").addEventListener("click",()=>{soundOn=!soundOn;$("soundBtn").textContent=soundOn?"♫":"♪";});
  makeLayout();
})();