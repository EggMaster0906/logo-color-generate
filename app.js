const defaultFiles = [
  { name: "圓形底色", url: "assets/logo-circle.svg" },
  { name: "紅樓背景", url: "assets/logo-background.svg" },
  { name: "文字", url: "assets/logo-font.svg" },
];

const state = {
  layers: [],
  mode: "balanced",
};

const previewStage = document.querySelector("#previewStage");
const layerList = document.querySelector("#layerList");
const paletteStrip = document.querySelector("#paletteStrip");
const svgInput = document.querySelector("#svgInput");
const randomizeBtn = document.querySelector("#randomizeBtn");
const downloadBtn = document.querySelector("#downloadBtn");
const sampleBtn = document.querySelector("#sampleBtn");
const clearBtn = document.querySelector("#clearBtn");
const modeButtons = document.querySelectorAll(".mode-button");

async function loadDefaultFiles() {
  const sources = await Promise.all(
    defaultFiles.map(async (file) => {
      const response = await fetch(file.url);
      return {
        name: file.name,
        source: await response.text(),
      };
    }),
  );

  state.layers = sources.map((file, index) => createLayer(file.name, file.source, index));
  randomizeColors();
}

function createLayer(name, source, index = state.layers.length) {
  return {
    id: crypto.randomUUID(),
    name: name.replace(/\.svg$/i, "") || `SVG ${index + 1}`,
    source,
    color: generatePalette(index + 1, state.mode)[index] ?? "#17201b",
    locked: false,
    visible: true,
  };
}

function randomizeColors() {
  const editableLayers = state.layers.filter((layer) => !layer.locked);
  const palette = generatePalette(editableLayers.length, state.mode);

  editableLayers.forEach((layer, index) => {
    layer.color = palette[index];
  });

  render();
}

function generatePalette(count, mode) {
  if (count <= 0) return [];

  const settings = {
    balanced: { saturation: [54, 70], lightness: [28, 78] },
    soft: { saturation: [32, 48], lightness: [38, 82] },
    bold: { saturation: [68, 86], lightness: [22, 72] },
  }[mode];

  const baseHue = Math.floor(Math.random() * 360);
  const palette = [];

  for (let index = 0; index < count; index += 1) {
    const hue = (baseHue + index * (360 / Math.max(count, 2)) + randomBetween(-10, 10) + 360) % 360;
    const saturation = randomBetween(settings.saturation[0], settings.saturation[1]);
    const lightness =
      count === 1
        ? randomBetween(34, 58)
        : index % 2 === 0
          ? randomBetween(settings.lightness[0], Math.min(settings.lightness[0] + 18, 62))
          : randomBetween(Math.max(settings.lightness[1] - 18, 44), settings.lightness[1]);

    palette.push(hslToHex(hue, saturation, lightness));
  }

  return enforceDifferences(palette);
}

function enforceDifferences(colors) {
  const adjusted = [...colors];

  for (let index = 1; index < adjusted.length; index += 1) {
    let attempts = 0;
    while (contrastRatio(adjusted[index - 1], adjusted[index]) < 2.4 && attempts < 8) {
      const rgb = hexToRgb(adjusted[index]);
      const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
      const nextLightness = hsl.l > 50 ? Math.max(22, hsl.l - 18) : Math.min(84, hsl.l + 20);
      adjusted[index] = hslToHex(hsl.h, hsl.s, nextLightness);
      attempts += 1;
    }
  }

  return adjusted;
}

function render() {
  renderPreview();
  renderLayers();
  renderPalette();
}

function renderPreview() {
  previewStage.innerHTML = "";

  const visibleLayers = state.layers.filter((layer) => layer.visible);
  if (!visibleLayers.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = "上傳 SVG 後會顯示在這裡";
    previewStage.append(empty);
    return;
  }

  visibleLayers.forEach((layer) => {
    const wrapper = document.createElement("div");
    wrapper.className = "logo-layer";
    wrapper.innerHTML = colorizeSvg(layer.source, layer.color);
    previewStage.append(wrapper);
  });
}

