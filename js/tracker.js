// --- 1. HAND TRACKER ---
let latestHand = null;
let lastSeenTime = 0;
let handsModel = null;
let isBusy = false;
let lastSendTime = 0;

function getDistance(a, b) {
  let dx = a.x - b.x;
  let dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

function initGestureTracker(onReady) {
  handsModel = new Hands({
    locateFile: function (file) {
      return "https://cdn.jsdelivr.net/npm/@mediapipe/hands/" + file;
    }
  });

  handsModel.setOptions({
    maxNumHands: 1,
    modelComplexity: 0,
    minDetectionConfidence: 0.5,
    minTrackingConfidence: 0.5
  });

  handsModel.onResults(function (results) {
    if (!results.multiHandLandmarks || results.multiHandLandmarks.length === 0) return;

    let lm = results.multiHandLandmarks[0];
    let wrist = lm[0];

    let indexUp = getDistance(lm[8], wrist) > getDistance(lm[6], wrist) * 1.12;
    let middleUp = getDistance(lm[12], wrist) > getDistance(lm[10], wrist) * 1.12;
    let ringUp = getDistance(lm[16], wrist) > getDistance(lm[14], wrist) * 1.10;
    let pinkyUp = getDistance(lm[20], wrist) > getDistance(lm[18], wrist) * 1.10;

    let gesture = "HOVER";
    if (indexUp && !middleUp && !ringUp && !pinkyUp) gesture = "DRAW";
    else if (indexUp && middleUp && ringUp && pinkyUp) gesture = "PALM";
    else if (!indexUp && !middleUp && !ringUp && !pinkyUp) gesture = "FIST";

    latestHand = {
      landmarks: lm,
      gesture: gesture,
      indexX: 1 - lm[8].x,
      indexY: lm[8].y,
      palmX: 1 - lm[9].x,
      palmY: lm[9].y
    };
    lastSeenTime = Date.now();
  });

  if (onReady) onReady();
}

async function processVideoFrame(video) {
  if (!handsModel || video.readyState < 2) return;
  if (isBusy && Date.now() - lastSendTime > 400) isBusy = false;
  if (isBusy) return;

  isBusy = true;
  lastSendTime = Date.now();
  try {
    await handsModel.send({ image: video });
  } catch (err) {}
  isBusy = false;
}

function getHandState() {
  if (latestHand && Date.now() - lastSeenTime < 220) return latestHand;
  return null;
}

let HAND_LINES = [
  [0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]
];

function drawHandSkeleton(ctx, landmarks, width, height) {
  ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
  ctx.lineWidth = 2;
  for (let i = 0; i < HAND_LINES.length; i++) {
    let a = landmarks[HAND_LINES[i][0]];
    let b = landmarks[HAND_LINES[i][1]];
    ctx.beginPath();
    ctx.moveTo((1 - a.x) * width, a.y * height);
    ctx.lineTo((1 - b.x) * width, b.y * height);
    ctx.stroke();
  }
  for (let i = 0; i < landmarks.length; i++) {
    let p = landmarks[i];
    ctx.beginPath();
    ctx.arc((1 - p.x) * width, p.y * height, i === 8 ? 5 : 3, 0, Math.PI * 2);
    ctx.fillStyle = i === 8 ? "#38bdf8" : "#cbd5e1";
    ctx.fill();
  }
}

// --- 2. SMART HSV PEN / OBJECT SCANNER ---
let OBJ_W = 160, OBJ_H = 90;
let objCanvas = document.createElement("canvas");
objCanvas.width = OBJ_W;
objCanvas.height = OBJ_H;
let objCtx = objCanvas.getContext("2d", { willReadFrequently: true });
let scannedColor = null;

function rgbToHsv(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  let max = Math.max(r, g, b), min = Math.min(r, g, b);
  let d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h = Math.round(h * 60);
    if (h < 0) h += 360;
  }
  let s = max === 0 ? 0 : d / max;
  return { h: h, s: s, v: max };
}

