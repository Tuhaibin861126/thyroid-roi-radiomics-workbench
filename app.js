const config = window.MODEL_CONFIG;

const state = {
  image: null,
  imageBitmap: null,
  polygon: [],
  mode: "edit",
  draggingIndex: -1,
  view: { scale: 1, ox: 0, oy: 0 },
  metrics: null,
  features: null,
  scores: null,
  fileLabel: ""
};

const el = {
  canvas: document.getElementById("imageCanvas"),
  dicomInput: document.getElementById("dicomInput"),
  fileName: document.getElementById("fileName"),
  imageMode: document.getElementById("imageMode"),
  imageSize: document.getElementById("imageSize"),
  pixelSpacing: document.getElementById("pixelSpacing"),
  imageHint: document.getElementById("canvasHint"),
  roiOpacity: document.getElementById("roiOpacity"),
  roiVertices: document.getElementById("roiVertices"),
  roiArea: document.getElementById("roiArea"),
  roiMean: document.getElementById("roiMean"),
  tumorDiameter: document.getElementById("tumorDiameter"),
  nonSmoothMargin: document.getElementById("nonSmoothMargin"),
  ctirads4c: document.getElementById("ctirads4c"),
  multifocality: document.getElementById("multifocality"),
  richVascularity: document.getElementById("richVascularity"),
  finalRisk: document.getElementById("finalRisk"),
  riskTier: document.getElementById("riskTier"),
  riskCard: document.getElementById("riskCard"),
  clinicalProb: document.getElementById("clinicalProb"),
  radiomicsProb: document.getElementById("radiomicsProb"),
  fusionProb: document.getElementById("fusionProb"),
  radScore: document.getElementById("radScore"),
  workflowRoute: document.getElementById("workflowRoute"),
  featureTable: document.getElementById("featureTable")
};

const ctx = el.canvas.getContext("2d", { willReadFrequently: true });

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function sigmoid(x) {
  return 1 / (1 + Math.exp(-x));
}

function logit(p) {
  const v = clamp(p, 1e-6, 1 - 1e-6);
  return Math.log(v / (1 - v));
}

function pct(value) {
  return Number.isFinite(value) ? `${(value * 100).toFixed(1)}%` : "-";
}

function num(value, digits = 3) {
  return Number.isFinite(value) ? value.toFixed(digits) : "-";
}

function resizeCanvas() {
  const rect = el.canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const width = Math.max(360, Math.floor(rect.width * dpr));
  const height = Math.max(320, Math.floor(rect.height * dpr));
  if (el.canvas.width !== width || el.canvas.height !== height) {
    el.canvas.width = width;
    el.canvas.height = height;
  }
  drawScene();
}

function setMode(mode) {
  state.mode = mode;
  for (const id of ["toolEdit", "editModeBtn"]) document.getElementById(id).classList.toggle("active", mode === "edit");
  for (const id of ["toolDraw", "drawModeBtn"]) document.getElementById(id).classList.toggle("active", mode === "draw");
  el.imageHint.textContent = mode === "draw" ? "Click to add polygon points; double-click or Finish to close." : "Drag ROI vertices to refine the contour.";
}

function imageToCanvas(pt) {
  return {
    x: state.view.ox + pt.x * state.view.scale,
    y: state.view.oy + pt.y * state.view.scale
  };
}

function canvasToImage(pt) {
  return {
    x: (pt.x - state.view.ox) / state.view.scale,
    y: (pt.y - state.view.oy) / state.view.scale
  };
}

function pointerPosition(event) {
  const rect = el.canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  return {
    x: (event.clientX - rect.left) * dpr,
    y: (event.clientY - rect.top) * dpr
  };
}

function drawScene() {
  ctx.clearRect(0, 0, el.canvas.width, el.canvas.height);
  ctx.fillStyle = "#050505";
  ctx.fillRect(0, 0, el.canvas.width, el.canvas.height);

  if (!state.imageBitmap) {
    ctx.fillStyle = "#8a9692";
    ctx.font = `${16 * (window.devicePixelRatio || 1)}px Arial`;
    ctx.textAlign = "center";
    ctx.fillText("Upload DICOM or load demo image", el.canvas.width / 2, el.canvas.height / 2);
    return;
  }

  const scale = Math.min(el.canvas.width / state.image.width, el.canvas.height / state.image.height);
  const displayW = state.image.width * scale;
  const displayH = state.image.height * scale;
  state.view = {
    scale,
    ox: (el.canvas.width - displayW) / 2,
    oy: (el.canvas.height - displayH) / 2
  };

  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(state.imageBitmap, state.view.ox, state.view.oy, displayW, displayH);

  if (state.polygon.length > 0) {
    drawPolygon();
  }
}