function renderLayers() {
  layerList.innerHTML = "";

  if (!state.layers.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = "目前沒有圖層";
    layerList.append(empty);
    return;
  }

  state.layers.forEach((layer) => {
    const item = document.createElement("div");
    item.className = "layer-item";

    const colorInput = document.createElement("input");
    colorInput.className = "layer-color";
    colorInput.type = "color";
    colorInput.value = layer.color;
    colorInput.setAttribute("aria-label", `${layer.name} 顏色`);
    colorInput.addEventListener("input", () => {
      layer.color = colorInput.value;
      renderPreview();
      renderPalette();
      item.querySelector(".layer-meta").textContent = layer.color.toUpperCase();
    });

    const main = document.createElement("div");
    main.className = "layer-main";

    const nameInput = document.createElement("input");
    nameInput.className = "layer-name";
    nameInput.value = layer.name;
    nameInput.setAttribute("aria-label", "圖層名稱");
    nameInput.addEventListener("input", () => {
      layer.name = nameInput.value.trim() || "未命名";
      renderPalette();
    });

    const meta = document.createElement("div");
    meta.className = "layer-meta";
    meta.textContent = layer.color.toUpperCase();

    main.append(nameInput, meta);

    const actions = document.createElement("div");
    actions.className = "layer-actions";

    const visibleButton = document.createElement("button");
    visibleButton.className = "icon-button";
    visibleButton.type = "button";
    visibleButton.textContent = layer.visible ? "◉" : "○";
    visibleButton.title = layer.visible ? "隱藏圖層" : "顯示圖層";
    visibleButton.setAttribute("aria-label", visibleButton.title);
    visibleButton.addEventListener("click", () => {
      layer.visible = !layer.visible;
      render();
    });

    const lockButton = document.createElement("button");
    lockButton.className = "icon-button lock-button";
    lockButton.type = "button";
    lockButton.innerHTML = '<span class="lock-shape" aria-hidden="true"></span>';
    lockButton.title = layer.locked ? "解除鎖定" : "鎖定顏色";
    lockButton.classList.toggle("is-locked", layer.locked);
    lockButton.setAttribute("aria-pressed", String(layer.locked));
    lockButton.setAttribute("aria-label", lockButton.title);
    lockButton.addEventListener("click", () => {
      layer.locked = !layer.locked;
      renderLayers();
    });

    const deleteButton = document.createElement("button");
    deleteButton.className = "icon-button";
    deleteButton.type = "button";
    deleteButton.textContent = "×";
    deleteButton.title = "刪除圖層";
    deleteButton.setAttribute("aria-label", deleteButton.title);
    deleteButton.addEventListener("click", () => {
      state.layers = state.layers.filter((candidate) => candidate.id !== layer.id);
      render();
    });

    actions.append(visibleButton, lockButton, deleteButton);
    item.append(colorInput, main, actions);
    layerList.append(item);
  });
}

function renderPalette() {
  paletteStrip.innerHTML = "";

  state.layers.forEach((layer) => {
    const swatch = document.createElement("div");
    swatch.className = "swatch";

    const chip = document.createElement("div");
    chip.className = "swatch-chip";
    chip.style.background = layer.color;

    const text = document.createElement("div");
    text.className = "swatch-text";

    const name = document.createElement("strong");
    name.textContent = layer.name;

    const codeInput = document.createElement("input");
    codeInput.className = "swatch-code";
    codeInput.type = "text";
    codeInput.value = layer.color.toUpperCase();
    codeInput.maxLength = 7;
    codeInput.spellcheck = false;
    codeInput.setAttribute("aria-label", `${layer.name} 色碼`);
    codeInput.addEventListener("input", () => {
      const normalizedColor = normalizeHexColor(codeInput.value);
      codeInput.classList.toggle("is-invalid", !normalizedColor);

      if (!normalizedColor) return;

      layer.color = normalizedColor;
      codeInput.value = normalizedColor.toUpperCase();
      chip.style.background = normalizedColor;
      renderPreview();
      renderLayers();
    });
    codeInput.addEventListener("blur", () => {
      const normalizedColor = normalizeHexColor(codeInput.value);
      codeInput.value = (normalizedColor || layer.color).toUpperCase();
      codeInput.classList.remove("is-invalid");
    });

    text.append(name, codeInput);

    swatch.append(chip, text);
    paletteStrip.append(swatch);
  });
}

function colorizeSvg(source, color, exportMode = false) {
  const parser = new DOMParser();
  const documentSvg = parser.parseFromString(source, "image/svg+xml");
  const parserError = documentSvg.querySelector("parsererror");

  if (parserError) {
    return "";
  }

  const svg = documentSvg.querySelector("svg");
  if (!svg) return "";

  sanitizeSvg(svg);

  svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
  if (exportMode) {
    svg.setAttribute("x", "0");
    svg.setAttribute("y", "0");
    svg.setAttribute("width", "1000");
    svg.setAttribute("height", "1000");
  } else {
    svg.setAttribute("width", "100%");
    svg.setAttribute("height", "100%");
  }

  svg.querySelectorAll("style").forEach((style) => {
    style.textContent = style.textContent
      .replace(/fill\s*:\s*(?!none\b)[^;}]+/gi, `fill: ${color}`)
      .replace(/stroke\s*:\s*(?!none\b)[^;}]+/gi, `stroke: ${color}`);
  });

  svg.querySelectorAll("*").forEach((node) => {
    if (!isPaintable(node)) return;

    const inlineStyle = node.getAttribute("style") || "";
    const fill = node.getAttribute("fill");
    const stroke = node.getAttribute("stroke");

    if (!/fill\s*:\s*none/i.test(inlineStyle) && fill !== "none") {
      node.style.fill = color;
    }

    if (stroke && stroke !== "none" && !/stroke\s*:\s*none/i.test(inlineStyle)) {
      node.style.stroke = color;
    }
  });

  return new XMLSerializer().serializeToString(svg);
}

