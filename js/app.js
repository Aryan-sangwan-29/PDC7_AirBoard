let video = document.getElementById("webcam");
let stage = document.getElementById("stage");
let drawCanvas = document.getElementById("drawCanvas");
let gameCanvas = document.getElementById("gameCanvas");
let overlayCanvas = document.getElementById("overlayCanvas");

let drawCtx = drawCanvas.getContext("2d");
let gameCtx = gameCanvas.getContext("2d");
let overlayCtx = overlayCanvas.getContext("2d");

let tabBtns = document.querySelectorAll(".tab-btn");
let inputModeBtn = document.getElementById("inputModeBtn");
let scanObjBtn = document.getElementById("scanObjBtn");
let scanOverlay = document.getElementById("scanOverlay");
let lockObjBtn = document.getElementById("lockObjBtn");
let cancelScanBtn = document.getElementById("cancelScanBtn");

let drawTools = document.getElementById("drawTools");
let gameTools = document.getElementById("gameTools");
let guideTools = document.getElementById("guideTools");
let gameHud = document.getElementById("gameHud");
let hudLeft = document.getElementById("hudLeft");
let hudCenter = document.getElementById("hudCenter");
let hudRight = document.getElementById("hudRight");
let gameTipText = document.getElementById("gameTipText");
let gameOverBox = document.getElementById("gameOverBox");
let gameOverTitle = document.getElementById("gameOverTitle");
let finalScoreText = document.getElementById("finalScoreText");
let guidePanel = document.getElementById("guidePanel");

let gestureDot = document.getElementById("gestureDot");
let gestureBadge = document.getElementById("gestureBadge");
let fpsBadge = document.getElementById("fpsBadge");

let colorDots = document.querySelectorAll(".color-dot");
let symmetrySelect = document.getElementById("symmetrySelect");
let brushStyleSelect = document.getElementById("brushStyleSelect");
let sizeSlider = document.getElementById("sizeSlider");
let skeletonBtn = document.getElementById("skeletonBtn");
let undoBtn = document.getElementById("undoBtn");
let clearBtn = document.getElementById("clearBtn");
let downloadBtn = document.getElementById("downloadBtn");
let restartGameBtn = document.getElementById("restartGameBtn");
let resetGameBtn = document.getElementById("resetGameBtn");

// App State
let activeTab = "draw";
let inputMode = "hand"; // "hand" or "pen"
let showSkeleton = true;
let brushColor = "#38bdf8";
let brushStyle = "neon";
let symmetry = 1;
let brushSize = 6;
let hueAngle = 0;

let isDrawing = false;
let prevX = null, prevY = null;
let undoStack = [];
let frameCount = 0, lastFpsTime = Date.now();
let gameRunning = false, gameOver = false;

// High-sensitivity mapper ONLY for games (maps inner 0.15..0.85 to full 0..1)
function boostGameAxis(val) {
  let mapped = (val - 0.15) / 0.70;
  return Math.max(0, Math.min(1, mapped));
}

// Games State
let sScore = 0, sLives = 3, sTargets = [], sBursts = [], sBlade = [], sSpawn = 22;
let pPlayerY = 200, pAiY = 200, pBall = { x: 300, y: 200, vx: 7, vy: 4 }, pScore = 0, pAiScore = 0;
let bScore = 0, bTimeLeft = 30, bLastTick = 0, bBubbles = [], bSpawn = 15;
let brPaddleX = 300, brBall = { x: 300, y: 300, vx: 5.5, vy: -5.5 }, brBricks = [], brScore = 0, brLives = 3;
let cBasketX = 300, cItems = [], cScore = 0, cLives = 3, cSpawn = 22;
let fShipY = 250, fPipes = [], fScore = 0, fSpawn = 45;