function drawPolygon() {
  const points = state.polygon.map(imageToCanvas);
  const opacity = Number(el.roiOpacity.value);
  ctx.save();
  ctx.lineWidth = 2 * (window.devicePixelRatio || 1);
  ctx.strokeStyle = "#24c6b7";
  ctx.fillStyle = `rgba(36, 198, 183, ${opacity})`;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (const p of points.slice(1)) ctx.lineTo(p.x, p.y);
  if (state.mode !== "draw" || points.length > 2) ctx.closePath();
  ctx.fill();
  ctx.stroke();
  points.forEach((p, i) => {
    ctx.beginPath();
    ctx.fillStyle = i === state.draggingIndex ? "#f59e0b" : "#ffffff";
    ctx.strokeStyle = "#0f766e";
    ctx.arc(p.x, p.y, 5 * (window.devicePixelRatio || 1), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });
  ctx.restore();
}

function nearestVertex(canvasPt) {
  if (!state.polygon.length) return -1;
  const threshold = 12 * (window.devicePixelRatio || 1);
  let best = -1;
  let bestDist = Infinity;
  state.polygon.forEach((pt, i) => {
    const c = imageToCanvas(pt);
    const d = Math.hypot(c.x - canvasPt.x, c.y - canvasPt.y);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  });
  return bestDist <= threshold ? best : -1;
}

function autoRoi() {
  if (!state.image) return;
  const width = state.image.width;
  const height = state.image.height;
  const bbox = estimateTissueBox();
  const cx = bbox ? bbox.x + bbox.w * 0.58 : width * 0.56;
  const cy = bbox ? bbox.y + bbox.h * 0.48 : height * 0.50;
  const rx = bbox ? bbox.w * 0.18 : width * 0.14;
  const ry = bbox ? bbox.h * 0.16 : height * 0.12;
  const points = [];
  for (let i = 0; i < 36; i += 1) {
    const a = (Math.PI * 2 * i) / 36;
    points.push({
      x: clamp(cx + Math.cos(a) * rx, 0, width - 1),
      y: clamp(cy + Math.sin(a) * ry, 0, height - 1)
    });
  }
  state.polygon = points;
  setMode("edit");
  updateAnalysis();
  drawScene();
}

function estimateTissueBox() {
  if (!state.image || !state.image.gray) return null;
  const { width, height, gray } = state.image;
  let minX = width;
  let minY = height;
  let maxX = 0;
  let maxY = 0;
  let count = 0;
  for (let y = 0; y < height; y += 4) {
    for (let x = 0; x < width; x += 4) {
      const v = gray[y * width + x];
      if (v > 18 && x > width * 0.08 && x < width * 0.92 && y > height * 0.05 && y < height * 0.92) {
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
        count += 1;
      }
    }
  }
  if (count < 200) return null;
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

function pointInPolygon(x, y, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function roiPixels() {
  if (!state.image || state.polygon.length < 3) return [];
  const { width, height, gray } = state.image;
  const xs = state.polygon.map(p => p.x);
  const ys = state.polygon.map(p => p.y);
  const minX = clamp(Math.floor(Math.min(...xs)), 0, width - 1);
  const maxX = clamp(Math.ceil(Math.max(...xs)), 0, width - 1);
  const minY = clamp(Math.floor(Math.min(...ys)), 0, height - 1);
  const maxY = clamp(Math.ceil(Math.max(...ys)), 0, height - 1);
  const values = [];
  for (let y = minY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      if (pointInPolygon(x + 0.5, y + 0.5, state.polygon)) {
        values.push(gray[y * width + x]);
      }
    }
  }
  return values;
}

function calculateMetrics(values) {
  if (!values.length) return null;
  const n = values.length;
  const mean = values.reduce((a, b) => a + b, 0) / n;
  let variance = 0;
  let third = 0;
  let min = 255;
  let max = 0;
  const bins = new Array(32).fill(0);
  for (const v of values) {
    const d = v - mean;
    variance += d * d;
    third += d * d * d;
    min = Math.min(min, v);
    max = Math.max(max, v);
    bins[Math.min(31, Math.floor(v / 8))] += 1;
  }
  variance /= n;
  const sd = Math.sqrt(variance);
  const skew = third / n / Math.pow(sd + 1e-9, 3);
  let entropy = 0;
  let maxProb = 0;
  for (const c of bins) {
    if (c <= 0) continue;
    const p = c / n;
    entropy -= p * Math.log2(p);
    maxProb = Math.max(maxProb, p);
  }
  const lowFraction = values.filter(v => v < 80).length / n;
  const highFraction = values.filter(v => v > 175).length / n;
  return {
    count: n,
    mean,
    sd,
    variance,
    skew,
    min,
    max,
    entropy,
    maxProb,
    lowFraction,
    highFraction,
    dynamicRange: max - min
  };
}

function proxyRadiomicsFeatures(metrics) {
  if (!metrics) return {};
  const h = clamp(metrics.entropy / 5, 0, 1);
  const sdNorm = clamp(metrics.sd / 72, 0, 1.8);
  const rangeNorm = clamp(metrics.dynamicRange / 255, 0, 1);
  const skew = clamp(metrics.skew, -2.2, 2.2);
  const low = clamp(metrics.lowFraction, 0, 1);
  const high = clamp(metrics.highFraction, 0, 1);
  const mp = clamp(metrics.maxProb, 0.01, 1);
  return {
    usBModeLogSigma05Mm3DglszmZoneEntropy: 3.25 + h * 2.55 + sdNorm * 0.24,
    usBModeOriginalgldmDependenceEntropy: 6.10 + h * 1.34 + sdNorm * 0.28,
    usBModeLogSigma05Mm3DglcmSumEntropy: 1.48 + h * 0.72 + rangeNorm * 0.10,
    usBModeWaveletHHHgldmSmallDependenceLowGrayLevelEmphasis: 0.0033 + low * 0.0028 + sdNorm * 0.0006,
    usBModeWaveletHHHglrlmRunVariance: 1.30 + sdNorm * 0.46 + rangeNorm * 0.18,
    usBModeWaveletHHHglszmSmallAreaEmphasis: 0.07 + h * 0.22 + sdNorm * 0.10,
    usBModeWaveletLHLfirstorderSkewness: skew * 0.55 - 0.12,
    usBModeWaveletHHLglszmSmallAreaLowGrayLevelEmphasis: 0.035 + low * 0.13 + h * 0.018,
    usBModeWaveletLLHfirstorderEntropy: 1.34 + h * 0.82,
    usBModeWaveletLHHfirstorderMaximum: 12 + metrics.max * 0.19 + high * 10,
    usBModeWaveletLHHglcmMaximumProbability: clamp(0.25 + mp * 0.16, 0.05, 0.90),
    usBModeWaveletHLHglszmZoneEntropy: 1.75 + h * 1.45 + sdNorm * 0.25,
    usBModeLogSigma05Mm3DgldmDependenceEntropy: 5.05 + h * 0.52 + sdNorm * 0.23,
    usBModeWaveletHLHglszmSmallAreaEmphasis: 0.25 + h * 0.25 + rangeNorm * 0.13
  };
}

function clinicalInputs() {
  return {
    tumor_max_diameter_cm: Number(el.tumorDiameter.value) || 0,
    non_smooth_margin: el.nonSmoothMargin.checked ? 1 : 0,
    ctirads_4c: el.ctirads4c.checked ? 1 : 0,
    multifocality: el.multifocality.checked ? 1 : 0,
    rich_vascularity: el.richVascularity.checked ? 1 : 0
  };
}

function calculateScores(features) {
  const clinical = config.clinicalModel;
  const inputs = clinicalInputs();
  let clinicalLinear = clinical.intercept;
  for (const variable of clinical.variables) {
    const value = inputs[variable.key] ?? 0;
    clinicalLinear += variable.coefficient * ((value - variable.mean) / variable.sd);
  }
  const clinicalProbability = sigmoid(clinicalLinear);

  let radScore = config.radiomicsModel.intercept;
  if (features) {
    for (const feature of config.radiomicsModel.features) {
      const value = features[feature.key];
      if (Number.isFinite(value)) {
        radScore += feature.coefficient * ((value - feature.mean) / feature.sd);
      }
    }
  } else {
    radScore = NaN;
  }

  const radiomicsProbability = Number.isFinite(radScore)
    ? sigmoid(config.radiomicsModel.probabilityIntercept + config.radiomicsModel.probabilitySlope * radScore)
    : NaN;
  const fusionProbability = Number.isFinite(radScore)
    ? sigmoid(
        config.fusionModel.intercept +
          config.fusionModel.clinicalLogitCoefficient * logit(clinicalProbability) +
          config.fusionModel.radScoreCoefficient * radScore
      )
    : NaN;

  let route = "Clinical only";
  let finalProbability = clinicalProbability;
  if (clinicalProbability < clinical.lowerCutoff) {
    route = "Low clinical-risk pathway";
  } else if (clinicalProbability > clinical.upperCutoff) {
    route = "High clinical-risk pathway";
  } else {
    route = "Clinical uncertainty zone";
    finalProbability = fusionProbability;
  }
  if (!Number.isFinite(finalProbability)) finalProbability = clinicalProbability;

  let tier = "Intermediate risk";
  if (finalProbability < config.fusionModel.lowTierCutoff) tier = "Low risk";
  if (finalProbability >= config.fusionModel.highTierCutoff) tier = "High risk";
  return {
    clinicalLinear,
    clinicalProbability,
    radScore,
    radiomicsProbability,
    fusionProbability,
    route,
    finalProbability,
    tier
  };
}

function updateAnalysis() {
  const values = roiPixels();
  state.metrics = calculateMetrics(values);
  state.features = proxyRadiomicsFeatures(state.metrics);
  state.scores = calculateScores(state.features);
  renderMetrics();
  renderFeatureTable();
}

function renderMetrics() {
  const spacing = state.image?.spacing || [1, 1];
  const areaMm2 = state.metrics ? state.metrics.count * spacing[0] * spacing[1] : NaN;
  el.roiVertices.textContent = String(state.polygon.length);
  el.roiArea.textContent = Number.isFinite(areaMm2) ? `${areaMm2.toFixed(1)} mm2` : "-";
  el.roiMean.textContent = state.metrics ? state.metrics.mean.toFixed(1) : "-";

  const scores = state.scores || calculateScores(null);
  el.clinicalProb.textContent = pct(scores.clinicalProbability);
  el.radiomicsProb.textContent = pct(scores.radiomicsProbability);
  el.fusionProb.textContent = pct(scores.fusionProbability);
  el.radScore.textContent = num(scores.radScore, 3);
  el.workflowRoute.textContent = scores.route;
  el.finalRisk.textContent = pct(scores.finalProbability);
  el.riskTier.textContent = scores.tier;
  el.riskCard.classList.remove("low", "intermediate", "high");
  if (scores.tier.startsWith("Low")) el.riskCard.classList.add("low");
  else if (scores.tier.startsWith("High")) el.riskCard.classList.add("high");
  else el.riskCard.classList.add("intermediate");
}

function renderFeatureTable() {
  if (!state.features) {
    el.featureTable.innerHTML = "<table><tbody><tr><td>No ROI-derived features</td></tr></tbody></table>";
    return;
  }
  const rows = config.radiomicsModel.features
    .map(feature => {
      const value = state.features[feature.key];
      return `<tr><td>${feature.label}</td><td>${Number.isFinite(value) ? value.toFixed(4) : "-"}</td></tr>`;
    })
    .join("");
  el.featureTable.innerHTML = `<table><thead><tr><th>Feature</th><th>Value</th></tr></thead><tbody>${rows}</tbody></table>`;
}

function readAscii(view, offset, length) {
  let s = "";
  for (let i = 0; i < length; i += 1) {
    const c = view.getUint8(offset + i);
    if (c !== 0) s += String.fromCharCode(c);
  }
  return s.trim();
}

function findTag(view, group, element, start = 132) {
  for (let i = start; i < view.byteLength - 12; i += 2) {
    if (view.getUint16(i, true) === group && view.getUint16(i + 2, true) === element) {
      const vr = readAscii(view, i + 4, 2);
      const longVR = ["OB", "OW", "OF", "SQ", "UT", "UN"].includes(vr);
      const length = longVR ? view.getUint32(i + 8, true) : view.getUint16(i + 6, true);
      const valueOffset = longVR ? i + 12 : i + 8;
      return { offset: i, vr, length, valueOffset };
    }
  }
  return null;
}

function readUS(view, group, element, fallback = 0) {
  const tag = findTag(view, group, element);
  return tag && tag.length >= 2 ? view.getUint16(tag.valueOffset, true) : fallback;
}

function readStringTag(view, group, element, fallback = "") {
  const tag = findTag(view, group, element);
  return tag ? readAscii(view, tag.valueOffset, tag.length) : fallback;
}

function parseDicom(arrayBuffer) {
  const view = new DataView(arrayBuffer);
  const marker = readAscii(view, 128, 4);
  if (marker !== "DICM") throw new Error("The selected file does not contain a DICOM preamble.");

  const rows = readUS(view, 0x0028, 0x0010);
  const columns = readUS(view, 0x0028, 0x0011);
  const samples = readUS(view, 0x0028, 0x0002, 1);
  const bitsAllocated = readUS(view, 0x0028, 0x0100, 8);
  const photo = readStringTag(view, 0x0028, 0x0004, "MONOCHROME2");
  const modality = readStringTag(view, 0x0008, 0x0060, "US");
  const manufacturer = readStringTag(view, 0x0008, 0x0070, "");
  const model = readStringTag(view, 0x0008, 0x1090, "");
  const spacingRaw = readStringTag(view, 0x0028, 0x0030, "");
  const spacing = spacingRaw
    .split("\\")
    .map(v => Number(v))
    .filter(v => Number.isFinite(v) && v > 0);
  const frames = Number(readStringTag(view, 0x0028, 0x0008, "1")) || 1;
  const pixel = findTag(view, 0x7fe0, 0x0010);
  if (!pixel) throw new Error("Pixel data tag was not found.");
  if (bitsAllocated !== 8) throw new Error(`Only 8-bit uncompressed ultrasound DICOM is supported in this browser build. Found ${bitsAllocated}-bit data.`);
  if (!rows || !columns) throw new Error("Image rows or columns were not found.");
  if (frames > 1) throw new Error(`This file contains ${frames} frames. Use a single-frame B-mode DICOM for the browser build.`);

  const pixelCount = rows * columns;
  const bytes = new Uint8Array(arrayBuffer, pixel.valueOffset, Math.min(pixel.length, arrayBuffer.byteLength - pixel.valueOffset));
  const rgba = new Uint8ClampedArray(pixelCount * 4);
  const gray = new Uint8Array(pixelCount);
  if (samples === 1 && photo.includes("MONOCHROME")) {
    for (let i = 0; i < pixelCount; i += 1) {
      const v = bytes[i] || 0;
      gray[i] = v;
      rgba[i * 4] = v;
      rgba[i * 4 + 1] = v;
      rgba[i * 4 + 2] = v;
      rgba[i * 4 + 3] = 255;
    }
  } else if (samples === 3 && photo.includes("RGB")) {
    for (let i = 0; i < pixelCount; i += 1) {
      const r = bytes[i * 3] || 0;
      const g = bytes[i * 3 + 1] || 0;
      const b = bytes[i * 3 + 2] || 0;
      const v = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
      gray[i] = v;
      rgba[i * 4] = r;
      rgba[i * 4 + 1] = g;
      rgba[i * 4 + 2] = b;
      rgba[i * 4 + 3] = 255;
    }
  } else {
    throw new Error(`Unsupported DICOM photometric interpretation: ${photo}.`);
  }
  return {
    width: columns,
    height: rows,
    rgba,
    gray,
    spacing: spacing.length >= 2 ? [spacing[1], spacing[0]] : [1, 1],
    metadata: { modality, manufacturer, model, photo, samples, frames }
  };
}

async function setImageFromRgba(image, label) {
  const offscreen = document.createElement("canvas");
  offscreen.width = image.width;
  offscreen.height = image.height;
  const octx = offscreen.getContext("2d");
  const imgData = new ImageData(image.rgba, image.width, image.height);
  octx.putImageData(imgData, 0, 0);
  const bitmap = await createImageBitmap(offscreen);
  state.image = image;
  state.imageBitmap = bitmap;
  state.fileLabel = label;
  state.polygon = [];
  state.metrics = null;
  state.features = null;
  state.scores = null;
  updateImageMeta(label);
  autoRoi();
}

function updateImageMeta(label) {
  el.fileName.textContent = label;
  el.imageMode.textContent = state.image?.metadata?.photo || "-";
  el.imageSize.textContent = state.image ? `${state.image.width} x ${state.image.height}` : "-";
  el.pixelSpacing.textContent = state.image ? `${state.image.spacing[0].toFixed(4)} x ${state.image.spacing[1].toFixed(4)} mm` : "-";
}

async function handleDicomUpload(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    const buffer = await file.arrayBuffer();
    const image = parseDicom(buffer);
    await setImageFromRgba(image, file.name);
  } catch (error) {
    el.imageHint.textContent = error.message;
    console.error(error);
  }
}

async function loadDemo() {
  const img = new Image();
  img.src = "assets/demo_case.png";
  await new Promise((resolve, reject) => {
    img.onload = resolve;
    img.onerror = reject;
  });
  const offscreen = document.createElement("canvas");
  offscreen.width = img.naturalWidth;
  offscreen.height = img.naturalHeight;
  const octx = offscreen.getContext("2d");
  octx.drawImage(img, 0, 0);
  const data = octx.getImageData(0, 0, offscreen.width, offscreen.height);
  const gray = new Uint8Array(offscreen.width * offscreen.height);
  for (let i = 0; i < gray.length; i += 1) {
    const r = data.data[i * 4];
    const g = data.data[i * 4 + 1];
    const b = data.data[i * 4 + 2];
    gray[i] = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
  }
  await setImageFromRgba(
    {
      width: offscreen.width,
      height: offscreen.height,
      rgba: data.data,
      gray,
      spacing: [0.0686, 0.0686],
      metadata: { modality: "US", manufacturer: "Philips Medical Systems", model: "EPIQ 7", photo: "MONOCHROME2", samples: 1, frames: 1 }
    },
    "demo_case.png"
  );
  state.polygon = demoPolygon(offscreen.width, offscreen.height);
  updateAnalysis();
  drawScene();
}

function demoPolygon(width, height) {
  const cx = width * 0.565;
  const cy = height * 0.43;
  const rx = width * 0.17;
  const ry = height * 0.15;
  const points = [];
  for (let i = 0; i < 34; i += 1) {
    const a = (Math.PI * 2 * i) / 34;
    const wobble = 1 + Math.sin(i * 1.7) * 0.04;
    points.push({ x: cx + Math.cos(a) * rx * wobble, y: cy + Math.sin(a) * ry * wobble });
  }
  return points;
}

function makeMaskCanvas() {
  if (!state.image || state.polygon.length < 3) return null;
  const c = document.createElement("canvas");
  c.width = state.image.width;
  c.height = state.image.height;
  const cctx = c.getContext("2d");
  cctx.fillStyle = "#000";
  cctx.fillRect(0, 0, c.width, c.height);
  cctx.fillStyle = "#fff";
  cctx.beginPath();
  cctx.moveTo(state.polygon[0].x, state.polygon[0].y);
  for (const p of state.polygon.slice(1)) cctx.lineTo(p.x, p.y);
  cctx.closePath();
  cctx.fill();
  return c;
}

function exportOverlayCanvas() {
  if (!state.image || !state.imageBitmap) return null;
  const c = document.createElement("canvas");
  c.width = state.image.width;
  c.height = state.image.height;
  const cctx = c.getContext("2d");
  cctx.drawImage(state.imageBitmap, 0, 0);
  if (state.polygon.length > 2) {
    cctx.fillStyle = "rgba(36, 198, 183, 0.32)";
    cctx.strokeStyle = "#24c6b7";
    cctx.lineWidth = 3;
    cctx.beginPath();
    cctx.moveTo(state.polygon[0].x, state.polygon[0].y);
    for (const p of state.polygon.slice(1)) cctx.lineTo(p.x, p.y);
    cctx.closePath();
    cctx.fill();
    cctx.stroke();
  }
  return c;
}

function downloadBlob(blob, filename) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 500);
}