function sanitizeSvg(svg) {
  svg.querySelectorAll("script, iframe, object, embed, foreignObject").forEach((node) => node.remove());

  svg.querySelectorAll("*").forEach((node) => {
    [...node.attributes].forEach((attribute) => {
      const name = attribute.name.toLowerCase();
      const value = attribute.value.trim().toLowerCase();
      if (name.startsWith("on") || value.startsWith("javascript:")) {
        node.removeAttribute(attribute.name);
      }
    });
  });
}

function isPaintable(node) {
  return [
    "path",
    "rect",
    "circle",
    "ellipse",
    "line",
    "polyline",
    "polygon",
    "text",
    "g",
    "use",
  ].includes(node.tagName.toLowerCase());
}

function downloadCurrentSvg() {
  const visibleLayers = state.layers.filter((layer) => layer.visible);
  if (!visibleLayers.length) return;

  const content = visibleLayers.map((layer) => colorizeSvg(layer.source, layer.color, true)).join("\n");
  const output = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000">
${content}
</svg>`;

  const blob = new Blob([output], { type: "image/svg+xml" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "logo-color-combination.svg";
  link.click();
  URL.revokeObjectURL(url);
}

function readUploadedFiles(files) {
  return Promise.all(
    [...files]
      .filter((file) => file.type === "image/svg+xml" || file.name.toLowerCase().endsWith(".svg"))
      .map(
        (file) =>
          new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.addEventListener("load", () => resolve({ name: file.name, source: reader.result }));
            reader.addEventListener("error", reject);
            reader.readAsText(file);
          }),
      ),
  );
}

function randomBetween(min, max) {
  return Math.round(min + Math.random() * (max - min));
}

function hslToHex(h, s, l) {
  const normalizedS = s / 100;
  const normalizedL = l / 100;
  const c = (1 - Math.abs(2 * normalizedL - 1)) * normalizedS;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = normalizedL - c / 2;
  const [r, g, b] =
    h < 60
      ? [c, x, 0]
      : h < 120
        ? [x, c, 0]
        : h < 180
          ? [0, c, x]
          : h < 240
            ? [0, x, c]
            : h < 300
              ? [x, 0, c]
              : [c, 0, x];

  return rgbToHex(Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255));
}

function rgbToHex(r, g, b) {
  return `#${[r, g, b].map((value) => value.toString(16).padStart(2, "0")).join("")}`;
}

function hexToRgb(hex) {
  const value = hex.replace("#", "");
  return {
    r: Number.parseInt(value.slice(0, 2), 16),
    g: Number.parseInt(value.slice(2, 4), 16),
    b: Number.parseInt(value.slice(4, 6), 16),
  };
}

function rgbToHsl(r, g, b) {
  const red = r / 255;
  const green = g / 255;
  const blue = b / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const lightness = (max + min) / 2;

  if (max === min) {
    return { h: 0, s: 0, l: lightness * 100 };
  }

  const delta = max - min;
  const saturation = lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min);
  const hue =
    max === red
      ? (green - blue) / delta + (green < blue ? 6 : 0)
      : max === green
        ? (blue - red) / delta + 2
        : (red - green) / delta + 4;

  return { h: hue * 60, s: saturation * 100, l: lightness * 100 };
}

function contrastRatio(hexA, hexB) {
  const a = relativeLuminance(hexToRgb(hexA));
  const b = relativeLuminance(hexToRgb(hexB));
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

function relativeLuminance({ r, g, b }) {
  const [red, green, blue] = [r, g, b].map((value) => {
    const channel = value / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function normalizeHexColor(value) {
  const raw = value.trim().replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(raw)) {
    return `#${raw
      .split("")
      .map((character) => character + character)
      .join("")}`;
  }

  if (/^[0-9a-f]{6}$/i.test(raw)) {
    return `#${raw}`;
  }

  return "";
}

svgInput.addEventListener("change", async (event) => {
  const files = await readUploadedFiles(event.target.files);
  state.layers.push(...files.map((file, index) => createLayer(file.name, file.source, state.layers.length + index)));
  randomizeColors();
  svgInput.value = "";
});

randomizeBtn.addEventListener("click", randomizeColors);
downloadBtn.addEventListener("click", downloadCurrentSvg);
sampleBtn.addEventListener("click", loadDefaultFiles);
clearBtn.addEventListener("click", () => {
  state.layers = [];
  render();
});

modeButtons.forEach((button) => {
  button.addEventListener("click", () => {
    state.mode = button.dataset.mode;
    modeButtons.forEach((candidate) => candidate.classList.toggle("is-active", candidate === button));
    randomizeColors();
  });
});

loadDefaultFiles().catch(() => {
  render();
});