function hueDiff(h1, h2) {
  let diff = Math.abs(h1 - h2);
  return diff > 180 ? 360 - diff : diff;
}

function grabMirroredPixels(video) {
  objCtx.save();
  objCtx.translate(OBJ_W, 0);
  objCtx.scale(-1, 1);
  objCtx.drawImage(video, 0, 0, OBJ_W, OBJ_H);
  objCtx.restore();
  return objCtx.getImageData(0, 0, OBJ_W, OBJ_H).data;
}

// Scan object held inside the center green box
function scanCenterObject(video) {
  if (video.readyState < 2) return null;
  let data = grabMirroredPixels(video);
  let cx = Math.floor(OBJ_W / 2);
  let cy = Math.floor(OBJ_H / 2);
  let r = 0, g = 0, b = 0, count = 0;

  for (let dy = -3; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      let i = ((cy + dy) * OBJ_W + (cx + dx)) * 4;
      r += data[i];
      g += data[i + 1];
      b += data[i + 2];
      count++;
    }
  }

  r = Math.round(r / count);
  g = Math.round(g / count);
  b = Math.round(b / count);

  let hsv = rgbToHsv(r, g, b);
  scannedColor = {
    r: r, g: g, b: b,
    h: hsv.h, s: hsv.s, v: hsv.v,
    isLight: hsv.v > 0.9 && hsv.s < 0.2 // Flashlight mode
  };
  return scannedColor;
}

// Track ONLY the strongest matching cluster (ignores background noise)
function getObjectState(video) {
  if (!scannedColor || video.readyState < 2) return null;
  let data = grabMirroredPixels(video);

  let cols = 16, rows = 9;
  let cellW = OBJ_W / cols, cellH = OBJ_H / rows;
  let grid = new Array(cols * rows).fill(0);
  let matches = [];

  for (let y = 0; y < OBJ_H; y++) {
    for (let x = 0; x < OBJ_W; x++) {
      let i = (y * OBJ_W + x) * 4;
      let hsv = rgbToHsv(data[i], data[i + 1], data[i + 2]);
      let isMatch = false;

      if (scannedColor.isLight) {
        isMatch = hsv.v > 0.92 && hsv.s < 0.25;
      } else {
        isMatch =
          hsv.s > Math.max(0.28, scannedColor.s - 0.30) &&
          hsv.v > 0.22 &&
          hueDiff(hsv.h, scannedColor.h) <= 16;
      }

      if (isMatch) {
        let gx = Math.min(cols - 1, Math.floor(x / cellW));
        let gy = Math.min(rows - 1, Math.floor(y / cellH));
        grid[gy * cols + gx]++;
        matches.push(x, y);
      }
    }
  }

  // Find the cell with the highest density of matching pixels
  let bestCell = -1, bestCount = 0;
  for (let c = 0; c < grid.length; c++) {
    if (grid[c] > bestCount) {
      bestCount = grid[c];
      bestCell = c;
    }
  }

  if (bestCount < 6) return null;

  let bestX = (bestCell % cols) * cellW + cellW / 2;
  let bestY = Math.floor(bestCell / cols) * cellH + cellH / 2;

  // Average only pixels near the winning cluster
  let sumX = 0, sumY = 0, finalCount = 0;
  for (let m = 0; m < matches.length; m += 2) {
    let px = matches[m], py = matches[m + 1];
    if (Math.abs(px - bestX) <= 18 && Math.abs(py - bestY) <= 18) {
      sumX += px;
      sumY += py;
      finalCount++;
    }
  }

  if (finalCount < 6) return null;
  let nx = (sumX / finalCount) / OBJ_W;
  let ny = (sumY / finalCount) / OBJ_H;

  return {
    landmarks: null,
    gesture: "DRAW",
    indexX: nx,
    indexY: ny,
    palmX: nx,
    palmY: ny
  };
}