function resizeCanvases() {
  let rect = stage.getBoundingClientRect();
  drawCanvas.width = rect.width; drawCanvas.height = rect.height;
  gameCanvas.width = rect.width; gameCanvas.height = rect.height;
  overlayCanvas.width = rect.width; overlayCanvas.height = rect.height;
}
window.addEventListener("resize", resizeCanvases);
resizeCanvases();

// Hand / Pen Mode Toggle & Object Scan
inputModeBtn.addEventListener("click", function () {
  stopStroke();
  if (inputMode === "hand") {
    inputMode = "pen";
    inputModeBtn.textContent = "Input: Pen";
    scanObjBtn.classList.remove("hidden");
    if (!scannedColor) scanOverlay.classList.remove("hidden");
  } else {
    inputMode = "hand";
    inputModeBtn.textContent = "Input: Hand";
    scanObjBtn.classList.add("hidden");
    scanOverlay.classList.add("hidden");
  }
});

scanObjBtn.addEventListener("click", function () {
  scanOverlay.classList.remove("hidden");
});

lockObjBtn.addEventListener("click", function () {
  let col = scanCenterObject(video);
  if (col) {
    gestureDot.style.background = "rgb(" + col.r + "," + col.g + "," + col.b + ")";
    gestureBadge.textContent = "Pen Locked!";
  }
  scanOverlay.classList.add("hidden");
});

cancelScanBtn.addEventListener("click", function () {
  scanOverlay.classList.add("hidden");
});

// Tabs
for (let i = 0; i < tabBtns.length; i++) {
  tabBtns[i].addEventListener("click", function () {
    for (let j = 0; j < tabBtns.length; j++) tabBtns[j].classList.remove("active");
    this.classList.add("active");
    activeTab = this.dataset.tab;
    stopStroke();

    drawCanvas.classList.add("hidden"); drawTools.classList.add("hidden");
    gameCanvas.classList.add("hidden"); gameHud.classList.add("hidden");
    gameTools.classList.add("hidden"); gameOverBox.classList.add("hidden");
    guidePanel.classList.add("hidden"); guideTools.classList.add("hidden");

    if (activeTab === "draw") {
      drawCanvas.classList.remove("hidden"); drawTools.classList.remove("hidden");
      gameRunning = false;
    } else if (activeTab === "guide") {
      guidePanel.classList.remove("hidden"); guideTools.classList.remove("hidden");
      gameRunning = false;
    } else {
      gameCanvas.classList.remove("hidden"); gameHud.classList.remove("hidden");
      gameTools.classList.remove("hidden");
      startCurrentGame();
    }
  });
}

// Draw Controls
for (let i = 0; i < colorDots.length; i++) {
  colorDots[i].addEventListener("click", function () {
    for (let j = 0; j < colorDots.length; j++) colorDots[j].classList.remove("active");
    this.classList.add("active");
    brushColor = this.dataset.color;
  });
}
symmetrySelect.addEventListener("change", function () { symmetry = Number(this.value); });
brushStyleSelect.addEventListener("change", function () { brushStyle = this.value; });
sizeSlider.addEventListener("input", function () { brushSize = Number(this.value); });
skeletonBtn.addEventListener("click", function () {
  showSkeleton = !showSkeleton;
  skeletonBtn.textContent = showSkeleton ? "Skeleton: ON" : "Skeleton: OFF";
});

function saveUndo() {
  if (undoStack.length >= 15) undoStack.shift();
  undoStack.push(drawCtx.getImageData(0, 0, drawCanvas.width, drawCanvas.height));
}
undoBtn.addEventListener("click", function () {
  if (undoStack.length > 0) drawCtx.putImageData(undoStack.pop(), 0, 0);
});
clearBtn.addEventListener("click", function () {
  saveUndo();
  drawCtx.clearRect(0, 0, drawCanvas.width, drawCanvas.height);
  stopStroke();
});
downloadBtn.addEventListener("click", function () {
  let out = document.createElement("canvas");
  out.width = drawCanvas.width; out.height = drawCanvas.height;
  let outCtx = out.getContext("2d");
  outCtx.fillStyle = "#080d18"; outCtx.fillRect(0, 0, out.width, out.height);
  outCtx.drawImage(drawCanvas, 0, 0);
  let link = document.createElement("a");
  link.download = "airboard-art.png"; link.href = out.toDataURL("image/png"); link.click();
});