function exportJson() {
  updateAnalysis();
  const payload = {
    app: config.appName,
    version: config.version,
    image: {
      file: state.fileLabel,
      width: state.image?.width,
      height: state.image?.height,
      spacing: state.image?.spacing,
      metadata: state.image?.metadata
    },
    clinical_inputs: clinicalInputs(),
    roi_polygon: state.polygon.map(p => ({ x: Number(p.x.toFixed(2)), y: Number(p.y.toFixed(2)) })),
    roi_metrics: state.metrics,
    radiomics_features: state.features,
    scores: state.scores
  };
  downloadBlob(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }), "roi_radiomics_result.json");
}

function exportMask() {
  const mask = makeMaskCanvas();
  if (!mask) return;
  mask.toBlob(blob => downloadBlob(blob, "roi_mask.png"));
}

function exportOverlay() {
  const overlay = exportOverlayCanvas();
  if (!overlay) return;
  overlay.toBlob(blob => downloadBlob(blob, "roi_overlay.png"));
}

function exportCsv() {
  updateAnalysis();
  const rows = [["field", "value"]];
  const scores = state.scores || {};
  rows.push(["clinical_probability", scores.clinicalProbability ?? ""]);
  rows.push(["rad_score", scores.radScore ?? ""]);
  rows.push(["radiomics_probability", scores.radiomicsProbability ?? ""]);
  rows.push(["fusion_probability", scores.fusionProbability ?? ""]);
  rows.push(["final_probability", scores.finalProbability ?? ""]);
  rows.push(["risk_tier", scores.tier ?? ""]);
  for (const feature of config.radiomicsModel.features) {
    rows.push([feature.key, state.features?.[feature.key] ?? ""]);
  }
  const csv = rows.map(row => row.map(v => `"${String(v).replaceAll('"', '""')}"`).join(",")).join("\n");
  downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), "roi_radiomics_features.csv");
}