function stopStroke() { isDrawing = false; prevX = null; prevY = null; }

function drawLineSymmetry(x1, y1, x2, y2, color) {
  let cx = drawCanvas.width / 2, cy = drawCanvas.height / 2;
  drawCtx.save();
  drawCtx.lineCap = "round"; drawCtx.strokeStyle = color; drawCtx.lineWidth = brushSize;
  if (brushStyle === "neon") { drawCtx.shadowColor = color; drawCtx.shadowBlur = 14; }
  if (symmetry === 1) {
    drawCtx.beginPath(); drawCtx.moveTo(x1, y1); drawCtx.lineTo(x2, y2); drawCtx.stroke();
  } else if (symmetry === 2) {
    drawCtx.beginPath();
    drawCtx.moveTo(x1, y1); drawCtx.lineTo(x2, y2);
    drawCtx.moveTo(drawCanvas.width - x1, y1); drawCtx.lineTo(drawCanvas.width - x2, y2);
    drawCtx.stroke();
  } else {
    for (let k = 0; k < symmetry; k++) {
      drawCtx.save(); drawCtx.translate(cx, cy); drawCtx.rotate((Math.PI * 2 / symmetry) * k);
      drawCtx.beginPath(); drawCtx.moveTo(x1 - cx, y1 - cy); drawCtx.lineTo(x2 - cx, y2 - cy); drawCtx.stroke();
      drawCtx.restore();
    }
  }
  drawCtx.restore();
}

function runDrawMode(hand) {
  if (!hand) { stopStroke(); return; }
  let x = hand.indexX * drawCanvas.width;
  let y = hand.indexY * drawCanvas.height;

  if (hand.gesture === "DRAW" || hand.gesture === "PALM") {
    let isEraser = hand.gesture === "PALM";
    if (!isDrawing) {
      saveUndo(); isDrawing = true; prevX = x; prevY = y;
    } else {
      let sx = prevX + (x - prevX) * 0.55;
      let sy = prevY + (y - prevY) * 0.55;
      if (isEraser) {
        drawCtx.save(); drawCtx.globalCompositeOperation = "destination-out";
        drawCtx.lineCap = "round"; drawCtx.lineWidth = 44;
        drawCtx.beginPath(); drawCtx.moveTo(prevX, prevY); drawCtx.lineTo(sx, sy); drawCtx.stroke();
        drawCtx.restore();
      } else if (Math.hypot(sx - prevX, sy - prevY) < 140) {
        hueAngle = (hueAngle + 3) % 360;
        let col = brushColor === "rainbow" ? "hsl(" + hueAngle + ", 95%, 62%)" : brushColor;
        if (brushStyle === "spray") {
          drawCtx.fillStyle = col;
          for (let s = 0; s < 14; s++) drawCtx.fillRect(sx + (Math.random() - 0.5) * brushSize * 3, sy + (Math.random() - 0.5) * brushSize * 3, 2, 2);
        } else {
          drawLineSymmetry(prevX, prevY, sx, sy, col);
        }
      }
      prevX = sx; prevY = sy;
    }
    overlayCtx.beginPath(); overlayCtx.arc(prevX, prevY, isEraser ? 22 : brushSize + 5, 0, Math.PI * 2);
    overlayCtx.strokeStyle = isEraser ? "#fb7185" : (brushColor === "rainbow" ? "#facc15" : brushColor);
    overlayCtx.lineWidth = 2.5; overlayCtx.stroke();
  } else {
    stopStroke();
    overlayCtx.beginPath(); overlayCtx.arc(x, y, 9, 0, Math.PI * 2);
    overlayCtx.strokeStyle = "#94a3b8"; overlayCtx.lineWidth = 2; overlayCtx.stroke();
  }
}

// --- SHARED GAME STARTER ---
function showGameOver(title, text) {
  gameRunning = false; gameOver = true;
  gameOverTitle.textContent = title; finalScoreText.textContent = text;
  gameOverBox.classList.remove("hidden");
}

function startCurrentGame() {
  gameRunning = true; gameOver = false; gameOverBox.classList.add("hidden");
  let w = gameCanvas.width, h = gameCanvas.height;

  if (activeTab === "slicer") {
    sScore = 0; sLives = 3; sTargets = []; sBursts = []; sBlade = []; sSpawn = 22;
    gameTipText.textContent = "⚔️ Slash glowing orbs • 💣 Avoid red bombs";
  } else if (activeTab === "pong") {
    pScore = 0; pAiScore = 0; pPlayerY = h / 2; pAiY = h / 2;
    pBall = { x: w / 2, y: h / 2, vx: 7, vy: 4 };
    gameTipText.textContent = "🏓 High-sensitivity paddle: Move Up & Down (First to 5 wins)";
  } else if (activeTab === "bubble") {
    bScore = 0; bTimeLeft = 30; bLastTick = Date.now(); bBubbles = []; bSpawn = 12;
    gameTipText.textContent = "🫧 Touch rising neon bubbles before 30s ends!";
  } else if (activeTab === "brick") {
    brScore = 0; brLives = 3; brPaddleX = w / 2;
    brBall = { x: w / 2, y: h - 90, vx: 5.5, vy: -5.5 };
    brBricks = [];
    let cols = 8, rows = 4, bw = (w - 100) / cols, bh = 26;
    let colors = ["#fb7185", "#facc15", "#4ade80", "#38bdf8"];
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++)
        brBricks.push({ x: 50 + c * bw + 4, y: 70 + r * (bh + 8), w: bw - 8, h: bh, color: colors[r], alive: true });
    gameTipText.textContent = "🧱 High-sensitivity paddle: Slide Left & Right to smash all bricks!";
  } else if (activeTab === "catcher") {
    cBasketX = w / 2; cItems = []; cScore = 0; cLives = 3; cSpawn = 20;
    gameTipText.textContent = "⭐ Slide Left & Right to catch Gold Stars and dodge Red Meteors!";
  } else if (activeTab === "flappy") {
    fShipY = h / 2; fPipes = []; fScore = 0; fSpawn = 35;
    gameTipText.textContent = "🚀 Move Up & Down to fly through the neon laser gates!";
  }
}
restartGameBtn.addEventListener("click", startCurrentGame);
resetGameBtn.addEventListener("click", startCurrentGame);