function installEvents() {
  window.addEventListener("resize", resizeCanvas);
  el.dicomInput.addEventListener("change", handleDicomUpload);
  el.roiOpacity.addEventListener("input", drawScene);
  document.getElementById("loadDemoBtn").addEventListener("click", loadDemo);
  document.getElementById("resetViewBtn").addEventListener("click", () => {
    if (state.image) autoRoi();
  });
  document.getElementById("autoRoiBtn").addEventListener("click", autoRoi);
  document.getElementById("drawModeBtn").addEventListener("click", () => setMode("draw"));
  document.getElementById("editModeBtn").addEventListener("click", () => setMode("edit"));
  document.getElementById("toolDraw").addEventListener("click", () => setMode("draw"));
  document.getElementById("toolEdit").addEventListener("click", () => setMode("edit"));
  document.getElementById("undoBtn").addEventListener("click", () => {
    state.polygon.pop();
    updateAnalysis();
    drawScene();
  });
  document.getElementById("clearRoiBtn").addEventListener("click", () => {
    state.polygon = [];
    updateAnalysis();
    drawScene();
  });
  document.getElementById("finishRoiBtn").addEventListener("click", () => {
    if (state.polygon.length >= 3) setMode("edit");
    updateAnalysis();
    drawScene();
  });
  for (const input of [el.tumorDiameter, el.nonSmoothMargin, el.ctirads4c, el.multifocality, el.richVascularity]) {
    input.addEventListener("input", () => {
      updateAnalysis();
    });
  }
  document.getElementById("exportJsonBtn").addEventListener("click", exportJson);
  document.getElementById("exportMaskBtn").addEventListener("click", exportMask);
  document.getElementById("exportOverlayBtn").addEventListener("click", exportOverlay);
  document.getElementById("exportCsvBtn").addEventListener("click", exportCsv);

  el.canvas.addEventListener("mousedown", event => {
    if (!state.image) return;
    const cpt = pointerPosition(event);
    const ipt = canvasToImage(cpt);
    if (ipt.x < 0 || ipt.y < 0 || ipt.x >= state.image.width || ipt.y >= state.image.height) return;
    if (state.mode === "draw") {
      state.polygon.push({ x: clamp(ipt.x, 0, state.image.width - 1), y: clamp(ipt.y, 0, state.image.height - 1) });
      updateAnalysis();
      drawScene();
      return;
    }
    state.draggingIndex = nearestVertex(cpt);
  });

  el.canvas.addEventListener("mousemove", event => {
    if (state.draggingIndex < 0 || !state.image) return;
    const ipt = canvasToImage(pointerPosition(event));
    state.polygon[state.draggingIndex] = {
      x: clamp(ipt.x, 0, state.image.width - 1),
      y: clamp(ipt.y, 0, state.image.height - 1)
    };
    updateAnalysis();
    drawScene();
  });

  window.addEventListener("mouseup", () => {
    state.draggingIndex = -1;
  });

  el.canvas.addEventListener("dblclick", () => {
    if (state.mode === "draw" && state.polygon.length >= 3) {
      setMode("edit");
      updateAnalysis();
      drawScene();
    }
  });
}

function init() {
  document.getElementById("modelStatus").textContent = `${config.version}`;
  installEvents();
  setMode("edit");
  renderMetrics();
  renderFeatureTable();
  resizeCanvas();
}

init();