// --- 1. CYBER SLICER ---
function runSlicer(hand) {
  let w = gameCanvas.width, h = gameCanvas.height;
  hudLeft.textContent = "Score: " + sScore; hudCenter.textContent = "Lives: " + "❤️".repeat(Math.max(0, sLives)); hudRight.textContent = "Cyber Slicer";
  if (hand) { sBlade.push({ x: boostGameAxis(hand.indexX) * w, y: boostGameAxis(hand.indexY) * h }); if (sBlade.length > 10) sBlade.shift(); }
  else if (sBlade.length > 0) sBlade.shift();

  if (sBlade.length > 1) {
    gameCtx.save(); gameCtx.strokeStyle = "#38bdf8"; gameCtx.shadowColor = "#38bdf8"; gameCtx.shadowBlur = 16; gameCtx.lineCap = "round";
    for (let i = 1; i < sBlade.length; i++) {
      gameCtx.lineWidth = i * 1.4; gameCtx.beginPath(); gameCtx.moveTo(sBlade[i - 1].x, sBlade[i - 1].y); gameCtx.lineTo(sBlade[i].x, sBlade[i].y); gameCtx.stroke();
    }
    gameCtx.restore();
  }
  if (gameRunning) {
    sSpawn--;
    if (sSpawn <= 0) {
      let bomb = Math.random() < 0.2;
      let cols = ["#38bdf8", "#4ade80", "#facc15", "#c084fc"];
      sTargets.push({ x: 90 + Math.random() * (w - 180), y: h + 30, vx: (Math.random() - 0.5) * 4, vy: -(12 + Math.random() * 4), r: 28, bomb: bomb, color: bomb ? "#ef4444" : cols[Math.floor(Math.random() * cols.length)] });
      sSpawn = Math.max(18, 40 - Math.floor(sScore / 80));
    }
    let tip = sBlade.length > 0 ? sBlade[sBlade.length - 1] : null;
    for (let i = sTargets.length - 1; i >= 0; i--) {
      let t = sTargets[i]; t.x += t.vx; t.y += t.vy; t.vy += 0.26;
      gameCtx.fillStyle = t.color; gameCtx.beginPath(); gameCtx.arc(t.x, t.y, t.r, 0, Math.PI * 2); gameCtx.fill();
      if (t.bomb) { gameCtx.fillStyle = "#fff"; gameCtx.font = "18px sans-serif"; gameCtx.textAlign = "center"; gameCtx.fillText("💣", t.x, t.y + 6); }
      if (tip && Math.hypot(tip.x - t.x, tip.y - t.y) < t.r + 18) {
        for (let k = 0; k < 10; k++) { let a = Math.random() * Math.PI * 2; sBursts.push({ x: t.x, y: t.y, vx: Math.cos(a) * 5, vy: Math.sin(a) * 5, color: t.color, life: 18 }); }
        sTargets.splice(i, 1);
        if (t.bomb) { sLives--; if (sLives <= 0) showGameOver("Game Over", "Final Score: " + sScore); } else sScore += 10;
        continue;
      }
      if (t.y > h + 60) sTargets.splice(i, 1);
    }
  }
  for (let i = sBursts.length - 1; i >= 0; i--) {
    let b = sBursts[i]; b.x += b.vx; b.y += b.vy; b.life--;
    gameCtx.fillStyle = b.color; gameCtx.beginPath(); gameCtx.arc(b.x, b.y, 4, 0, Math.PI * 2); gameCtx.fill();
    if (b.life <= 0) sBursts.splice(i, 1);
  }
}

// --- 2. AIR PONG (High Sensitivity) ---
function runPong(hand) {
  let w = gameCanvas.width, h = gameCanvas.height;
  hudLeft.textContent = "You: " + pScore; hudCenter.textContent = "Air Pong"; hudRight.textContent = "AI: " + pAiScore;
  if (hand) pPlayerY += (boostGameAxis(hand.palmY) * h - pPlayerY) * 0.65;
  pAiY += (pBall.y - pAiY) * 0.08;

  if (gameRunning) {
    pBall.x += pBall.vx; pBall.y += pBall.vy;
    if (pBall.y < 14 || pBall.y > h - 14) pBall.vy *= -1;
    if (pBall.x < 46 && Math.abs(pBall.y - pPlayerY) < 62) { pBall.vx = Math.abs(pBall.vx) * 1.04; pBall.vy += (pBall.y - pPlayerY) * 0.08; }
    if (pBall.x > w - 46 && Math.abs(pBall.y - pAiY) < 62) pBall.vx = -Math.abs(pBall.vx) * 1.03;
    if (pBall.x < 0) { pAiScore++; pBall = { x: w / 2, y: h / 2, vx: 7, vy: (Math.random() - 0.5) * 6 }; if (pAiScore >= 5) showGameOver("AI Wins!", "Score: " + pScore + " - " + pAiScore); }
    else if (pBall.x > w) { pScore++; pBall = { x: w / 2, y: h / 2, vx: -7, vy: (Math.random() - 0.5) * 6 }; if (pScore >= 5) showGameOver("You Win! 🏆", "Score: " + pScore + " - " + pAiScore); }
  }
  gameCtx.strokeStyle = "#1e293b"; gameCtx.setLineDash([10, 10]); gameCtx.lineWidth = 3;
  gameCtx.beginPath(); gameCtx.moveTo(w / 2, 0); gameCtx.lineTo(w / 2, h); gameCtx.stroke(); gameCtx.setLineDash([]);
  gameCtx.fillStyle = "#38bdf8"; gameCtx.fillRect(24, pPlayerY - 55, 14, 110);
  gameCtx.fillStyle = "#fb7185"; gameCtx.fillRect(w - 38, pAiY - 55, 14, 110);
  gameCtx.fillStyle = "#facc15"; gameCtx.beginPath(); gameCtx.arc(pBall.x, pBall.y, 12, 0, Math.PI * 2); gameCtx.fill();
}

// --- 3. BUBBLE POP ---
function runBubblePop(hand) {
  let w = gameCanvas.width, h = gameCanvas.height;
  hudLeft.textContent = "Popped: " + bScore; hudCenter.textContent = "Time: " + bTimeLeft + "s"; hudRight.textContent = "Bubble Pop";
  let fx = hand ? boostGameAxis(hand.indexX) * w : null;
  let fy = hand ? boostGameAxis(hand.indexY) * h : null;

  if (gameRunning) {
    if (Date.now() - bLastTick >= 1000) { bTimeLeft--; bLastTick = Date.now(); if (bTimeLeft <= 0) showGameOver("Time's Up!", "Bubbles Popped: " + bScore); }
    bSpawn--;
    if (bSpawn <= 0) {
      let cols = ["#38bdf8", "#4ade80", "#facc15", "#c084fc", "#fb7185"];
      bBubbles.push({ x: 60 + Math.random() * (w - 120), y: h + 30, r: 24 + Math.random() * 18, vy: 2.5 + Math.random() * 3, color: cols[Math.floor(Math.random() * cols.length)] });
      bSpawn = 16;
    }
    for (let i = bBubbles.length - 1; i >= 0; i--) {
      let b = bBubbles[i]; b.y -= b.vy;
      gameCtx.strokeStyle = b.color; gameCtx.lineWidth = 3; gameCtx.fillStyle = b.color + "33";
      gameCtx.beginPath(); gameCtx.arc(b.x, b.y, b.r, 0, Math.PI * 2); gameCtx.fill(); gameCtx.stroke();
      if (fx !== null && Math.hypot(fx - b.x, fy - b.y) < b.r + 16) { bScore++; bBubbles.splice(i, 1); continue; }
      if (b.y < -50) bBubbles.splice(i, 1);
    }
  }
  if (fx !== null) { gameCtx.strokeStyle = "#fff"; gameCtx.lineWidth = 3; gameCtx.beginPath(); gameCtx.arc(fx, fy, 14, 0, Math.PI * 2); gameCtx.stroke(); }
}

// --- 4. BRICK BREAKER (High Sensitivity) ---
function runBrickBreaker(hand) {
  let w = gameCanvas.width, h = gameCanvas.height;
  hudLeft.textContent = "Score: " + brScore; hudCenter.textContent = "Lives: " + "❤️".repeat(Math.max(0, brLives)); hudRight.textContent = "Brick Breaker";
  if (hand) brPaddleX += (boostGameAxis(hand.palmX) * w - brPaddleX) * 0.65;
  brPaddleX = Math.max(70, Math.min(w - 70, brPaddleX));

  if (gameRunning) {
    brBall.x += brBall.vx; brBall.y += brBall.vy;
    if (brBall.x < 12 || brBall.x > w - 12) brBall.vx *= -1;
    if (brBall.y < 12) brBall.vy *= -1;
    if (brBall.y > h - 55 && brBall.y < h - 35 && Math.abs(brBall.x - brPaddleX) < 75) { brBall.vy = -Math.abs(brBall.vy); brBall.vx = (brBall.x - brPaddleX) * 0.12; }
    if (brBall.y > h + 20) { brLives--; if (brLives <= 0) showGameOver("Game Over", "Final Score: " + brScore); else brBall = { x: w / 2, y: h - 90, vx: 5.5, vy: -5.5 }; }
    let remaining = 0;
    for (let i = 0; i < brBricks.length; i++) {
      let b = brBricks[i]; if (!b.alive) continue; remaining++;
      if (brBall.x > b.x && brBall.x < b.x + b.w && brBall.y > b.y && brBall.y < b.y + b.h) { b.alive = false; brBall.vy *= -1; brScore += 10; }
    }
    if (remaining === 0) showGameOver("You Cleared All Bricks! 🏆", "Score: " + brScore);
  }
  for (let i = 0; i < brBricks.length; i++) { if (brBricks[i].alive) { gameCtx.fillStyle = brBricks[i].color; gameCtx.fillRect(brBricks[i].x, brBricks[i].y, brBricks[i].w, brBricks[i].h); } }
  gameCtx.fillStyle = "#38bdf8"; gameCtx.fillRect(brPaddleX - 65, h - 46, 130, 14);
  gameCtx.fillStyle = "#f8fafc"; gameCtx.beginPath(); gameCtx.arc(brBall.x, brBall.y, 11, 0, Math.PI * 2); gameCtx.fill();
}

// --- 5. STAR CATCHER (NEW GAME - High Sensitivity) ---
function runStarCatcher(hand) {
  let w = gameCanvas.width, h = gameCanvas.height;
  hudLeft.textContent = "Score: " + cScore; hudCenter.textContent = "Lives: " + "❤️".repeat(Math.max(0, cLives)); hudRight.textContent = "Star Catcher";
  if (hand) cBasketX += (boostGameAxis(hand.palmX) * w - cBasketX) * 0.65;
  cBasketX = Math.max(60, Math.min(w - 60, cBasketX));

  if (gameRunning) {
    cSpawn--;
    if (cSpawn <= 0) {
      let meteor = Math.random() < 0.25;
      cItems.push({ x: 50 + Math.random() * (w - 100), y: -20, vy: 5 + Math.random() * 3.5, meteor: meteor });
      cSpawn = Math.max(14, 30 - Math.floor(cScore / 60));
    }
    for (let i = cItems.length - 1; i >= 0; i--) {
      let it = cItems[i]; it.y += it.vy;
      gameCtx.fillStyle = it.meteor ? "#ef4444" : "#facc15";
      gameCtx.beginPath(); gameCtx.arc(it.x, it.y, 16, 0, Math.PI * 2); gameCtx.fill();
      gameCtx.fillStyle = "#fff"; gameCtx.font = "16px sans-serif"; gameCtx.textAlign = "center";
      gameCtx.fillText(it.meteor ? "☄️" : "⭐", it.x, it.y + 6);

      if (it.y > h - 65 && it.y < h - 25 && Math.abs(it.x - cBasketX) < 68) {
        cItems.splice(i, 1);
        if (it.meteor) { cLives--; if (cLives <= 0) showGameOver("Game Over", "Stars Caught: " + cScore); }
        else cScore += 10;
        continue;
      }
      if (it.y > h + 30) cItems.splice(i, 1);
    }
  }
  gameCtx.fillStyle = "#4ade80";
  gameCtx.fillRect(cBasketX - 58, h - 48, 116, 18);
}

// --- 6. FLAPPY HAND (NEW GAME - High Sensitivity) ---
function runFlappyHand(hand) {
  let w = gameCanvas.width, h = gameCanvas.height;
  hudLeft.textContent = "Score: " + fScore; hudCenter.textContent = "Flappy Hand"; hudRight.textContent = "Dodge Gates";
  if (hand) fShipY += (boostGameAxis(hand.palmY) * h - fShipY) * 0.65;
  fShipY = Math.max(24, Math.min(h - 24, fShipY));
  let shipX = 140;

  if (gameRunning) {
    fSpawn--;
    if (fSpawn <= 0) {
      let gap = 165;
      let gapY = 90 + Math.random() * (h - gap - 180);
      fPipes.push({ x: w + 40, gapY: gapY, gap: gap, passed: false });
      fSpawn = 72;
    }
    for (let i = fPipes.length - 1; i >= 0; i--) {
      let p = fPipes[i]; p.x -= 5.5;
      gameCtx.fillStyle = "#a855f7";
      gameCtx.fillRect(p.x, 0, 48, p.gapY);
      gameCtx.fillRect(p.x, p.gapY + p.gap, 48, h - (p.gapY + p.gap));

      if (!p.passed && p.x + 48 < shipX) { p.passed = true; fScore++; }
      if (shipX + 18 > p.x && shipX - 18 < p.x + 48) {
        if (fShipY - 16 < p.gapY || fShipY + 16 > p.gapY + p.gap) {
          showGameOver("Crashed!", "Gates Cleared: " + fScore);
        }
      }
      if (p.x < -60) fPipes.splice(i, 1);
    }
  }
  gameCtx.fillStyle = "#38bdf8";
  gameCtx.beginPath(); gameCtx.arc(shipX, fShipY, 18, 0, Math.PI * 2); gameCtx.fill();
}

// --- MAIN LOOP ---
function loop() {
  frameCount++;
  if (Date.now() - lastFpsTime >= 1000) { fpsBadge.textContent = frameCount + " FPS"; frameCount = 0; lastFpsTime = Date.now(); }
  overlayCtx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);

  if (activeTab !== "guide") {
    let hand = null;
    if (inputMode === "hand") {
      processVideoFrame(video);
      hand = getHandState();
    } else {
      hand = getObjectState(video);
    }

    if (!hand) {
      if (inputMode === "hand") { gestureDot.style.background = "#64748b"; gestureBadge.textContent = "Show hand"; }
      else gestureBadge.textContent = scannedColor ? "Show pen" : "Click Scan Object";
    } else {
      if (inputMode === "hand") {
        gestureDot.style.background = "#4ade80";
        gestureBadge.textContent = "Hand: " + hand.gesture;
        if (showSkeleton && hand.landmarks) drawHandSkeleton(overlayCtx, hand.landmarks, overlayCanvas.width, overlayCanvas.height);
      } else {
        gestureBadge.textContent = "Pen Active";
      }
    }

    if (activeTab === "draw") {
      runDrawMode(hand);
    } else {
      gameCtx.clearRect(0, 0, gameCanvas.width, gameCanvas.height);
      gameCtx.fillStyle = "rgba(8, 13, 24, 0.72)";
      gameCtx.fillRect(0, 0, gameCanvas.width, gameCanvas.height);

      if (gameOver && hand && hand.gesture === "PALM") startCurrentGame();
      else if (activeTab === "slicer") runSlicer(hand);
      else if (activeTab === "pong") runPong(hand);
      else if (activeTab === "bubble") runBubblePop(hand);
      else if (activeTab === "brick") runBrickBreaker(hand);
      else if (activeTab === "catcher") runStarCatcher(hand);
      else if (activeTab === "flappy") runFlappyHand(hand);
    }
  }
  requestAnimationFrame(loop);
}

async function startCamera() {
  try {
    let stream = await navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 180, facingMode: "user" }, audio: false });
    video.srcObject = stream;
    initGestureTracker(function () { gestureBadge.textContent = "Ready"; });
    requestAnimationFrame(loop);
  } catch (err) {
    gestureBadge.textContent = "Allow webcam";
  }
}
startCamera();