/* 遗脉星河 · 离线运行时（由 scripts/build-offline.mjs 生成，勿手改） */

/* ===== meta.js ===== */
/**
 * 类别 / 批次的视觉编码常量。
 * 这里只描述"怎么画"，不参与任何数据筛选 —— 切换视角不改变项目集合。
 */

const CATEGORIES = [
  { key: "literature", name: "民间文学", short: "文学", icon: "literature", shape: "circle", mode: "solid", mark: "文", color: "#6F8FD8", ink: "#23345e" },
  { key: "music", name: "传统音乐", short: "音乐", icon: "music", shape: "ring", mode: "hollow", mark: "♪", color: "#E0A050", ink: "#6d4515" },
  { key: "dance", name: "传统舞蹈", short: "舞蹈", icon: "dance", shape: "triangle", mode: "solid", mark: "舞", color: "#E06A93", ink: "#682039" },
  { key: "drama", name: "传统戏剧", short: "戏剧", icon: "drama", shape: "triangle-down", mode: "hollow", mark: "", color: "#9B7FD4", ink: "#3f3068" },
  { key: "quyi", name: "曲艺", short: "曲艺", icon: "quyi", shape: "square", mode: "solid", mark: "曲", color: "#45B3A4", ink: "#12473f" },
  { key: "sports", name: "传统体育、游艺与杂技", short: "体育游艺", icon: "sports", shape: "diamond", mode: "solid", mark: "武", color: "#C9A94E", ink: "#584817" },
  { key: "finearts", name: "传统美术", short: "美术", icon: "finearts", shape: "pentagon", mode: "solid", mark: "艺", color: "#DD6B4A", ink: "#5e2415" },
  { key: "craft", name: "传统技艺", short: "技艺", icon: "craft", shape: "hexagon", mode: "hollow", mark: "工", color: "#7E9DAD", ink: "#2b414a" },
  { key: "medicine", name: "传统医药", short: "医药", icon: "medicine", shape: "octagon", mode: "solid", mark: "药", color: "#4FAE7D", ink: "#174b31" },
  { key: "folklore", name: "民俗", short: "民俗", icon: "folklore", shape: "shield", mode: "hollow", mark: "俗", color: "#A8B85C", ink: "#434c17" },
];

const CAT_BY_KEY = CATEGORIES.reduce(function (acc, c) { acc[c.key] = c; return acc; }, {});

const BATCHES = [
  { batch: 1, name: "第一批", year: 2006, color: "#d8b466", ink: "#8f6a2c" },
  { batch: 2, name: "第二批", year: 2008, color: "#c9764f", ink: "#9c4536" },
  { batch: 3, name: "第三批", year: 2011, color: "#63a094", ink: "#3a6679" },
  { batch: 4, name: "第四批", year: 2014, color: "#9287bf", ink: "#5d5588" },
  { batch: 5, name: "第五批", year: 2021, color: "#a9bccd", ink: "#4f6a80" },
];

const BATCH_BY_ID = BATCHES.reduce(function (acc, b) { acc[b.batch] = b; return acc; }, {});

/** PFT 归并后的五个植被大类（与 data/env 的 pft_group 对齐）。 */
const PFT_GROUPS = [
  { key: "forest", name: "森林", color: "#6f9b5f" },
  { key: "shrub", name: "灌丛", color: "#b08a4e" },
  { key: "grass", name: "草地", color: "#c9b45f" },
  { key: "crop", name: "农田", color: "#b5743f" },
  { key: "other", name: "其他", color: "#7c8894" },
];
const PFT_BY_KEY = PFT_GROUPS.reduce(function (acc, g) { acc[g.key] = g; return acc; }, {});

/** 高程带（与 data/env/env-meta.json 的 elev_bands 对齐）。 */
const ELEV_BANDS = [
  { key: "plain", name: "平原", range: "<200 m", color: "#2f5d6b" },
  { key: "hill", name: "丘陵", range: "200–500 m", color: "#3c7d79" },
  { key: "low_mtn", name: "低山", range: "500–1000 m", color: "#6f9b6d" },
  { key: "mid_mtn", name: "中山", range: "1000–2000 m", color: "#b7a35f" },
  { key: "high_mtn", name: "高山", range: "2000–4000 m", color: "#b57a4e" },
  { key: "extreme", name: "极高山", range: ">4000 m", color: "#8c4f47" },
];
const ELEV_BY_KEY = ELEV_BANDS.reduce(function (acc, b) { acc[b.key] = b; return acc; }, {});

// 环境数据中的 GeoJSON 既可能是 FeatureCollection，也可能已是数组；统一成扁平对象
function envFeatures(v) {
  if (!v) return [];
  var arr = Array.isArray(v) ? v : (v.features || []);
  return arr.map(function (f) {
    if (f && f.properties) return Object.assign({ geometry: f.geometry }, f.properties);
    return f;
  });
}

function hexA(hex, a) {
  var n = parseInt(String(hex).replace("#", ""), 16);
  return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
}

/* ---------------- 图标与头像 ---------------- */

/** 十类图标的圆形徽章本体（类别色底 + 深色线描图形）。 */
function iconSrc(catKey) {
  return "assets/icons/map/" + (CAT_BY_KEY[catKey] ? catKey : "literature") + ".webp?v=4";
}

/** 类别图像（抠图透明底，不带圆框），图例、详情、卡片共用。 */
function catIconHtml(cat, cls, size) {
  const key = (cat && cat.key) || "literature";
  const s = size ? ' width="' + size + '" height="' + size + '"' : "";
  return '<img class="' + (cls || "cat-img") + '" src="' + iconSrc(key) + '" alt="" loading="lazy" decoding="async" draggable="false"' + s + ">";
}

/** 类别几何标记：与地图、图例使用同一套颜色 + 形状双编码。 */
function catShapeSvg(cat) {
  const shape = (cat && cat.shape) || "circle";
  const mode = (cat && cat.mode) || "solid";
  const color = (cat && cat.color) || "#2E5AAC";
  const solid = mode !== "hollow" && shape !== "ring";
  const fill = solid ? color : "none";
  const stroke = solid ? "rgba(6,12,18,.55)" : color;
  const sw = solid ? ".7" : "1.55";
  const attrs = ' fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + sw + '" stroke-linejoin="round"';
  let body;
  if (shape === "ring") {
    body = '<circle cx="6" cy="6" r="3.55" fill="none" stroke="' + color + '" stroke-width="1.55"/><circle cx="6" cy="6" r="1.05" fill="' + color + '"/>';
  } else if (shape === "triangle") body = '<path d="M6 1.7 10.9 10.2H1.1Z"' + attrs + "/>";
  else if (shape === "triangle-down") body = '<path d="M1.1 1.8h9.8L6 10.3Z"' + attrs + "/>";
  else if (shape === "square") body = '<rect x="2.1" y="2.1" width="7.8" height="7.8" rx=".5"' + attrs + "/>";
  else if (shape === "diamond") body = '<path d="M6 1.1 10.9 6 6 10.9 1.1 6Z"' + attrs + "/>";
  else if (shape === "pentagon") body = '<path d="M6 1.2 10.7 4.6 8.9 10.2H3.1L1.3 4.6Z"' + attrs + "/>";
  else if (shape === "hexagon") body = '<path d="M3.4 1.7h5.2L11.1 6 8.6 10.3H3.4L.9 6Z"' + attrs + "/>";
  else if (shape === "octagon") body = '<path d="M3.7 1.1h4.6l2.6 2.6v4.6l-2.6 2.6H3.7L1.1 8.3V3.7Z"' + attrs + "/>";
  else if (shape === "shield") body = '<path d="M6 1.1 10.5 2.8v3.5c0 2.6-1.9 4.3-4.5 5.2-2.6-.9-4.5-2.6-4.5-5.2V2.8Z"' + attrs + "/>";
  else body = '<circle cx="6" cy="6" r="3.7"' + attrs + "/>";
  return '<svg class="chip-shape cat-shape" viewBox="0 0 12 12" aria-hidden="true" focusable="false">' + body + "</svg>";
}

/** 记录 -> 类别 key（兼容 categoryKey 与中文 category 两种写法） */
function catKeyOf(rec) {
  if (!rec) return "";
  if (CAT_BY_KEY[rec.categoryKey]) return rec.categoryKey;
  const hit = CATEGORIES.find(function (c) { return c.name === rec.category; });
  return hit ? hit.key : "";
}

/** 按 ID 稳定取色，刷新不会跳；DOM 与 Canvas 共用同一套。 */
const AVATAR_TONES = [
  { bg: "#f4ecd9", bd: "#c6a35f", ink: "#7a5a22", darkBg: "#2a2317", darkBd: "#c6a35f", darkInk: "#e7c987" },
  { bg: "#e4efe9", bd: "#6f9c8e", ink: "#356154", darkBg: "#162622", darkBd: "#6f9c8e", darkInk: "#a8d0c2" },
  { bg: "#f5e3dc", bd: "#b46a55", ink: "#843d2d", darkBg: "#2b1815", darkBd: "#b46a55", darkInk: "#e3a78f" },
  { bg: "#e6e8f1", bd: "#7d84a8", ink: "#4b5272", darkBg: "#1a1d2a", darkBd: "#7d84a8", darkInk: "#b9c0dd" },
  { bg: "#eee6da", bd: "#a58963", ink: "#6b5232", darkBg: "#251f17", darkBd: "#a58963", darkInk: "#d2b68c" },
  { bg: "#e3e9e8", bd: "#799290", ink: "#445e5c", darkBg: "#171f1f", darkBd: "#799290", darkInk: "#b2cbc7" },
];

function avatarTone(id) {
  const s = String(id == null ? "" : id);
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return AVATAR_TONES[h % AVATAR_TONES.length];
}

function avatarStyle(id) {
  const t = avatarTone(id);
  return "--av-bg:" + t.bg + ";--av-bd:" + t.bd + ";--av-ink:" + t.ink + ";";
}

function avatarInitial(name) {
  return String(name == null || name === "" ? "？" : name).slice(0, 1);
}

function batchRawText(v) {
  if (!v) return "—";
  const y = (String(v).match(/(?:19|20)\d{2}/) || [])[0];
  const b = String(v).match(/第([一二三四五六七八九十]+)批/);
  if (y && b) return y + " 年 · 第" + b[1] + "批";
  return String(v);
}

const LEVEL_LABEL = {
  district: "区县级",
  city: "地级市",
  province: "省级",
  venue: "场所",
  unknown: "未定位",
};

/* ===== starfield.js ===== */
/**
 * 背景星野：极慢漂移的星云层，只做气氛，不抢地图。
 * - 星星以归一化坐标保存，窗口缩放时按比例重排而不是重新随机
 * - 30fps 节流；标签页隐藏时暂停；移动端减少数量并限制 DPR
 * - 鼠标靠近时轻微推开，离开后缓慢回位
 * - 柔和光晕全部用离屏 radial sprite，不使用 shadowBlur
 */

function initStarfield(canvas) {
  const ctx = canvas.getContext("2d", { alpha: true });
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const coarse = window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 720;
  let dpr = Math.min(coarse ? 1.5 : 2, window.devicePixelRatio || 1);
  let w = 0;
  let h = 0;
  let stars = [];
  let bright = [];
  let clouds = [];
  let cloudBuf = null;
  let cloudCtx = null;
  let lastCloud = 0;
  let raf = 0;
  let last = 0;
  let running = true;
  // 舞台整块滚出视口后，星野没有必要继续每帧重绘（它在文档最上方，用户往往正在下方读/打字）。
  let onScreen = true;
  let interval = 33;   // 星野绘制间隔，弱机上自适应放大到 66
  let slowScore = 0;
  let rafPrev = 0;
  let px = null;
  let py = null;
  const sprites = {};
  const stats = { frames: 0, paintMs: 0, avgPaintMs: 0 };

  function sprite(rgb) {
    const key = rgb.join(",");
    if (sprites[key]) return sprites[key];
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d");
    const grad = g.createRadialGradient(128, 128, 4, 128, 128, 128);
    grad.addColorStop(0, "rgba(" + rgb + ",0.8)");
    grad.addColorStop(0.36, "rgba(" + rgb + ",0.26)");
    grad.addColorStop(0.7, "rgba(" + rgb + ",0.08)");
    grad.addColorStop(1, "rgba(" + rgb + ",0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
    sprites[key] = c;
    return c;
  }

  function makeStar() {
    const warm = Math.random() > 0.62;
    return {
      nx: Math.random(),
      ny: Math.random(),
      x: 0,
      y: 0,
      ox: 0,
      oy: 0,
      r: 0.32 + Math.random() * 0.72,
      a: 0.16 + Math.random() * 0.5,
      p: Math.random() * Math.PI * 2,
      s: 0.35 + Math.random() * 0.9,
      vx: (Math.random() - 0.5) * (coarse ? 0.0007 : 0.0012),
      vy: (Math.random() - 0.5) * (coarse ? 0.0007 : 0.0012),
      c: warm ? "236,214,170" : "186,206,232",
    };
  }

  function makeBright() {
    return {
      nx: 0.12 + Math.random() * 0.76,
      ny: 0.12 + Math.random() * 0.7,
      r: 1.1 + Math.random() * 0.9,
      p: Math.random() * Math.PI * 2,
      s: 0.22 + Math.random() * 0.3,
      vx: (Math.random() - 0.5) * 0.00045,
      vy: (Math.random() - 0.5) * 0.00045,
    };
  }

  function makeClouds() {
    const defs = [
      { nx: 0.66, ny: 0.5, size: 1.45, a: 0.28, rgb: [54, 92, 146], vx: -0.00042, vy: 0.00016, ph: 0 },
      { nx: 0.22, ny: 0.8, size: 1.1, a: 0.18, rgb: [58, 96, 112], vx: 0.0003, vy: -0.00014, ph: 2.1 },
      { nx: 0.84, ny: 0.16, size: 0.95, a: 0.14, rgb: [112, 84, 54], vx: -0.0002, vy: 0.0002, ph: 4.2 },
    ];
    const n = coarse ? 1 : 3;
    clouds = defs.slice(0, n).map(function (d) {
      return {
        nx: d.nx,
        ny: d.ny,
        size: d.size,
        a: d.a,
        rgb: d.rgb,
        vx: d.vx,
        vy: d.vy,
        ph: d.ph,
        sprite: sprite(d.rgb),
      };
    });
  }

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    w = Math.max(1, rect.width);
    h = Math.max(1, rect.height);
    dpr = Math.min(coarse ? 1.5 : 2, window.devicePixelRatio || 1, coarse ? 1 : 1000 / w);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const target = Math.round(Math.min(coarse ? 280 : 1280, Math.max(coarse ? 120 : 360, (w * h) / 1800)));
    while (stars.length < target) stars.push(makeStar());
    if (stars.length > target) stars.length = target;

    const bt = coarse ? 3 : 5;
    while (bright.length < bt) bright.push(makeBright());
    if (bright.length > bt) bright.length = bt;
    if (!clouds.length) makeClouds();
    if (!cloudBuf) {
      cloudBuf = document.createElement("canvas");
      cloudCtx = cloudBuf.getContext("2d");
    }
    const cw = Math.max(240, Math.round(w / 3));
    const ch = Math.max(150, Math.round(h / 3));
    if (cloudBuf.width !== cw || cloudBuf.height !== ch) {
      cloudBuf.width = cw;
      cloudBuf.height = ch;
      lastCloud = 0;
    }
    stats.count = stars.length;
  }

  function drawClouds(t) {
    // 星云只在 1/3 分辨率的小画布上重绘（约 11 fps），主画布每帧只贴一张缩放图。
    // 这样既保留漂移与呼吸，又避免每帧三次全屏 alpha 填充把页面 rAF 拉低。
    if (!cloudBuf) return;
    if (t - lastCloud > 90) {
      const cw = cloudBuf.width;
      const chh = cloudBuf.height;
      const breath = 1 + 0.06 * Math.sin(t * 0.00018);
      cloudCtx.clearRect(0, 0, cw, chh);
      for (let i = 0; i < clouds.length; i++) {
        const c = clouds[i];
        const size = cw * c.size * breath;
        const x = c.nx * cw - size / 2;
        const y = c.ny * chh - size / 2;
        cloudCtx.globalAlpha = c.a * (0.9 + 0.1 * Math.sin(t * 0.00012 + c.ph));
        cloudCtx.drawImage(c.sprite, x, y, size, size);
      }
      cloudCtx.globalAlpha = 1;
      lastCloud = t;
    }
    ctx.drawImage(cloudBuf, 0, 0, w, h);
  }

  function update(dt, t) {
    const sec = dt / 1000;
    for (let i = 0; i < clouds.length; i++) {
      const c = clouds[i];
      c.nx += c.vx * sec;
      c.ny += c.vy * sec;
      if (c.nx < -0.45) c.nx = 1.45;
      if (c.nx > 1.45) c.nx = -0.45;
      if (c.ny < -0.45) c.ny = 1.45;
      if (c.ny > 1.45) c.ny = -0.45;
    }

    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      s.nx += s.vx * sec;
      s.ny += s.vy * sec;
      if (s.nx < -0.02) s.nx += 1.04;
      if (s.nx > 1.02) s.nx -= 1.04;
      if (s.ny < -0.02) s.ny += 1.04;
      if (s.ny > 1.02) s.ny -= 1.04;

      s.x = s.nx * w;
      s.y = s.ny * h;

      let tx = 0;
      let ty = 0;
      if (px !== null) {
        const dx = s.x - px;
        const dy = s.y - py;
        const d2 = dx * dx + dy * dy;
        const reach = coarse ? 90 : 140;
        if (d2 < reach * reach && d2 > 0.01) {
          const d = Math.sqrt(d2);
          const f = (1 - d / reach) * (coarse ? 5 : 9);
          tx = (dx / d) * f;
          ty = (dy / d) * f;
        }
      }
      s.ox += (tx - s.ox) * 0.055;
      s.oy += (ty - s.oy) * 0.055;
    }

    for (let i = 0; i < bright.length; i++) {
      const s = bright[i];
      s.nx += s.vx * sec;
      s.ny += s.vy * sec;
      if (s.nx < -0.03) s.nx += 1.06;
      if (s.nx > 1.03) s.nx -= 1.06;
      if (s.ny < -0.03) s.ny += 1.06;
      if (s.ny > 1.03) s.ny -= 1.06;
    }
  }

  function paint(t) {
    const t0 = performance.now();
    ctx.clearRect(0, 0, w, h);
    drawClouds(t);

    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const tw = reduce ? 0.85 : 0.55 + 0.45 * Math.sin(t * 0.00055 * s.s + s.p);
      ctx.beginPath();
      ctx.fillStyle = "rgba(" + s.c + "," + (s.a * tw).toFixed(3) + ")";
      const sx = s.x + s.ox;
      const sy = s.y + s.oy;
      // 细小的四芒星，参考星图式尖锐星点；放大层级仍由项目类别图标接管。
      ctx.moveTo(sx, sy - s.r * 1.9);
      ctx.quadraticCurveTo(sx - s.r * 0.22, sy - s.r * 0.22, sx - s.r * 1.9, sy);
      ctx.quadraticCurveTo(sx - s.r * 0.22, sy + s.r * 0.22, sx, sy + s.r * 1.9);
      ctx.quadraticCurveTo(sx + s.r * 0.22, sy + s.r * 0.22, sx + s.r * 1.9, sy);
      ctx.quadraticCurveTo(sx + s.r * 0.22, sy - s.r * 0.22, sx, sy - s.r * 1.9);
      ctx.closePath();
      ctx.fill();
    }

    for (let i = 0; i < bright.length; i++) {
      const s = bright[i];
      const x = s.nx * w;
      const y = s.ny * h;
      const tw = reduce ? 0.55 : 0.35 + 0.3 * Math.sin(t * 0.0004 * s.s * 3 + s.p);
      const g = ctx.createRadialGradient(x, y, 0, x, y, s.r * 7);
      g.addColorStop(0, "rgba(240,222,186," + (tw * 0.55).toFixed(3) + ")");
      g.addColorStop(0.4, "rgba(214,180,124," + (tw * 0.16).toFixed(3) + ")");
      g.addColorStop(1, "rgba(214,180,124,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, s.r * 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.fillStyle = "rgba(248,236,210," + (0.5 + tw * 0.4).toFixed(3) + ")";
      ctx.arc(x, y, s.r * 0.62, 0, Math.PI * 2);
      ctx.fill();
    }

    stats.frames++;
    stats.paintMs = performance.now() - t0;
    stats.avgPaintMs = stats.avgPaintMs ? stats.avgPaintMs * 0.92 + stats.paintMs * 0.08 : stats.paintMs;
  }

  function loop(t) {
    if (!running || !onScreen) { raf = 0; return; }
    raf = requestAnimationFrame(loop);
    // 开场（加载遮罩 + 片头视频）期间舞台整块被盖住，画了也看不见，先让出主线程。
    if (!document.body.classList.contains("is-ready")) return;
    // 帧节奏自适应：rAF 连续跟不上（弱机 / 集显 / 一边滚动一边解码）就把星野降到 15fps，
    // 把合成器提交减半，优先保住滚动和输入；只降不升，避免来回抖动。
    if (rafPrev) {
      const step = t - rafPrev;
      if (step > 0) {
        slowScore = step > 40 ? Math.min(slowScore + 1, 60) : Math.max(slowScore - 3, 0);
        if (slowScore >= 30 && interval < 66) { interval = 66; slowScore = 0; }
      }
    }
    rafPrev = t;
    if (!last) last = t;
    if (t - last < interval) return;
    const dt = Math.min(80, t - last);
    last = t;
    if (!reduce) update(dt, t);
    paint(t);
  }

  function start() {
    cancelAnimationFrame(raf);
    last = 0;
    rafPrev = 0;
    if (reduce) {
      paint(0);
      return;
    }
    if (!onScreen || !running) { raf = 0; return; }
    raf = requestAnimationFrame(loop);
  }

  function resize() {
    resizeCanvas();
    paint(performance.now());
  }

  resizeCanvas();
  paint(performance.now());
  start();

  // 滚到下面几屏时暂停星野绘制：否则 30fps 的全屏 canvas 会持续触发
  // 合成器提交（BeginMainFrame/Layerize），把主线程让给输入与滚动。
  if (typeof IntersectionObserver === "function") {
    const screenIO = new IntersectionObserver(function (entries) {
      const hit = entries[entries.length - 1];
      const next = !!(hit && hit.isIntersecting);
      if (next === onScreen) return;
      onScreen = next;
      if (!onScreen) { cancelAnimationFrame(raf); raf = 0; }
      else if (running) start();
    }, { threshold: 0 });
    screenIO.observe(canvas);
  }

  let rt = 0;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(resize, 180);
  });

  window.addEventListener("pointermove", function (e) {
    const rect = canvas.getBoundingClientRect();
    px = e.clientX - rect.left;
    py = e.clientY - rect.top;
  }, { passive: true });

  window.addEventListener("pointerleave", function () {
    px = null;
    py = null;
  }, { passive: true });

  document.addEventListener("visibilitychange", function () {
    running = !document.hidden;
    if (running && !reduce) start();
    else cancelAnimationFrame(raf);
  });

  return {
    resize: resize,
    stats: stats,
    isRunning: function () { return running && onScreen; },
    isOnScreen: function () { return onScreen; },
    snapshot: function () {
      const a = stars[0] || {};
      return { nx: +(a.nx || 0).toFixed(5), ny: +(a.ny || 0).toFixed(5), ox: +(a.ox || 0).toFixed(2), oy: +(a.oy || 0).toFixed(2) };
    },
  };
}


/* ===== data-loader.js ===== */
/**
 * 数据加载：全部走相对路径的本地 JSON，不依赖任何远程接口。
 *
 * 按需加载的原则：首屏只取 projects.json + 省级面；
 * 第二屏要统计时再取 representatives.json；
 * 详情页的正文按 id 取模分片（data/text/），一片约 300 KB。
 */

const cache = new Map();

async function loadJSON(url) {
  if (cache.has(url)) return cache.get(url);
  const all = window.__HERITAGE_DATA || {};
  if (!(url in all)) throw new Error("离线包缺少数据：" + url);
  cache.set(url, all[url]);
  return all[url];
}

async function loadCore() {
  const [projects, province, borders, geoIndex] = await Promise.all([
    loadJSON("data/projects.json"),
    loadJSON("data/geo/province.json"),
    loadJSON("data/geo/borders.json"),
    loadJSON("data/geo/index.json"),
  ]);
  return { projects, province, borders, geoIndex };
}

function loadCityMap(p2) {
  return loadJSON("data/geo/city-" + p2 + ".json");
}

function loadRepresentatives() {
  return loadJSON("data/representatives.json");
}

function loadRelations() {
  return loadJSON("data/project-relations.json");
}

/* ---------- 项目详情分片 ---------- */

const DETAIL_SHARDS = 8;

/**
 * projects.json 只留画点与统计要用的字段；关联编号、原始链接、区划码、flags
 * 在 data/detail/proj-NN.json 里，按 id % 8 取，单片约 156 KB。
 * 合并失败时返回原记录，卷宗里缺的字段会显示「未注明」，不会编造。
 */
function loadProjectDetail(id) {
  const n = Number(id);
  const k = Number.isFinite(n) ? n % DETAIL_SHARDS : 0;
  return loadJSON("data/detail/proj-" + String(k).padStart(2, "0") + ".json")
    .then(function (shard) { return (shard.rec && shard.rec[id]) || {}; })
    .catch(function () { return {}; });
}

/* ---------- 正文分片 ---------- */

const TEXT_SHARDS = { proj: 20, rep: 8 };

function shardOf(prefix, id) {
  const n = Number(id);
  const total = TEXT_SHARDS[prefix];
  const k = Number.isFinite(n) ? n % total : 0;
  return "data/text/" + prefix + "-" + String(k).padStart(2, "0") + ".json";
}

function loadProjectText(id) {
  return loadJSON(shardOf("proj", id)).then(function (shard) {
    return shard.text[id] || "";
  });
}

function loadRepText(id) {
  return loadJSON(shardOf("rep", id)).then(function (shard) {
    return shard.text[id] || "";
  });
}



/* ===== project-detail.js ===== */
/**
 * 详情预览层：单点卡片、同址列表、未定位浮层。
 *
 * 卡片只呈现原始记录里有的字段，缺的写"—"。
 */


const LEVEL_LABEL__project_detail = {
  district: "区县级",
  city: "地级市",
  province: "省级",
  venue: "场所",
  unknown: "未定位",
};

const SOURCE_LABEL = {
  admin_code: "申报编号区划码",
  admin_code_prefecture: "申报编号区划码 · 地级",
  admin_code_conflict: "区划码与申报地冲突 · 已降级到省级",
  successor_name: "历史地名对应现行区划",
  declare_name: "申报地区名称匹配",
  declare_text: "申报地区文本解析",
};

function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
}

function closeIcon() {
  return '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 2.5l7 7M9.5 2.5l-7 7" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"/></svg>';
}

class ProjectDetail {
  constructor(opts) {
    this.cardLayer = opts.cardLayer;
    this.clusterLayer = opts.clusterLayer;
    this.toastEl = opts.toastEl;
    this.onCluster = opts.onCluster || function () {};
    this.onClose = opts.onClose || function () {};
    this.card = null;
    this.cluster = null;
    this.current = null;
    this._bind();
  }

  _bind() {
    const self = this;
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") self.closeAll();
    });
    document.addEventListener("click", function (e) {
      if (!self.current) return;
      const t = e.target;
      if (t.closest && (t.closest(".pcard") || t.closest(".cluster") || t.closest(".map") || t.closest(".ctl") || t.closest(".legend") || t.closest(".tabs") || t.closest(".earth") || t.closest(".explore") || t.closest(".catalog"))) return;
      self.closeAll();
    });
  }

  open(project, group, pt) {
    this.current = project;
    document.body.classList.add("card-open");
    this._renderCard(project, group, pt);
  }

  _renderCard(p, group, pt) {
    if (!this.card) {
      this.card = document.createElement("article");
      this.card.className = "pcard";
      this.cardLayer.appendChild(this.card);
    }
    const cat = CAT_BY_KEY[p.categoryKey] || { name: p.category || "—", key: "literature", color: "#c9a45c" };
    const loc = p.location || {};
    const level = loc.level || "unknown";
    const src = loc.source ? (SOURCE_LABEL[loc.source] || loc.source) : "—";
    const isNew = p.recordType === "新增项目";

    let html = "";
    this.card.style.setProperty("--cat", cat.color);
    html += '<button class="pcard-close" aria-label="关闭" title="关闭详情">' + closeIcon() + '<span>关闭</span>' + "</button>";
    html += '<div class="pcard-top">';
    html += '<span class="pcard-mark" aria-hidden="true">' + catIconHtml(cat, "pcard-img") + "</span>";
    html += "<div><h3 class=\"pcard-name\">" + esc(p.name) + "</h3>";
    html += '<div class="pcard-code">' + esc(p.code || "—") + "</div></div>";
    html += "</div>";
    html += '<div class="pcard-chips">';
    html += '<span class="chip is-cat">' + catIconHtml(cat, "chip-img", 14) + esc(p.category || "—") + "</span>";
    html += '<span class="chip">' + esc(p.batchName || "") + (p.year ? " " + p.year : "") + "</span>";
    html += '<span class="chip ' + (isNew ? "is-new" : "is-ext") + '">' + esc(p.recordType || "—") + "</span>";
    html += "</div>";
    html += '<dl class="pcard-rows">';
    html += this._row("申报地区", p.declareArea, "—");
    html += this._row("保护单位", p.protectionUnit, "—");
    html += this._row("所属省份", p.province, "—");
    html += this._row("公布批次", p.batchName ? p.batchName + "（" + p.year + " 年）" : null, "—");
    html += "</dl>";
    html += '<div class="pcard-geo">';
    html += "坐标精度：<b>" + (LEVEL_LABEL__project_detail[level] || level) + "</b> · 依据 " + esc(src);
    html += "</div>";
    html += '<div class="pcard-env" data-env-id="' + esc(p.id) + '"></div>';
    html += '<p class="card-tip">坐标为保护单位行政区代表点。</p>';
    html += '<div class="pcard-actions">';
    if (group && group.length > 1) {
      html += '<button class="btn-detail" data-act="cluster">同址 ' + group.length + " 项</button>";
    }
    html += '<button class="btn-detail" data-act="archive">完整档案</button>';
    html += "</div>";

    this.card.innerHTML = html;
    this.card.classList.remove("is-out");
    this.card.dataset.id = p.id;

    const self = this;
    this.card.querySelector(".pcard-close").addEventListener("click", function () {
      self.closeAll();
    });
    const clusterBtn = this.card.querySelector('[data-act="cluster"]');
    if (clusterBtn) {
      clusterBtn.addEventListener("click", function () {
        self.openCluster(group, p.id);
      });
    }
    const arch = this.card.querySelector('[data-act="archive"]');
    if (arch) {
      arch.addEventListener("click", function () {
        location.hash = "#/project/" + p.id;
      });
    }
  }

  _row(label, value, empty) {
    const has = value != null && String(value).trim() !== "";
    return "<div class=\"pcard-row\"><dt>" + esc(label) + "</dt><dd" + (has ? "" : ' class="is-empty"') + ">" + esc(has ? value : empty) + "</dd></div>";
  }

  openCluster(group, focusId) {
    if (!this.cluster) {
      this.cluster = document.createElement("div");
      this.cluster.className = "cluster";
      this.clusterLayer.appendChild(this.cluster);
    }
    const self = this;
    let html = "";
    html += '<div class="cluster-head"><div><div class="cluster-count">' + group.length + ' 项同址</div>';
    html += '<div class="cluster-sub">' + esc((group[0] && (group[0].declareArea || group[0].province)) || "—") + "</div></div>";
    html += '<button class="cluster-close" aria-label="关闭">' + closeIcon() + "</button></div>";
    html += '<div class="cluster-list">';
    group.forEach(function (p, i) {
      const cat = CAT_BY_KEY[p.categoryKey];
      const on = p.id === focusId;
      html += '<button class="cluster-item' + (on ? " is-focus" : "") + '" data-id="' + esc(p.id) + '">';
      html += '<span class="ci-idx">' + String(i + 1).padStart(2, "0") + "</span>";
      html += '<span class="ci-main"><span class="ci-name">' + esc(p.name) + "</span>";
      html += '<span class="ci-meta">' + esc(p.category || "—") + " · " + esc(p.batchName || "") + "</span></span>";
      html += "</button>";
    });
    html += "</div>";
    this.cluster.innerHTML = html;
    this.cluster.querySelector(".cluster-close").addEventListener("click", function () {
      self.closeCluster();
    });
    Array.prototype.forEach.call(this.cluster.querySelectorAll(".cluster-item"), function (item) {
      item.addEventListener("click", function () {
        const id = item.dataset.id;
        const p = group.filter(function (g) { return g.id === id; })[0];
        if (!p) return;
        self.closeCluster();
        self.open(p, group);
        self.onCluster(p);
      });
    });
    if (focusId) {
      const focus = this.cluster.querySelector('.cluster-item[data-id="' + focusId + '"]');
      if (focus) focus.scrollIntoView({ block: "nearest" });
    }
  }

  closeCluster() {
    if (this.cluster) {
      this.cluster.remove();
      this.cluster = null;
    }
  }

  close() {
    if (this.card) {
      this.card.classList.add("is-out");
      const el = this.card;
      window.setTimeout(function () { el.remove(); }, 200);
      this.card = null;
    }
    this.closeCluster();
    this.current = null;
    document.body.classList.remove("card-open");
    this.onClose();
  }

  closeAll() {
    this.close();
  }

  toast(msg) {
    if (!this.toastEl) return;
    this.toastEl.textContent = msg;
    this.toastEl.classList.add("is-show");
    window.clearTimeout(this._t);
    this._t = window.setTimeout(function () {
      this.toastEl.classList.remove("is-show");
    }.bind(this), 1900);
  }
}

/* ===== map.js ===== */
/**
 * 星河地图：ECharts geo + 自定义系列绘制星点。
 *
 * 三条硬约束写在这一层：
 * 1. 每条项目记录一个点，不合并、不聚合；同坐标用"向日葵散开"在像素空间错开。
 * 2. 切换视角只换绘制方式（图标 / 颜色），数据数组、坐标、总数一律不动。
 * 3. 视野外的点直接不画（renderItem 返回 null），但数据仍在。
 */


const ec = window.echarts;

const BASE = { center: [104.2, 35.8], zoom: 1.04 };
const GOLD = "rgba(201,164,92,";

function clamp(v, a, b) {
  return v < a ? a : v > b ? b : v;
}

/**
 * 区划索引有两种写法：旧版按省分组（cities 是 { p2: [...] }），新版是扁平数组。
 * 下钻要用 cities[p2]，这里统一成按 p2 分组的对象，两种写法都能用。
 */
function normalizeIndex(idx) {
  if (!idx) return { provinces: [], cities: {} };
  let cities = idx.cities || {};
  if (Array.isArray(cities)) {
    const grouped = {};
    cities.forEach(function (c) {
      if (!c || !c.p2) return;
      (grouped[c.p2] = grouped[c.p2] || []).push(c);
    });
    cities = grouped;
  }
  return { generated: idx.generated, provinces: idx.provinces || [], cities: cities };
}

function escapeHtml(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
}

/** 取几何体中面积最大的环的外包框 —— 避免飞地、远岛把视野拉爆 */
function bboxOfGeometry(geometry) {
  const polys = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
  let best = null;
  let bestArea = -1;
  for (let i = 0; i < polys.length; i++) {
    const ring = polys[i][0];
    if (!ring || ring.length < 3) continue;
    let minX = 180, minY = 90, maxX = -180, maxY = -90;
    for (let j = 0; j < ring.length; j++) {
      const x = ring[j][0], y = ring[j][1];
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const area = (maxX - minX) * (maxY - minY);
    if (area > bestArea) {
      bestArea = area;
      best = [minX, minY, maxX, maxY];
    }
  }
  return best;
}

class HeritageMap {
  constructor(opts) {
    this.el = opts.el;
    this.records = opts.data.projects.records;
    this.rawProvince = opts.data.province;
    this.provinceGeo = pruneIslets(opts.data.province);
    this.borderGeo = opts.data.borders;
    this.geoIndex = normalizeIndex(opts.data.geoIndex);
    this.onPoint = opts.onPoint || function () {};
    this.onRegion = opts.onRegion || function () {};
    this.onHover = opts.onHover || function () {};

    this.theme = "category";
    this.activeFilters = null;
    this.level = "nation";
    this.province = null;
    this.focusProv = null;
    this.focusCity = null;
    this.city = null;
    this.boundary = true;
    this.zoom = BASE.zoom;
    this.hovered = null;

    this.byId = new Map();
    this.pts = [];
    this.groups = new Map();
    this.unlocated = [];
    this.drillMaps = new Set();
    this.currentCities = null;
    this._drillSeq = 0;
    // 分析图层：只叠加，不改变 category / batch 视角
    this.analysis = { pref: false, pft: false, kde: false, kull: false, kdeMode: "all" };
    this.envFilter = null;
    this.envIndex = null;
    this._prefCache = null;
    this._kdeCache = null;

    this._buildPoints();
    this._buildSprites();
  }

  /* ---------------- 数据准备：只做索引，不改记录 ---------------- */

  _buildPoints() {
    const byKey = new Map();
    for (let i = 0; i < this.records.length; i++) {
      const r = this.records[i];
      this.byId.set(r.id, r);
      const loc = r.location;
      if (!loc || loc.lon == null || loc.lat == null) {
        this.unlocated.push(r);
        continue;
      }
      const key = loc.lon.toFixed(4) + "," + loc.lat.toFixed(4);
      let bucket = byKey.get(key);
      if (!bucket) {
        bucket = [];
        byKey.set(key, bucket);
      }
      bucket.push(this.pts.length);
      let seed = 0;
      for (let c = 0; c < key.length; c++) seed = (seed * 31 + key.charCodeAt(c)) % 997;
      this.pts.push({
        id: r.id,
        lon: loc.lon,
        lat: loc.lat,
        cat: r.categoryKey,
        batch: r.batch,
        prov: r.province || null,
        pre: r.prefecture || null,
        key: key,
        gi: 0,
        gn: 1,
        seed: (seed / 997) * Math.PI * 2,
      });
    }
    byKey.forEach(function (bucket) {
      for (let i = 0; i < bucket.length; i++) {
        const p = this.pts[bucket[i]];
        p.gi = i;
        p.gn = bucket.length;
      }
      this.groups.set(this.pts[bucket[0]].key, bucket);
    }, this);

    this.borderLines = [];
    for (let i = 0; i < this.borderGeo.features.length; i++) {
      const lines = this.borderGeo.features[i].geometry.coordinates;
      for (let j = 0; j < lines.length; j++) this.borderLines.push(lines[j]);
    }
    this.dataItems = this.pts.map(function (p) {
      return { value: [p.lon, p.lat], id: p.id };
    });
    this.ptById = new Map();
    for (let i = 0; i < this.pts.length; i++) this.ptById.set(this.pts[i].id, this.pts[i]);
  }

  _buildSprites() {
    this.iconImg = {};
    this.glowImg = {};
    const iconKeys = ["literature", "music", "dance", "drama", "quyi", "sports", "finearts", "craft", "medicine", "folklore"];
    const self = this;
    for (let i = 0; i < iconKeys.length; i++) {
      const k = iconKeys[i];
      const img = new Image();
      img.src = iconSrc(k);
      img.onload = function () {
        if (self.chart) self.chart.getZr().refresh();
      };
      this.iconImg[k] = img;
    }
    const colors = {};
    for (let i = 0; i < 10; i++) colors[Object.keys(CAT_BY_KEY)[i]] = CAT_BY_KEY[Object.keys(CAT_BY_KEY)[i]].color;
    Object.keys(CAT_BY_KEY).forEach(function (k) {
      self.glowImg[k] = self._glowSprite(CAT_BY_KEY[k].color, 0.4);
    });
    for (let b = 1; b <= 5; b++) {
      this.glowImg["b" + b] = this._glowSprite(BATCH_BY_ID[b].color, 0.38);
    }
  }

  _glowSprite(color, alpha) {
    const size = 96;
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const ctx = c.getContext("2d");
      const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    const rgb = this._rgb(color);
      g.addColorStop(0, "rgba(" + rgb + "," + (alpha * 0.58) + ")");
      g.addColorStop(0.1, "rgba(" + rgb + "," + (alpha * 0.36) + ")");
      g.addColorStop(0.34, "rgba(" + rgb + "," + (alpha * 0.12) + ")");
    g.addColorStop(0.72, "rgba(" + rgb + "," + (alpha * 0.02) + ")");
    g.addColorStop(1, "rgba(" + rgb + ",0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    return c;
  }

  _rgb(hex) {
    const h = hex.replace("#", "");
    return parseInt(h.slice(0, 2), 16) + "," + parseInt(h.slice(2, 4), 16) + "," + parseInt(h.slice(4, 6), 16);
  }

  /* ---------------- 挂载 ---------------- */

  mount() {
    // 注意：本地 echarts 内置了一张同名 "china" 底图（含南海诸岛插图框），
    // 直接沿用会盖掉我们自己清洗过的 GeoJSON，所以这里固定用自己的名字注册。
    ec.registerMap("heritage-china", { type: "FeatureCollection", features: this.provinceGeo.features });
    this.chart = ec.init(this.el, null, { renderer: "canvas", useDirtyRect: true });
    this.w = this.chart.getWidth();
    this.h = this.chart.getHeight();
    this.chart.setOption(this._option(), { notMerge: true });
    this._fit();
    this._mountSeaInset();

    const self = this;
    this.chart.on("click", function (params) { self._onClick(params); });
    this.chart.on("mouseover", function (params) {
      if (params.seriesId !== "points") return;
      const p = self.pts[params.dataIndex];
      if (!p) return;
      self.hovered = p;
      self._drawFocus(p);
      self.onHover(self.byId.get(p.id), p);
    });
    this.chart.on("mouseout", function (params) {
      if (params.seriesId !== "points") return;
      self.hovered = null;
      self._drawFocus(null);
      self.onHover(null, null);
    });
    this.chart.on("georoam", function () {
      const g = self.chart.getOption().geo[0];
      if (g && g.zoom) self.zoom = g.zoom;
      self._drawFocus(self.hovered);
    });

    this.ro = new ResizeObserver(function () {
      if (!self.chart) return;
      self.chart.resize();
      self.w = self.chart.getWidth();
      self.h = self.chart.getHeight();
      self._fit();
      if (self.seaChart) self.seaChart.resize();
    });
    this.ro.observe(this.el);
  }

  /**
   * 南海诸岛小图：主图按全国视野铺满时，3.4°–18°N 的岛屿会被裁到画面外。
   * 这里用同一份 datav 海南几何 + 九段线，另开一张小图，按 105.5–125°E / 2–24.5°N
   * 的经纬范围铺满小框 —— 只是换个框再看同一份底图，不另画、不改边界。
   */
  _mountSeaInset() {
    const box = document.getElementById("sea-canvas");
    if (!box || !ec) return;
    const sea = {
      type: "FeatureCollection",
      features: this.rawProvince.features.filter(function (f) { return f.properties.name === "海南省"; }),
    };
    ec.registerMap("heritage-sea", sea);

    const segs = [];
    this.borderGeo.features.forEach(function (f) {
      let minLat = 90;
      f.geometry.coordinates.forEach(function (line) {
        line.forEach(function (pt) { if (pt[1] < minLat) minLat = pt[1]; });
      });
      if (minLat > 5) return; /* 只要南海那组九段线 */
      f.geometry.coordinates.forEach(function (line) {
        if (line.length > 1) segs.push({ coords: line });
      });
    });

    this.seaChart = ec.init(box, null, { renderer: "canvas" });
    this.seaChart.setOption({
      animation: false,
      backgroundColor: "transparent",
      geo: {
        map: "heritage-sea",
        boundingCoords: [[105.5, 24.5], [125, 2]],
        roam: false,
        silent: true,
        itemStyle: {
          areaColor: "rgba(122, 160, 152, 0.32)",
          borderColor: "rgba(160, 200, 188, 0.62)",
          borderWidth: 0.6,
        },
        emphasis: { disabled: true },
      },
      series: [{
        type: "lines",
        coordinateSystem: "geo",
        geoIndex: 0,
        silent: true,
        polyline: false,
        lineStyle: {
          color: "rgba(240, 204, 132, 1)",
          width: 2,
          type: "solid",
          cap: "round",
          shadowColor: "rgba(240, 200, 120, 0.9)",
          shadowBlur: 7,
        },
        data: segs,
      }],
    });
  }

  /** 竖屏把地图缩小居中，避免东侧被裁掉 */
  _fit() {
    const portrait = this.w / this.h < 0.85;
    const shortScreen = this.h < 640;
    this.chart.setOption({
      geo: {
        layoutSize: portrait ? (shortScreen ? "94%" : "100%") : "112%",
        layoutCenter: portrait ? ["50%", shortScreen ? "48%" : "44%"] : ["50%", "52%"],
      },
    });
  }

  _option() {
    return {
      backgroundColor: "transparent",
      animation: false,
      textStyle: { fontFamily: "PingFang SC, Microsoft YaHei, sans-serif" },
      tooltip: {
        trigger: "item",
        confine: true,
        renderMode: "html",
        className: "hc-tip",
        backgroundColor: "transparent",
        borderWidth: 0,
        padding: 0,
        transitionDuration: 0,
        formatter: this._tooltip.bind(this),
      },
      geo: {
        map: "heritage-china",
        roam: true,
        zoom: BASE.zoom,
        center: BASE.center,
        scaleLimit: { min: 0.85, max: 70 },
        layoutCenter: ["50%", "52%"],
        layoutSize: "112%",
        aspectScale: 0.8,
        itemStyle: {
          areaColor: {
            type: "linear",
            x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: "rgba(40,58,84,0.74)" },
              { offset: 0.55, color: "rgba(25,38,58,0.76)" },
              { offset: 1, color: "rgba(14,21,34,0.82)" },
            ],
          },
          borderColor: "rgba(186,206,218,0.28)",
          borderWidth: 0.72,
          shadowColor: "rgba(105,153,180,0.12)",
          shadowBlur: 44,
          shadowOffsetY: 4,
        },
        emphasis: {
          disabled: false,
          itemStyle: {
            areaColor: "rgba(201,164,92,0.10)",
            borderColor: "rgba(227,200,140,0.48)",
            borderWidth: 0.85,
          },
          label: {
            show: true,
            color: "#f3ecdc",
            fontSize: 11,
            letterSpacing: 1,
            backgroundColor: "rgba(8,12,20,0.82)",
            borderColor: "rgba(201,164,92,0.3)",
            borderWidth: 1,
            borderRadius: 2,
            padding: [4, 8],
          },
        },
        select: { disabled: true },
        label: { show: false },
      },
      series: this._series(),
    };
  }

  _series() {
    const self = this;
    const SOLO = new URLSearchParams(location.search).get("solo");
    const all = [
      {
        // 点位统一交给 #points-layer（js/explore.js）绘制：这里只保留一个空壳系列，
        // 避免 ECharts 原生星点与聚合层重影；下钻、边界、高亮系列仍照常工作。
        id: "points",
        type: "custom",
        coordinateSystem: "geo",
        geoIndex: 0,
        silent: true,
        z: 6,
        progressive: 0,
        animation: false,
        data: [],
        renderItem: function () { return null; },
      },
      {
        id: "borders",
        type: "custom",
        coordinateSystem: "geo",
        geoIndex: 0,
        silent: true,
        z: 2,
        progressive: 0,
        data: this.borderLines.map(function (line, i) { return { value: [0, 0], idx: i }; }),
        renderItem: function (params, api) {
          try {
            return self._renderBorder(params, api);
          } catch (e) {
            if (!self._errLogged2) {
              self._errLogged2 = 1;
              console.error("renderBorder failed", e && e.stack ? e.stack : e);
            }
            return null;
          }
        },
      },
      {
        id: "focus",
        type: "custom",
        coordinateSystem: "geo",
        geoIndex: 0,
        silent: true,
        z: 8,
        data: [],
        renderItem: function (params, api) { return self._renderFocus(params, api); },
      },
    ];
    // 环境 / 统计图层：只叠加，不替换 points、borders、focus
    all.push.apply(all, this._envSeries());
    if (!SOLO) return all;
    return all.filter(function (s) { return s.id === SOLO; });
  }

  /* ---------------- 星点绘制 ---------------- */

  _size() {
    return clamp(12.4 + 2.0 * (this.zoom - 1), 12.4, 17);
  }

  _dotRadius() {
    return clamp(2.2 + 0.62 * (this.zoom - 1), 2.2, 5.2);
  }

  /** 图标只在「能看清图形」的尺度出现：全国视野要缩得很近，下钻后即可。 */
  _iconVisible() {
    return this.zoom >= (this.level === "nation" ? 6.2 : 4.2);
  }

  _iconSize() {
    const s = clamp(this._size() * 1.7 + 4, 30, 34);
    return this.w < 720 ? Math.min(s, 28) : s;
  }

  _starShape(x, y, r) {
    const pts = [];
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 4;
      const rr = i % 2 === 0 ? r : r * 0.24;
      pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
    }
    return pts;
  }

  _spread(p, xy) {
    if (!p || p.gn <= 1) return xy;
    const shrink = clamp(1.45 / this.zoom, 0.24, 1);
    const unit = this._iconVisible()
      ? this._iconSize() * 0.52 * Math.max(shrink, 0.55)
      : this._size() * 0.66 * shrink;
    const r = unit * Math.sqrt(p.gi);
    const a = p.gi * 2.399963 + p.seed;
    return [xy[0] + Math.cos(a) * r, xy[1] + Math.sin(a) * r];
  }

  _renderPoint(params, api) {
    const p = this.pts[params.dataIndex];
    if (!p) return null;
    if (!this._envPass(p)) return null;
    const xy = api.coord([p.lon, p.lat]);
    if (!xy) return null;
    // 视野外剔除：数据保留，只是不画
    if (xy[0] < -60 || xy[0] > this.w + 60 || xy[1] < -60 || xy[1] > this.h + 60) return null;
    const pos = this._spread(p, xy);
    const size = this._size();
    const els = [];
    // 下钻后非本省项目退为暗点（仍在图上，不删、不聚合）
    const rec = this.byId.get(p.id) || {};
    const pv = p.prov || rec.province;
    const isOut = this.focusCity
      ? (p.pre || rec.prefecture) && (p.pre || rec.prefecture) !== this.focusCity
      : (this.focusProv && pv && pv !== this.focusProv);
    if (isOut) {
      return {
        type: "circle",
        silent: true,
        shape: { cx: xy[0], cy: xy[1], r: 1.5 },
        style: { fill: "rgba(201,164,92,0.20)" },
      };
    }
    // 植被图层：点本身按 pft_group 重新着色，其余交互不变
    if (this.analysis.pft) return this._renderPftPoint(p, xy, this.hovered && this.hovered.id === p.id);
    const Q = new URLSearchParams(location.search);
    if (Q.get("noglow") === "1" && Q.get("noicon") === "1") {
      return { type: "circle", shape: { cx: pos[0], cy: pos[1], r: 2.4 }, style: { fill: "#c9a45c" } };
    }
    if (new URLSearchParams(location.search).get("plain") === "1") {
      return {
        type: "circle",
        shape: { cx: pos[0], cy: pos[1], r: 2.4 },
        style: { fill: "#c9a45c" },
      };
    }

    const isHover = this.hovered && this.hovered.id === p.id;
    const grow = isHover ? 1.12 : 1;
    if (this.theme === "category") {
      const meta = CAT_BY_KEY[p.cat] || CAT_BY_KEY.literature;
      const glow = Q.get("noglow") === "1" ? null : this.glowImg[meta.key];
      // 全国视野用星点（不是图标）；放大到能看清图形时，直接画透明图标本体。
      const useIcon = this._iconVisible() && Q.get("noicon") !== "1";
      const r = this._dotRadius();
      if (glow) {
        const gs = (useIcon ? this._iconSize() * 2.6 : r * 7.2) * grow;
        els.push({
          type: "image",
          silent: true,
          z2: 1,
          style: {
            image: glow,
            x: pos[0] - gs / 2,
            y: pos[1] - gs / 2,
            width: gs,
            height: gs,
            opacity: useIcon ? 0.42 : 0.3,
          },
        });
      }
      const img = useIcon ? this.iconImg[meta.icon] : null;
      if (img && img.complete && img.naturalWidth) {
        const is = this._iconSize() * grow;
        els.push({
          type: "image",
          z2: 3,
          style: { image: img, x: pos[0] - is / 2, y: pos[1] - is / 2, width: is, height: is },
        });
      } else {
        // 星点：色点 + 光晕，不加外圈，避免看起来像圆形容器。
        els.push({
          type: "polygon",
          z2: 3,
          shape: { points: this._starShape(pos[0], pos[1], r * (isHover ? 1.65 : 1.4)) },
          style: { fill: meta.color, opacity: p.gn > 1 ? 0.72 : 0.84 },
        });
        els.push({
          type: "circle",
          silent: true,
          z2: 4,
          shape: { cx: pos[0], cy: pos[1], r: Math.max(0.65, r * 0.28) },
          style: { fill: "rgba(255,245,222,0.78)" },
        });
      }
    } else {
      const meta = BATCH_BY_ID[p.batch] || BATCH_BY_ID[1];
      const glow = this.glowImg["b" + meta.batch];
      const r = this._dotRadius();
      if (glow) {
        els.push({
          type: "image",
          silent: true,
          z2: 1,
          style: {
            image: glow,
            x: pos[0] - r * 3.4 * grow,
            y: pos[1] - r * 3.4 * grow,
            width: r * 6.8 * grow,
            height: r * 6.8 * grow,
            opacity: isHover ? 0.44 : 0.26,
          },
        });
      }
      els.push({
        type: "polygon",
        z2: 3,
        shape: { points: this._starShape(pos[0], pos[1], r * grow * 1.4) },
        style: { fill: meta.color, opacity: 0.84 },
      });
      els.push({
        type: "circle",
        silent: true,
        z2: 4,
        shape: { cx: pos[0], cy: pos[1], r: Math.max(0.65, r * 0.28) },
        style: { fill: "rgba(255,245,222,0.78)" },
      });
    }
    return { type: "group", children: els };
  }

  _renderBorder(params, api) {
    if (!this.boundary) return null;
    const line = this.borderLines[params.dataIndex];
    if (!line) return null;
    const pts = [];
    for (let i = 0; i < line.length; i++) {
      const xy = api.coord(line[i]);
      if (xy) pts.push(xy);
    }
    if (pts.length < 2) return null;
    return {
      type: "polyline",
      silent: true,
      shape: { points: pts },
      style: { stroke: "rgba(207,171,100,0.88)", lineWidth: 1.45, fill: null, shadowColor: "rgba(207,171,100,0.46)", shadowBlur: 5.5 },
    };
  }

  _renderFocus(params, api) {
    const p = this.focusPt;
    if (!p) return null;
    const xy = api.coord([p.lon, p.lat]);
    const pos = this._spread(p, xy);
    const size = this._size();
    const els = [];
    if (this.theme === "category") {
      const meta = CAT_BY_KEY[p.cat] || CAT_BY_KEY.literature;
      const glow = this.glowImg[meta.key];
      const gs = clamp(size * 1.1 + 2, 16, 22) * 3.2;
      if (glow) {
        els.push({
          type: "image",
          silent: true,
          z2: 8,
          style: { image: glow, x: pos[0] - gs / 2, y: pos[1] - gs / 2, width: gs, height: gs, opacity: 0.62 },
        });
      }
      const img = this.iconImg[meta.icon];
      if (this._iconVisible() && img && img.complete && img.naturalWidth) {
        const is = this._iconSize() * 1.08;
        els.push({
          type: "image",
          silent: true,
          z2: 9,
          style: { image: img, x: pos[0] - is / 2, y: pos[1] - is / 2, width: is, height: is },
        });
      }
    } else {
      const meta = BATCH_BY_ID[p.batch] || BATCH_BY_ID[1];
      const glow = this.glowImg["b" + meta.batch];
      const gs = this._dotRadius() * 7;
      if (glow) {
        els.push({
          type: "image",
          silent: true,
          z2: 8,
          style: { image: glow, x: pos[0] - gs / 2, y: pos[1] - gs / 2, width: gs, height: gs, opacity: 0.6 },
        });
      }
    }
    return { type: "group", children: els };
  }

  _drawFocus(p) {
    this.focusPt = p;
    this.chart.setOption({ series: [{ id: "focus", data: p ? [{ value: [p.lon, p.lat] }] : [] }] });
  }

  /* ---------------- 提示 ---------------- */

  _tooltip(params) {
    const sx = params.seriesId;
    const sd = params.data || {};
    if (sx === "env-pref") {
      const e = sd.env || {};
      let h = '<div class="tip env-tip"><span class="tip-name">' + escapeHtml(e.name || "—") + "</span>";
      h += '<div class="tip-meta"><span class="tip-dot" style="color:#b7a35f"></span>地市平均海拔 · 环境底衬</div>';
      h += '<div class="env-tip-grid"><span>平均海拔</span><b>' + (e.mean_elev == null ? "—" : Math.round(e.mean_elev) + " m") + "</b>";
      h += "<span>主导植被</span><b>" + escapeHtml(e.pft || "—") + "</b>";
      h += "<span>项目记录</span><b>" + (e.n == null ? "—" : e.n) + "</b></div>";
      h += '<div class="env-tip-note">' + escapeHtml(e.province || "") + " · 地市聚合</div></div>";
      return h;
    }
    if (sx === "env-kde") {
      const e = sd.env || {};
      const name = e.cat_name || (CAT_BY_KEY[e.category] ? CAT_BY_KEY[e.category].name : "全部类别");
      let h = '<div class="tip env-tip"><span class="tip-name">' + escapeHtml(name) + " · KDE " + (e.level || "—") + " 级</span>";
      h += '<div class="tip-meta"><span class="tip-dot" style="color:#d6a45c"></span>核密度等值面</div>';
      h += '<div class="env-tip-grid"><span>密度</span><b>' + (e.density == null ? "—" : Number(e.density).toFixed(6)) + "</b>";
      h += "<span>等级区间</span><b>" + (e.density == null ? "—" : Number(e.density).toFixed(6)) + " – " + (e.density_hi == null ? "—" : Number(e.density_hi).toFixed(6)) + "</b>";
      h += "<span>面积</span><b>" + (e.area_km2 == null ? "—" : Math.round(e.area_km2).toLocaleString("en-US") + " km²") + "</b></div>";
      h += '<div class="env-tip-note">高斯核 · 带宽 120 km · 10 km 网格</div></div>';
      return h;
    }
    if (sx === "env-kull") {
      const e = sd.env || {};
      let h = '<div class="tip env-tip"><span class="tip-name">' + escapeHtml(e.cluster_id || "聚类") + " · 空间扫描聚类</span>";
      h += '<div class="tip-meta"><span class="tip-dot" style="color:#c25a44"></span>Kulldorff · 相对风险 ' + (e.rr == null ? "—" : Number(e.rr).toFixed(2)) + "</div>";
      h += '<div class="env-tip-grid"><span>观测 / 期望</span><b>' + (e.observed == null ? "—" : e.observed) + " / " + (e.expected == null ? "—" : Number(e.expected).toFixed(1)) + "</b>";
      h += "<span>半径</span><b>" + (e.radius_km == null ? "—" : e.radius_km + " km") + "</b>";
      h += "<span>项目数</span><b>" + (e.n_projects == null ? "—" : e.n_projects) + "</b>";
      h += "<span>p 值</span><b>" + (e.p_value == null ? "—" : Number(e.p_value).toFixed(3)) + "</b></div>";
      h += '<div class="env-tip-note">泊松模型 · 面积背景 · 199 次蒙特卡洛</div></div>';
      return h;
    }
    const item = params.data;
    if (!item || !item.id) return "";
    const r = this.byId.get(item.id);
    if (!r) return "";
    const p = this.ptById.get(r.id);
    const cat = CAT_BY_KEY[r.categoryKey];
    const batch = BATCH_BY_ID[r.batch];
    const dot = cat ? cat.color : "#c9a45c";
    let html = '<div class="tip"><span class="tip-name">' + escapeHtml(r.name) + "</span>";
    html += '<div class="tip-meta"><span class="tip-dot" style="color:' + dot + '"></span>';
    html += escapeHtml(r.category || "—");
    if (batch) html += '<span class="tip-sep">/</span>' + escapeHtml(batch.name) + " " + batch.year;
    html += "</div>";
    html += '<div class="tip-area">' + escapeHtml(r.declareArea || r.province || "—") + "</div>";
    if (this.analysis.pft) {
      const e = this.envIndex && this.envIndex.get(r.id);
      if (e) {
        const eb = ELEV_BY_KEY[e.elev_band];
        html += '<div class="tip-env">海拔 ' + (e.elev == null ? "—" : e.elev + " m") + (eb ? " · " + eb.name : "") + "</div>";
        let comp = "";
        const county = window.__ENV_DATA && window.__ENV_DATA.county && r.location && window.__ENV_DATA.county[r.location.code];
        if (county && county.pft_means) {
          const pm = county.pft_means;
          const labels = { forest: "林", shrub: "灌", grass: "草", crop: "农", other: "他" };
          comp = ["forest", "shrub", "grass", "crop", "other"].map(function (k) {
            return labels[k] + Math.round((pm[k] || 0) * 100) + "%";
          }).join(" · ");
        }
        html += '<div class="tip-env">植被 ' + escapeHtml(e.pft_dominant || "—") + (comp ? ' <span class="tip-env-sub">县域 ' + comp + "</span>" : "") + "</div>";
      }
    }
    html += '<div class="tip-hint">点击查看';
    if (p && p.gn > 1) html += '<span class="tip-count">同址 ' + p.gn + " 项</span>";
    html += "</div></div>";
    return html;
  }

  /* ---------------- 交互 ---------------- */

  _onClick(params) {
    if (params.componentType === "geo") {
      // 统一点位层压在地图上面：点在点位上的那一下不应该同时触发省/市下钻。
      if (window.__explore && params.event && params.event.event &&
          window.__explore.hitAt(params.event.event.clientX, params.event.event.clientY)) return;
      this._onRegionClick(params.name);
      return;
    }
    if (params.seriesId !== "points") return;
    const p = this.pts[params.dataIndex];
    if (!p) return;
    const r = this.byId.get(p.id);
    const bucket = this.groups.get(p.key) || [params.dataIndex];
    const group = bucket.map(function (idx) { return this.byId.get(this.pts[idx].id); }, this);
    const ev = params.event && params.event.event ? params.event.event : {};
    const rect = this.el.getBoundingClientRect();
    const px = ev.clientX != null ? ev.clientX - rect.left : 0;
    const py = ev.clientY != null ? ev.clientY - rect.top : 0;
    this.onPoint({ project: r, point: p, group: group, x: px, y: py });
  }

  _onRegionClick(name) {
    if (!name) return;
    const provs = this.geoIndex.provinces || [];
    if (this.level === "nation") {
      const prov = provs.filter(function (p) { return p.name === name; })[0];
      if (prov) this.drillProvince(prov);
      return;
    }
    // 下钻后省界仍在图上：点旁边任何一个省都应直接切过去，而不是逼用户先回全国。
    const other = provs.filter(function (p) { return p.name === name; })[0];
    if (other) {
      if (!this.province || other.code !== this.province.code) this.drillProvince(other);
      return;
    }
    if (this.currentCities) {
      const city = this.currentCities.filter(function (c) { return c.name === name; })[0];
      if (city && (!this.city || city.code !== this.city.code)) this.drillCity(city);
    }
  }

  drillProvince(prov) {
    const self = this;
    const seq = ++this._drillSeq;
    return Promise.resolve(__DATA_LOADER).then(function (m) {
      return m.loadCityMap(prov.p2);
    }).then(function (cityGeo) {
      if (seq !== self._drillSeq) return;
      const mapName = "drill-" + prov.p2;
      if (!self.drillMaps.has(mapName)) {
        // 本省用市级面替代省级面，避免两套边界套叠出现细缝
        const features = self.provinceGeo.features
          .filter(function (f) { return f.properties.code !== prov.code; })
          .map(function (f) {
            return { type: "Feature", properties: { name: f.properties.name, code: f.properties.code, kind: "province" }, geometry: f.geometry };
          });
        const cityFeatures = cityGeo.features.map(function (f) {
          return { type: "Feature", properties: { name: f.properties.name, code: f.properties.code, kind: "city" }, geometry: f.geometry };
        });
        ec.registerMap(mapName, { type: "FeatureCollection", features: features.concat(cityFeatures) });
        self.drillMaps.add(mapName);
      }
      self.drillCityNames = cityGeo.features.map(function (f) { return f.properties.name; });
      self.level = "province";
      self.province = prov;
      self.focusProv = prov.name;
      self.focusCity = null;
      self.city = null;
      self.currentCities = (self.geoIndex.cities[prov.p2] || []).map(function (c) { return c; });
      const feature = self.provinceGeo.features.filter(function (f) { return f.properties.code === prov.code; })[0];
      const bbox = feature ? bboxOfGeometry(feature.geometry) : prov.bbox;
      self._applyView(mapName, bbox, 0.84, 1.6, self.drillCityNames);
      self.onRegion("province", { province: prov, city: null });
    });
  }

  drillCity(city) {
    const self = this;
    const p2 = this.province ? this.province.p2 : null;
    if (!p2) return;
    const seq = ++this._drillSeq;
    return Promise.resolve(__DATA_LOADER).then(function (m) {
      return m.loadCityMap(p2);
    }).then(function (cityGeo) {
      if (seq !== self._drillSeq) return;
      const feature = cityGeo.features.filter(function (f) { return f.properties.code === city.code; })[0];
      if (!feature) return;
      const bbox = bboxOfGeometry(feature.geometry) || city.bbox;
      self.level = "city";
      self.city = city;
      const hit = self.pts.filter(function (p) { return p.pre === city.name; }).length;
      self.focusCity = hit > 0 ? city.name : null;
      self._applyView("drill-" + p2, bbox, 0.6, 1.15, city.name);
      self.onRegion("city", { province: self.province, city: city });
    });
  }

  returnToProvince() {
    if (!this.province || !this.currentCities) return;
    this._drillSeq++;
    const feature = this.provinceGeo.features.filter((f) => f.properties.code === this.province.code)[0];
    const bbox = feature ? bboxOfGeometry(feature.geometry) : this.province.bbox;
    this.level = "province";
    this.city = null;
    this.focusCity = null;
    this._applyView("drill-" + this.province.p2, bbox, 0.84, 1.6, this.drillCityNames);
    this.onRegion("province", { province: this.province, city: null });
  }

  _applyView(mapName, bbox, ratio, minZoom, spotName) {
    const chart = this.chart;
    const g = chart.getOption().geo[0];
    const p1 = chart.convertToPixel({ geoIndex: 0 }, [bbox[0], bbox[1]]);
    const p2 = chart.convertToPixel({ geoIndex: 0 }, [bbox[2], bbox[3]]);
    const w = Math.max(1, Math.abs(p2[0] - p1[0]));
    const h = Math.max(1, Math.abs(p2[1] - p1[1]));
    const W = chart.getWidth() * ratio;
    const H = chart.getHeight() * ratio;
    const scale = Math.min(W / w, H / h);
    const zoom = clamp((g.zoom || 1) * scale, minZoom, 60);
    this.zoom = zoom;
    chart.setOption({
      geo: {
        map: mapName,
        center: [(bbox[0] + bbox[2]) / 2, (bbox[1] + bbox[3]) / 2],
        zoom: zoom,
        regions: spotName
          ? (Array.isArray(spotName) ? spotName : [spotName]).map(function (n) {
              return {
                name: n,
                itemStyle: {
                  areaColor: "rgba(201,164,92,0.05)",
                  borderColor: "rgba(227,200,140,0.5)",
                  borderWidth: 1,
                },
              };
            })
          : [],
      },
    });
  }

  reset() {
    this._drillSeq++;
    this.level = "nation";
    this.province = null;
    this.focusProv = null;
    this.focusCity = null;
    this.city = null;
    this.currentCities = null;
    this.drillCityNames = null;
    this.zoom = BASE.zoom;
    this.chart.setOption({ geo: { map: "heritage-china", center: BASE.center, zoom: BASE.zoom, regions: [] } });
    this.onRegion("nation", { province: null, city: null });
  }

  /** 返回上一级：市 → 省 → 全国。Esc、返回按钮、面包屑共用。 */
  back() {
    if (this.level === "city") { this.returnToProvince(); return true; }
    if (this.level === "province") { this.reset(); return true; }
    return false;
  }

  zoomBy(factor) {
    const g = this.chart.getOption().geo[0];
    const zoom = clamp((g.zoom || 1) * factor, 0.85, 70);
    this.zoom = zoom;
    this.chart.setOption({ geo: { zoom: zoom, center: g.center } });
  }

  setTheme(theme) {
    if (theme === this.theme) return;
    this.theme = theme;
    const self = this;
    const token = this._themeRenderToken = (this._themeRenderToken || 0) + 1;
    const apply = function () {
      if (token !== self._themeRenderToken || !self.chart) return;
      self.chart.setOption({ series: self._series() }, { replaceMerge: ["series"], lazyUpdate: false });
      self._drawFocus(self.hovered);
      if (self.chart.getZr()) self.chart.getZr().refreshImmediately();
      if (self.el) self.el.classList.remove("is-switching");
    };
    if (this.el) {
      this.el.classList.add("is-switching");
      window.setTimeout(apply, 140);
    } else {
      apply();
    }
  }

  setFilters(values) {
    this.activeFilters = values && values.size ? new Set(values) : null;
    this.chart.setOption({ series: [{ id: "points", data: this.dataItems }] });
  }


  /* ---------------- 环境与统计图层 ---------------- */

  _envPass(p) {
    const f = this.envFilter;
    if (!f) return true;
    const e = this.envIndex && this.envIndex.get(p.id);
    if (!e) return false;
    if (f.elev && f.elev.length && f.elev.indexOf(e.elev_band) < 0) return false;
    if (f.pft && f.pft.length && f.pft.indexOf(e.pft_group) < 0) return false;
    if (f.cluster && !e.cluster) return false;
    if (f.kde4 && !(e.kde >= 4)) return false;
    if (f.kde && f.kde.length && f.kde.indexOf(e.kde) < 0) return false;
    return true;
  }

  _renderPftPoint(p, xy, isHover) {
    const e = this.envIndex && this.envIndex.get(p.id);
    const g = e && PFT_BY_KEY[e.pft_group];
    if (!g) {
      return {
        type: "circle",
        silent: true,
        shape: { cx: xy[0], cy: xy[1], r: 1.6 },
        style: { fill: "rgba(201,164,92,0.16)" },
      };
    }
    const r = this._dotRadius() * (isHover ? 2.2 : 1.8);
    return {
      type: "group",
      children: [
        {
          type: "circle",
          silent: true,
          shape: { cx: xy[0], cy: xy[1], r: r * 2.1 },
          style: { fill: g.color, opacity: 0.16 },
        },
        {
          type: "polygon",
          shape: { points: this._starShape(xy[0], xy[1], r * 1.6) },
          style: { fill: g.color, opacity: 0.98 },
        },
        {
          type: "circle",
          silent: true,
          shape: { cx: xy[0], cy: xy[1], r: Math.max(0.55, r * 0.18) },
          style: { fill: "rgba(255,246,225,0.62)" },
        },
      ],
    };
  }

  _elevColor(v) {
    if (v == null) return "rgba(120,130,140,0.18)";
    if (v < 200) return "#2f5d6b";
    if (v < 500) return "#3c7d79";
    if (v < 1000) return "#6f9b6d";
    if (v < 2000) return "#b7a35f";
    if (v < 4000) return "#b57a4e";
    return "#8c4f47";
  }

  _prefData() {
    if (this._prefCache) return this._prefCache;
    const envAll = window.__ENV_DATA && window.__ENV_DATA.prefecture;
    const all = window.__HERITAGE_DATA || {};
    if (!envAll) return (this._prefCache = []);
    const out = [];
    const provs = (this.geoIndex && this.geoIndex.provinces) || [];
    for (let i = 0; i < provs.length; i++) {
      const prov = provs[i];
      const geo = all["data/geo/city-" + prov.p2 + ".json"];
      if (!geo || !geo.features) continue;
      for (let j = 0; j < geo.features.length; j++) {
        const f = geo.features[j];
        const name = f.properties && f.properties.name;
        if (!name) continue;
        const e = envAll[prov.name + "|" + name] || envAll[prov.name + "|" + name.replace(/市$/, "")];
        if (!e) continue;
        out.push({
          geom: f.geometry,
          env: { name: name, province: prov.name, mean_elev: e.mean_elev, pft: PFT_BY_KEY[e.pft_dominant] ? PFT_BY_KEY[e.pft_dominant].name : "—", n: e.n },
          color: this._elevColor(e.mean_elev),
        });
      }
    }
    this._prefCache = out;
    return out;
  }

  _kdeData() {
    const ed = window.__ENV_DATA;
    if (!ed) return [];
    const mode = this.analysis.kdeMode || "all";
    if (this._kdeCache && this._kdeCache.mode === mode) return this._kdeCache.list;
    let feats = mode === "cat" ? envFeatures(ed.kdeByCategory).filter(function (f) { return f.level >= 4; }) : envFeatures(ed.kde);
    const list = feats.map(function (f) {
      return { geom: f.geometry, env: f };
    });
    this._kdeCache = { mode: mode, list: list };
    return list;
  }

  _envSeries() {
    const self = this;
    const out = [];
    const pref = this.analysis.pref ? this._prefData() : [];
    out.push({
      id: "env-pref",
      type: "custom",
      coordinateSystem: "geo",
      geoIndex: 0,
      silent: false,
      z: 0,
      progressive: 0,
      animation: false,
      data: pref.map(function (d, i) { return { value: [0, 0], idx: i, env: d.env, color: d.color }; }),
      renderItem: function (params, api) { return self._renderEnvPolygon(params, api, pref[params.dataIndex]); },
    });

    const kde = this.analysis.kde ? this._kdeData() : [];
    out.push({
      id: "env-kde",
      type: "custom",
      coordinateSystem: "geo",
      geoIndex: 0,
      silent: false,
      z: 1,
      progressive: 0,
      animation: false,
      data: kde.map(function (d, i) { return { value: [0, 0], idx: i, env: d.env }; }),
      renderItem: function (params, api) { return self._renderEnvPolygon(params, api, kde[params.dataIndex]); },
    });

    const kull = this.analysis.kull && window.__ENV_DATA ? envFeatures(window.__ENV_DATA.kull) : [];
    this._kullRender = kull;
    out.push({
      id: "env-kull",
      type: "custom",
      coordinateSystem: "geo",
      geoIndex: 0,
      silent: false,
      z: 7,
      progressive: 0,
      animation: false,
      data: kull.map(function (d) { return { value: [d.center_lng, d.center_lat], env: d }; }),
      renderItem: function (params, api) { return self._renderKull(params, api); },
    });
    return out;
  }

  _renderEnvPolygon(params, api, d) {
    if (!d || !d.geom) return null;
    const g = d.env || {};
    const mode = params.seriesId;
    let fill;
    let stroke = "transparent";
    let width = 0;
    let op = 1;
    if (mode === "env-pref") {
      fill = hexA(d.color || "#7c8894", 0.26);
      op = 1;
      stroke = "rgba(220,230,236,0.10)";
      width = 0.5;
    } else {
      const level = Math.max(1, Math.min(5, Number(g.level) || 1));
      if (this.analysis.kdeMode === "cat") {
        const cat = CAT_BY_KEY[g.category] || CAT_BY_KEY.literature;
        fill = hexA(cat.color, 0.14 + level * 0.04);
        stroke = hexA(cat.color, 0.5);
        op = 1;
      } else {
        const ramp = ["#2f6f86", "#3f8f8f", "#8faa62", "#d9a24e", "#d9684a"];
        const alpha = [0.13, 0.17, 0.21, 0.26, 0.32];
        fill = hexA(ramp[level - 1], alpha[level - 1]);
        stroke = "rgba(240,220,170,0.42)";
        op = 1;
      }
      width = 0.55;
    }
    const polys = d.geom.type === "Polygon" ? [d.geom.coordinates] : (d.geom.coordinates || []);
    const children = [];
    for (let p = 0; p < polys.length; p++) {
      const ring = polys[p] && polys[p][0];
      if (!ring || ring.length < 3) continue;
      const pts = [];
      for (let i = 0; i < ring.length; i++) {
        const xy = api.coord(ring[i]);
        if (xy) pts.push(xy);
      }
      if (pts.length < 3) continue;
      children.push({
        type: "polygon",
        shape: { points: pts },
        style: { fill: fill, opacity: op, stroke: stroke, lineWidth: width },
      });
    }
    if (!children.length) return null;
    return children.length === 1 ? children[0] : { type: "group", children: children };
  }

  _renderKull(params, api) {
    const d = (this._kullRender || [])[params.dataIndex];
    if (!d) return null;
    const xy = api.coord([d.center_lng, d.center_lat]);
    if (!xy) return null;
    const cos = Math.cos((d.center_lat * Math.PI) / 180);
    const edge = api.coord([d.center_lng + d.radius_km / (111.32 * Math.max(0.2, cos)), d.center_lat]);
    if (!edge) return null;
    const r = Math.max(4, Math.abs(edge[0] - xy[0]));
    let color = "#d8b466";
    let fill = "rgba(216,180,102,0.10)";
    if (d.rr >= 9) { color = "#c25a44"; fill = "rgba(194,90,68,0.12)"; }
    else if (d.rr >= 7) { color = "#d98b5f"; fill = "rgba(217,139,95,0.11)"; }
    return {
      type: "group",
      children: [
        {
          type: "circle",
          shape: { cx: xy[0], cy: xy[1], r: r },
          style: {
            fill: fill,
            opacity: 1,
            stroke: color,
            lineWidth: 1.5,
            lineDash: [4, 3],
          },
        },
        {
          type: "circle",
          shape: { cx: xy[0], cy: xy[1], r: 2.2 },
          style: { fill: color, opacity: 0.85 },
        },
      ],
    };
  }

  setAnalysis(state) {
    this.analysis = Object.assign({}, this.analysis, state || {});
    this._kdeCache = null;
    if (!this.chart) return;
    this.chart.setOption({ series: this._envSeries() });
    this.chart.setOption({ series: [{ id: "points", data: this.dataItems }] });
  }

  setEnvIndex(index) {
    this.envIndex = index || null;
    this._prefCache = null;
    if (!this.chart) return;
    this.chart.setOption({ series: this._envSeries() });
    this.chart.setOption({ series: [{ id: "points", data: this.dataItems }] });
  }

  setEnvFilter(f) {
    const active = f && ((f.elev && f.elev.length) || (f.pft && f.pft.length) || (f.kde && f.kde.length) || f.cluster || f.kde4);
    this.envFilter = active ? f : null;
    if (this.chart) this.chart.setOption({ series: [{ id: "points", data: this.dataItems }] });
  }

  /** 从表格 / 卡片点某个项目：一次 setOption 直接落到目标视角。
      以前走 reset() + 延时 locate()，等于先把全国底图重画一遍再动画过去，
      在滚动与详情卡片同时发生时非常卡；这里只渲染最终画面。 */
  focusAt(lng, lat, zoom) {
    if (!this.chart) return;
    this._drillSeq++;
    this.level = "nation";
    this.province = null;
    this.focusProv = null;
    this.focusCity = null;
    this.city = null;
    this.currentCities = null;
    this.drillCityNames = null;
    const z = zoom || 5;
    this.zoom = z;
    this.chart.setOption({ geo: { map: "heritage-china", center: [lng, lat], zoom: z, regions: [] } });
    this.onRegion("nation", { province: null, city: null });
  }

  locate(lng, lat, zoom) {
    if (!this.chart) return;
    const z = zoom || 5;
    this.zoom = z;
    this.chart.setOption({ geo: { center: [lng, lat], zoom: z } });
  }

  setBoundary(on) {
    this.boundary = !!on;
    this.chart.setOption({
      geo: {
        itemStyle: {
          borderColor: this.boundary ? "rgba(174,194,206,0.15)" : "transparent",
          borderWidth: this.boundary ? 0.58 : 0,
        },
      },
      series: [{ id: "borders", data: this.boundary ? this.borderLines.map(function (line, i) { return { value: [0, 0], idx: i }; }) : [] }],
    });
  }

  counts() {
    return { total: this.records.length, plotted: this.pts.length, unlocated: this.unlocated.length, theme: this.theme };
  }

  destroy() {
    if (this.ro) this.ro.disconnect();
    if (this.chart) this.chart.dispose();
  }
}


/**
 * 底图清理：只剔除 datav 数据里自带的「南海诸岛」插图框（一个方框 + 框内缩略图），
 * 其余岛屿一个不删 —— 国界、海域、岛屿都由 datav 原样提供，本站不自行绘制或改边界。
 * 全国视野下这些小岛只有一两个像素，看起来像噪点，但那是底图本身，不做取舍。
 */
function pruneIslets(geo) {
  const INSET = { x0: 125.5, x1: 133, y0: 16, y1: 27 };
  function bbox(ring) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < ring.length; i++) {
      const p = ring[i];
      if (p[0] < x0) x0 = p[0];
      if (p[0] > x1) x1 = p[0];
      if (p[1] < y0) y0 = p[1];
      if (p[1] > y1) y1 = p[1];
    }
    return { x0: x0, y0: y0, x1: x1, y1: y1, span: Math.max(x1 - x0, y1 - y0) };
  }
  function isInset(b) {
    return b.x0 >= INSET.x0 && b.x1 <= INSET.x1 && b.y0 >= INSET.y0 && b.y1 <= INSET.y1;
  }
  const features = [];
  for (let i = 0; i < geo.features.length; i++) {
    const feat = geo.features[i];
    const g = feat.geometry;
    if (!g) continue;
    let polys = g.type === "MultiPolygon" ? g.coordinates.slice() : g.type === "Polygon" ? [g.coordinates] : null;
    if (!polys) { features.push(feat); continue; }
    const boxes = polys.map(function (p) { return bbox(p[0]); });
    let biggest = 0;
    for (let j = 1; j < boxes.length; j++) if (boxes[j].span > boxes[biggest].span) biggest = j;
    const keep = [];
    for (let j = 0; j < polys.length; j++) {
      if (isInset(boxes[j])) continue;
      keep.push(polys[j]);
    }
    if (!keep.length) { keep.push(polys[biggest]); }
    features.push({ type: "Feature", properties: feat.properties, geometry: { type: "MultiPolygon", coordinates: keep } });
  }
  return { type: "FeatureCollection", features: features };
}


/* ===== theme-switch.js ===== */
/**
 * 视角切换：类别 / 批次。
 *
 * 这一层不碰数据。传进来的 counts 是一次性算好的分类计数，
 * 切换时只重排图例、移动高亮、通知地图改绘制方式。
 */


class ThemeSwitch {
  constructor(opts) {
    this.tabsEl = opts.tabsEl;
    this.tabs = Array.prototype.slice.call(opts.tabsEl.querySelectorAll(".tab"));
    this.glow = opts.tabsEl.querySelector(".tab-glow");
    this.legendEl = opts.legendEl;
    this.toggleEl = opts.toggleEl;
    this.titleEl = opts.titleEl;
    this.bodyEl = opts.bodyEl;
    this.footEl = opts.footEl;
    this.crumbEl = opts.crumbEl;
    this.onChange = opts.onChange || function () {};
    this.onCrumb = opts.onCrumb || function () {};
    this.onFilter = opts.onFilter || function () {};
    this.activeFilters = new Set();
    this.view = "category";
    this._bind();
  }

  _bind() {
    const self = this;
    this.tabs.forEach(function (tab) {
      tab.addEventListener("click", function () {
        self.setView(tab.dataset.view);
      });
    });
    this.toggleEl.addEventListener("click", function () {
      self.toggleLegend();
    });
    this.bodyEl.addEventListener("click", function (ev) {
      const row = ev.target.closest(".lg-row[data-filter]");
      if (!row) return;
      self._toggleFilter(row);
    });
    this.bodyEl.addEventListener("keydown", function (ev) {
      if (ev.key !== "Enter" && ev.key !== " ") return;
      const row = ev.target.closest(".lg-row[data-filter]");
      if (!row) return;
      ev.preventDefault();
      self._toggleFilter(row);
    });
    window.addEventListener("resize", function () {
      self._moveGlow();
    });
  }

  _toggleFilter(row) {
    const key = row.dataset.filter;
    if (this.activeFilters.has(key)) this.activeFilters.delete(key);
    else this.activeFilters.add(key);
    row.classList.toggle("is-filtered", this.activeFilters.has(key));
    row.setAttribute("aria-pressed", this.activeFilters.has(key) ? "true" : "false");
    this.onFilter(this.activeFilters.size ? new Set(this.activeFilters) : null);
  }

  setView(view, force) {
    if (!view) return;
    if (view === this.view && !force) return;
    this.view = view;
    this.tabs.forEach(function (tab) {
      const on = tab.dataset.view === view;
      tab.classList.toggle("is-active", on);
      tab.setAttribute("aria-selected", on ? "true" : "false");
    });
    this._moveGlow();
    this._renderHead();
    this.onChange(view);
  }

  _moveGlow() {
    if (!this.glow) return;
    const active = this.tabsEl.querySelector(".tab.is-active");
    if (!active) return;
    this.glow.style.width = active.offsetWidth + "px";
    this.glow.style.transform = "translateX(" + active.offsetLeft + "px)";
  }

  _renderHead() {
    if (!this.titleEl) return;
    const open = this.legendEl && !this.legendEl.classList.contains("is-collapsed");
    if (this.view === "category") {
      this.titleEl.textContent = open ? "类别（点击筛选）" : "类别 · 十类";
    } else {
      this.titleEl.textContent = open ? "批次（点击筛选）" : "批次 · 五批";
    }
  }

  /** counts: { total, byCat: {key: n}, byBatch: {1: n} } */
  renderLegend(counts) {
    if (!this.bodyEl) return;
    const frag = document.createDocumentFragment();
    if (this.view === "category") {
      CATEGORIES.forEach(function (cat) {
        const row = document.createElement("div");
        row.className = "lg-row";
        row.dataset.filter = String(cat.key);
        row.setAttribute("role", "button");
        row.setAttribute("tabindex", "0");
        row.title = "点击筛选此类别";
        const mark = document.createElement("span");
        mark.className = "lg-mark";
        mark.innerHTML = catIconHtml(cat, "lg-img");
        const name = document.createElement("span");
        name.className = "lg-name";
        name.textContent = cat.name;
        const num = document.createElement("span");
        num.className = "lg-count";
        num.textContent = (counts.byCat[cat.key] || 0).toLocaleString("en-US");
        row.appendChild(mark);
        row.appendChild(name);
        row.appendChild(num);
        frag.appendChild(row);
      });
    } else {
      BATCHES.forEach(function (b) {
        const row = document.createElement("div");
        row.className = "lg-row";
        row.dataset.filter = String(b.batch);
        row.setAttribute("role", "button");
        row.setAttribute("tabindex", "0");
        row.title = "点击筛选此批次";
        const dot = document.createElement("span");
        dot.className = "lg-seal";
        dot.style.color = b.color;
        dot.textContent = ["壹", "贰", "叁", "肆", "伍"][b.batch - 1] || "·";
        const name = document.createElement("span");
        name.className = "lg-name";
        name.textContent = b.name + " · " + b.year;
        const num = document.createElement("span");
        num.className = "lg-count";
        num.textContent = (counts.byBatch[b.batch] || 0).toLocaleString("en-US");
        row.appendChild(dot);
        row.appendChild(name);
        row.appendChild(num);
        frag.appendChild(row);
      });
    }
    this.bodyEl.textContent = "";
    this.bodyEl.appendChild(frag);

    if (this.footEl) {
      this.footEl.textContent = "";
      const span = document.createElement("span");
      span.className = "lg-total";
      span.textContent = "共 " + counts.total.toLocaleString("en-US") + " 条记录";
      this.footEl.appendChild(span);
    }
    this._renderHead();
    requestAnimationFrame(this._moveGlow.bind(this));
  }

  toggleLegend(force) {
    if (!this.legendEl) return;
    const open = typeof force === "boolean" ? force : this.legendEl.classList.contains("is-collapsed");
    this.legendEl.classList.toggle("is-collapsed", !open);
    this.legendEl.classList.toggle("is-open", open);
    this.toggleEl.setAttribute("aria-expanded", open ? "true" : "false");
    this._renderHead();
  }

  /** path: [{label, level}]，level 0 全国 1 省 2 市 */
  setCrumb(path) {
    if (!this.crumbEl) return;
    const self = this;
    this.crumbEl.textContent = "";
    path.forEach(function (node, i) {
      if (i > 0) {
        const sep = document.createElement("span");
        sep.className = "crumb-sep";
        sep.textContent = "/";
        self.crumbEl.appendChild(sep);
      }
      const btn = document.createElement("button");
      btn.className = "crumb-item" + (i === path.length - 1 ? " is-current" : "");
      btn.dataset.level = node.level;
      btn.textContent = node.label;
      btn.addEventListener("click", function () {
        if (i === path.length - 1) return;
        self.onCrumb(node.level);
      });
      self.crumbEl.appendChild(btn);
    });
  }
}


/* ===== statistics.js ===== */
/**
 * 第二屏「星河万象」：所有统计都在浏览器里从原始记录现算，
 * 不读任何预聚合的数字 —— 图上写的，就是数据里有的。
 *
 * 口径（全文一致）：
 *   项目记录数        = projects.json 的记录条数，一条记录 = 一个申报单元
 *   传承人记录数      = representatives.json 的记录条数
 *   项目—传承人关联数 = 两者之间的关联边，不等于任一侧的记录数
 */



const ROMAN = ["Ⅰ", "Ⅱ", "Ⅲ"];

function fmt(n) {
  return Number(n).toLocaleString("en-US");
}

function esc__statistics(s) {
  return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
  });
}

function keyOfCategory(rec) {
  if (rec.categoryKey && CATEGORIES.some(function (c) { return c.key === rec.categoryKey; })) {
    return rec.categoryKey;
  }
  const hit = CATEGORIES.find(function (c) { return c.name === rec.category; });
  return hit ? hit.key : null;
}

class Statistics {
  constructor(opts) {
    this.records = opts.records || [];
    this.onLocate = opts.onLocate || function () {};
    this.onLens = opts.onLens || function () {};

    this.root = document.getElementById("phenomena");
    this.ledgerEl = document.getElementById("ledger");
    this.platesEl = document.getElementById("plates");
    this.footEl = document.getElementById("phen-foot");

    this.view = "category";
    this.rankKind = "province";
    this.reps = null;
    this._played = false;

    this._catCounts = null;
    this._batchCounts = null;
    this.rankCache = {};
  }

  /* ---------------- 生命周期 ---------------- */

  init() {
    if (!this.root) return;
    this._renderLedger();
    this._renderPlates();
    this._renderFoot();
    this._bind();
    this._watch();

    loadRepresentatives()
      .then(function (res) {
        this.reps = (res && res.records) || [];
        const el = this.ledgerEl && this.ledgerEl.querySelector('[data-k="reps"]');
        if (el) el.textContent = fmt(this.reps.length);
      }.bind(this))
      .catch(function () {});
  }

  /* ---------------- 统计 ---------------- */

  get catCounts() {
    if (this._catCounts) return this._catCounts;
    const map = {};
    CATEGORIES.forEach(function (c) { map[c.key] = 0; });
    this.records.forEach(function (r) {
      const k = keyOfCategory(r);
      if (k) map[k] = (map[k] || 0) + 1;
    });
    this._catCounts = CATEGORIES.map(function (c) {
      return { key: c.key, name: c.name, short: c.short, ink: c.ink, icon: c.icon, count: map[c.key] || 0 };
    });
    return this._catCounts;
  }

  get batchCounts() {
    if (this._batchCounts) return this._batchCounts;
    const map = {};
    BATCHES.forEach(function (b) { map[b.batch] = 0; });
    this.records.forEach(function (r) {
      if (r.batch != null && map[r.batch] != null) map[r.batch] += 1;
    });
    this._batchCounts = BATCHES.map(function (b) {
      return { batch: b.batch, name: b.name, year: b.year, ink: b.ink, count: map[b.batch] || 0 };
    });
    return this._batchCounts;
  }

  get provinces() {
    const set = new Set();
    this.records.forEach(function (r) { if (r.province) set.add(r.province); });
    return set;
  }

  rank(kind) {
    if (this.rankCache[kind]) return this.rankCache[kind];
    const map = new Map();
    this.records.forEach(function (r) {
      const name = kind === "province" ? r.province : r.prefecture;
      if (!name) return;
      let item = map.get(name);
      if (!item) {
        item = { name: name, n: 0, byCat: new Map(), byBatch: new Map(), prov: r.province || null };
        map.set(name, item);
      }
      item.n += 1;
      const k = keyOfCategory(r);
      if (k) item.byCat.set(k, (item.byCat.get(k) || 0) + 1);
      if (r.batch != null) item.byBatch.set(r.batch, (item.byBatch.get(r.batch) || 0) + 1);
    });
    const rows = Array.from(map.values()).sort(function (a, b) { return b.n - a.n || a.name.localeCompare(b.name, "zh"); });
    this.rankCache[kind] = rows;
    return rows;
  }

  /* ---------------- 渲染 ---------------- */

  _renderLedger() {
    const total = this.records.length;
    const provCount = this.provinces.size;
    const items = [
      { num: total, lab: "项目记录", cap: "一条记录 = 一个申报单元" },
      { num: null, key: "reps", lab: "传承人记录", cap: "国家级代表性传承人" },
      { num: provCount, lab: "省级行政区", cap: "含香港、澳门" },
      { num: this.catCounts.length, lab: "项目类别", cap: "十大门类" },
      { num: this.batchCounts.length, lab: "公布批次", cap: "2006 · 2008 · 2011 · 2014 · 2021" },
    ];
    this.ledgerEl.innerHTML = items
      .map(function (it) {
        return (
          '<div class="ledger-item">' +
          '<span class="ledger-num" data-num="' + (it.num == null ? "" : it.num) + '"' + (it.key ? ' data-k="' + it.key + '"' : "") + ">" + (it.num == null ? "—" : fmt(it.num)) + "</span>" +
          '<span class="ledger-lab">' + it.lab + "</span>" +
          '<span class="ledger-cap">' + it.cap + "</span>" +
          "</div>"
        );
      })
      .join("");
  }

  _head(no, title, tag, extra) {
    return (
      '<div class="plate-head">' +
      '<h3 class="plate-title"><span class="plate-no">' + no + "</span>" + title + "</h3>" +
      (extra || '<span class="plate-tag">' + tag + "</span>") +
      "</div>"
    );
  }

  _renderPlates() {
    const total = this.records.length;
    const catMax = Math.max.apply(null, this.catCounts.map(function (c) { return c.count; }));
    const catMin = Math.min.apply(null, this.catCounts.map(function (c) { return c.count; }));
    const batchMax = Math.max.apply(null, this.batchCounts.map(function (b) { return b.count; }));

    this.platesEl.innerHTML =
      '<section class="plate" id="plate-cat">' +
      this._head(ROMAN[0], "十类结构", "", '<span class="plate-tag">按申报类别 · 项目记录数</span>') +
      '<div class="plate-body"><div class="bar-list" id="cat-bars"></div>' +
      '<p class="plate-note">口径：项目记录数（' + fmt(total) + " 条），按申报类别计数。</p></div></section>" +

      '<section class="plate" id="plate-batch">' +
      this._head(ROMAN[1], "五批分布", "", '<span class="plate-tag">按公布批次 · 项目记录数</span>') +
      '<div class="plate-body"><div class="timeline" id="batch-timeline"><span class="tl-axis"></span></div>' +
      '<p class="plate-note">口径：项目记录数（' + fmt(total) + " 条），按公布批次计数。</p></div></section>" +

      '<section class="plate is-wide" id="plate-rank">' +
      this._head(
        ROMAN[2],
        "省域与城市分布",
        "",
        '<div class="mini-tabs" role="tablist" aria-label="排名口径">' +
          '<button class="mini-tab is-active" data-rank="province" role="tab" aria-selected="true">省级行政区</button>' +
          '<button class="mini-tab" data-rank="city" role="tab" aria-selected="false">地级市</button>' +
          "</div>"
      ) +
      '<div class="plate-body"><div class="rank" id="rank-rows"></div>' +
      '<p class="rank-hint">点击行可下钻到该行政区。</p>' +
      '<p class="plate-note" id="rank-note"></p></div></section>';

    this._renderCatBars(total);
    this._renderBatchTimeline(batchMax);
    this._renderRank();
  }

  _renderCatBars(total) {
    const max = Math.max.apply(null, this.catCounts.map(function (c) { return c.count; }));
    const host = document.getElementById("cat-bars");
    if (!host) return;
    host.innerHTML = this.catCounts
      .map(function (c) {
        const w = (c.count / max) * 100;
        return (
          '<div class="bar-row">' +
          '<img class="bar-icon" src="' + iconSrc(c.key) + '" alt="" loading="lazy" decoding="async">' +
          '<span class="bar-name" title="' + esc__statistics(c.name) + '">' + esc__statistics(c.name) + "</span>" +
          '<span class="bar-track"><span class="bar-fill" data-w="' + w.toFixed(2) + '" style="background:' + c.ink + ';width:0"></span></span>' +
          '<span class="bar-num">' + fmt(c.count) + "</span>" +
          "</div>"
        );
      })
      .join("");
  }

  _renderBatchTimeline(max) {
    const host = document.getElementById("batch-timeline");
    if (!host) return;
    const bars = this.batchCounts
      .map(function (b) {
        const h = (b.count / max) * 140;
        return (
          '<div class="tl-item">' +
          '<span class="tl-num">' + fmt(b.count) + "</span>" +
          '<span class="tl-bar" data-h="' + h.toFixed(1) + '" style="background:' + b.ink + ';height:0"></span>' +
          "</div>"
        );
      })
      .join("");
    const foot = this.batchCounts
      .map(function (b) {
        return '<span class="tl-year"><span class="tl-b">' + b.name + '</span><span class="tl-y">' + b.year + "</span></span>";
      })
      .join("");
    host.innerHTML = '<span class="tl-axis"></span>' + bars + '<div class="tl-foot">' + foot + "</div>";
  }

  _renderRank() {
    const host = document.getElementById("rank-rows");
    const note = document.getElementById("rank-note");
    if (!host) return;
    const all = this.rank(this.rankKind);
    const rows = all.slice(0, 12);
    const max = rows.length ? rows[0].n : 1;
    const self = this;

    host.innerHTML = rows
      .map(function (r, i) {
        const w = (r.n / max) * 100;
        return (
          '<button class="rank-row" type="button" data-name="' + esc__statistics(r.name) + '" data-kind="' + self.rankKind + '">' +
          '<span class="rank-no">' + String(i + 1).padStart(2, "0") + "</span>" +
          '<span class="rank-main">' +
            '<span class="rank-name">' + esc__statistics(r.name) +
              (self.rankKind === "city" && r.prov && r.prov !== r.name ? '<span class="rank-sub">' + esc__statistics(r.prov) + "</span>" : "") +
            "</span>" +
            '<span class="rank-track"><span class="rank-fill" data-w="' + w.toFixed(2) +
              '" style="background:' + self._stack(r) + ';width:0"></span></span>' +
          "</span>" +
          '<span class="rank-num">' + fmt(r.n) + "</span>" +
          "</button>"
        );
      })
      .join("");

    if (note) {
      note.textContent =
        "口径：项目记录数，按所属地区归并；共 " + all.length + " 个" +
        (this.rankKind === "province" ? "省级行政区" : "地级市") + "有记录，此处列前 " + rows.length + " 位。";
    }
  }

  _stack(r) {
    const total = r.n || 1;
    const parts = [];
    let acc = 0;
    if (this.view === "category") {
      this.catCounts.forEach(function (c) {
        const n = r.byCat.get(c.key) || 0;
        if (!n) return;
        parts.push([c.ink, acc, acc + n]);
        acc += n;
      });
    } else {
      this.batchCounts.forEach(function (b) {
        const n = r.byBatch.get(b.batch) || 0;
        if (!n) return;
        parts.push([b.ink, acc, acc + n]);
        acc += n;
      });
    }
    if (!parts.length) return "rgba(58,48,36,0.2)";
    const stops = parts.map(function (p) {
      return p[0] + " " + ((p[1] / total) * 100).toFixed(2) + "% " + ((p[2] / total) * 100).toFixed(2) + "%";
    });
    return "linear-gradient(90deg," + stops.join(",") + ")";
  }

  _renderFoot() {
    if (!this.footEl) return;
    this.footEl.innerHTML = '<p>来源：<a href="https://www.ihchina.cn/" target="_blank" rel="noopener">中国非物质文化遗产网</a></p>';
  }

  /* ---------------- 播放动画 ---------------- */

  _watch() {
    // 直接落在页面下方（例如分享链接 /#flow）时，第二屏已经滚过去了，直接播完，避免停在一排 0
    const rect = this.root.getBoundingClientRect();
    if (rect.top < window.innerHeight) { this.play(); return; }
    if (!("IntersectionObserver" in window)) { this.play(); return; }
    const io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { this.play(); io.disconnect(); }
      }.bind(this));
    }.bind(this), { threshold: 0.12 });
    io.observe(this.root);
  }

  play() {
    if (this._played) return;
    this._played = true;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.querySelectorAll("#phenomena .ledger-num").forEach(function (el) {
      if (!el.getAttribute("data-num")) return;
      const to = Number(el.getAttribute("data-num")) || 0;
      if (reduce) { el.textContent = fmt(to); return; }
      const t0 = performance.now();
      const dur = 900;
      function step(t) {
        const k = Math.min(1, (t - t0) / dur);
        const e = 1 - Math.pow(1 - k, 3);
        el.textContent = fmt(Math.round(to * e));
        if (k < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    });
    this._playNow();
  }

  _playNow() {
    document.querySelectorAll("#phenomena .bar-fill, #phenomena .rank-fill").forEach(function (el) {
      el.style.width = el.getAttribute("data-w") + "%";
    });
    document.querySelectorAll("#phenomena .tl-bar").forEach(function (el) {
      el.style.height = el.getAttribute("data-h") + "px";
    });
  }

  /* ---------------- 交互 ---------------- */

  _bind() {
    const self = this;
    this.root.addEventListener("click", function (ev) {
      const lens = ev.target.closest(".lens-btn");
      if (lens) { self.setLens(lens.getAttribute("data-lens")); return; }

      const tab = ev.target.closest(".mini-tab");
      if (tab) {
        self.rankKind = tab.getAttribute("data-rank");
        self.root.querySelectorAll(".mini-tab").forEach(function (b) {
          const on = b === tab;
          b.classList.toggle("is-active", on);
          b.setAttribute("aria-selected", on ? "true" : "false");
        });
        self._renderRank();
        self._playNow("all");
        return;
      }

      const row = ev.target.closest(".rank-row");
      if (row) {
        const kind = row.getAttribute("data-kind");
        const name = row.getAttribute("data-name");
        if (kind === "city") {
          const found = self.rank("city").find(function (r) { return r.name === name; });
          self.onLocate(name, kind, found ? found.prov : null);
        } else {
          self.onLocate(name, kind, null);
        }
      }
    });
  }

  setLens(view, silent) {
    if (view !== "category" && view !== "batch") return;
    this.view = view;
    this.root.querySelectorAll(".lens-btn").forEach(function (b) {
      b.classList.toggle("is-active", b.getAttribute("data-lens") === view);
    });
    this._renderRank();
    this._playNow();
    if (!silent) this.onLens(view);
  }
}



/* ===== network.js ===== */
/**
 * 关系图：一个极简的力导向布局，只画数据里真实存在的边。
 *
 * 节点与边都由调用方给，这里不推断任何关系 ——
 * 边少一条，图就少一条；边在数据里没有，图上也不会出现。
 */

const TAU = Math.PI * 2;

const NODE_STYLE = {
  project: { fill: "#a13b2c", ring: "rgba(161,59,44,.28)", r: 9, label: "项目" },
  unit: { fill: "#3f6357", ring: "rgba(63,99,87,.24)", r: 6, label: "保护单位" },
  rep: { fill: "#9b7b3c", ring: "rgba(155,123,60,.26)", r: 5.5, label: "传承人" },
  relproj: { fill: "rgba(242,234,222,1)", ring: "rgba(161,59,44,.55)", r: 5.5, label: "相关项目" },
  otherrep: { fill: "rgba(242,234,222,1)", ring: "rgba(155,123,60,.6)", r: 4.5, label: "其他传承人" },
};

class ForceGraph {
  constructor(canvas, opts) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.opts = opts || {};
    this.nodes = [];
    this.links = [];
    this.alpha = 0;
    this.raf = 0;
    this.dragging = null;
    this.hover = null;
    this._onClick = null;
    this._dpr = Math.min(window.devicePixelRatio || 1, 2);
    this._bind();
    this._resize();
  }

  /* ---------- 数据 ---------- */

  setData(data) {
    const w = this.w || 600;
    const h = this.h || 420;
    const cx = w / 2;
    const cy = h / 2;
    const nodes = data.nodes.map(function (n, i) {
      const st = NODE_STYLE[n.kind] || NODE_STYLE.rep;
      return {
        id: n.id,
        label: n.label,
        kind: n.kind,
        sub: n.sub || "",
        r: n.r || st.r,
        x: i === 0 ? cx : cx + Math.cos((i / Math.max(1, data.nodes.length)) * TAU) * (84 + (i % 3) * 26),
        y: i === 0 ? cy : cy + Math.sin((i / Math.max(1, data.nodes.length)) * TAU) * (74 + (i % 4) * 20),
        vx: 0,
        vy: 0,
        fixed: i === 0,
      };
    });
    const byId = new Map(nodes.map(function (n) { return [n.id, n]; }));
    this.links = data.links
      .map(function (l) {
        const s = byId.get(l.source);
        const t = byId.get(l.target);
        if (!s || !t) return null;
        return { s: s, t: t, kind: l.kind || "", len: l.len || 96 };
      })
      .filter(Boolean);
    this.nodes = nodes;
    this.alpha = 1;
    this.start();
  }

  /* ---------- 尺寸 ---------- */

  _resize() {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(300, rect.width);
    const h = Math.max(240, rect.height);
    this.w = w;
    this.h = h;
    this.canvas.width = Math.round(w * this._dpr);
    this.canvas.height = Math.round(h * this._dpr);
    this.ctx.setTransform(this._dpr, 0, 0, this._dpr, 0, 0);
    if (this.nodes.length) {
      this.nodes.forEach(function (n) {
        n.x = Math.min(w - 20, Math.max(20, n.x));
        n.y = Math.min(h - 20, Math.max(20, n.y));
      });
      this.alpha = Math.max(this.alpha, 0.5);
      this.start();
    }
  }

  /* ---------- 力 ---------- */

  tick() {
    const nodes = this.nodes;
    const links = this.links;
    if (!nodes.length) return;
    const cx = this.w / 2;
    const cy = this.h / 2;
    const k = Math.sqrt((this.w * this.h) / Math.max(1, nodes.length)) * 0.62;

    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let d2 = dx * dx + dy * dy;
        if (d2 < 1) { dx = (Math.random() - 0.5) * 2; dy = (Math.random() - 0.5) * 2; d2 = 1; }
        const d = Math.sqrt(d2);
        const minD = a.r + b.r + 16;
        const rep = (k * k) / d;
        const col = d < minD ? ((minD - d) / d) * 1.6 : 0;
        const fx = ((dx / d) * (rep + col * 60)) * 0.0016;
        const fy = ((dy / d) * (rep + col * 60)) * 0.0016;
        a.vx -= fx; a.vy -= fy;
        b.vx += fx; b.vy += fy;
      }
      // 向心
      a.vx += (cx - a.x) * 0.0016;
      a.vy += (cy - a.y) * 0.0016;
    }

    links.forEach(function (l) {
      const dx = l.t.x - l.s.x;
      const dy = l.t.y - l.s.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      const f = ((d - l.len) / d) * 0.02;
      const fx = dx * f;
      const fy = dy * f;
      if (!l.s.fixed) { l.s.vx += fx; l.s.vy += fy; }
      if (!l.t.fixed) { l.t.vx -= fx; l.t.vy -= fy; }
    });

    nodes.forEach(function (n) {
      if (n.fixed && !n.dragging) { n.vx = 0; n.vy = 0; return; }
      n.vx *= 0.86;
      n.vy *= 0.86;
      n.x += n.vx * this.alpha;
      n.y += n.vy * this.alpha;
      n.x = Math.min(this.w - n.r - 8, Math.max(n.r + 8, n.x));
      n.y = Math.min(this.h - n.r - 14, Math.max(n.r + 8, n.y));
    }, this);

    this.alpha *= 0.985;
    if (this.alpha < 0.02) this.alpha = 0.02;
  }

  /* ---------- 绘制 ---------- */

  draw() {
    const ctx = this.ctx;
    const w = this.w;
    const h = this.h;
    ctx.clearRect(0, 0, w, h);

    ctx.lineWidth = 1;
    this.links.forEach(function (l) {
      const on = this.hover && (l.s === this.hover || l.t === this.hover);
      ctx.beginPath();
      ctx.strokeStyle = on ? "rgba(161,59,44,.55)" : "rgba(90,74,52,.22)";
      ctx.moveTo(l.s.x, l.s.y);
      ctx.lineTo(l.t.x, l.t.y);
      ctx.stroke();
    }, this);

    this.nodes.forEach(function (n) {
      const st = NODE_STYLE[n.kind] || NODE_STYLE.rep;
      const r = n.r;
      const hot = n === this.hover;
      ctx.beginPath();
      ctx.arc(n.x, n.y, r + (hot ? 4 : 3), 0, TAU);
      ctx.fillStyle = st.ring;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(n.x, n.y, r, 0, TAU);
      ctx.fillStyle = st.fill;
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = st.ring.replace(/[\d.]+\)$/, "0.95)");
      ctx.stroke();

      const label = n.label;
      ctx.font = '12px "Songti SC", "SimSun", serif';
      const tw = ctx.measureText(label).width;
      let lx = n.x + r + 7;
      if (lx + tw > w - 6) lx = n.x - r - 7 - tw;
      const ly = n.y + 4;

      ctx.font = '12px "Songti SC", "SimSun", serif';
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(246,240,230,.92)";
      ctx.strokeText(label, lx, ly);
      ctx.fillStyle = n.kind === "project" ? "#8a2c20" : "#3b342b";
      ctx.fillText(label, lx, ly);
    }, this);
  }

  loop() {
    this.raf = requestAnimationFrame(this.loop.bind(this));
    if (this.alpha > 0.021 || this.dragging) {
      this.tick();
      this.draw();
    }
  }

  start() {
    if (!this.raf) this.loop();
  }

  stop() {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  destroy() {
    this.stop();
    if (this._ro) this._ro.disconnect();
    this.canvas.removeEventListener("pointerdown", this._down);
    this.canvas.removeEventListener("pointermove", this._move);
    this.canvas.removeEventListener("pointerup", this._up);
    this.canvas.removeEventListener("pointerleave", this._leave);
  }

  /* ---------- 交互 ---------- */

  _pos(ev) {
    const rect = this.canvas.getBoundingClientRect();
    return { x: ev.clientX - rect.left, y: ev.clientY - rect.top };
  }

  _hit(p) {
    let best = null;
    let bd = 22;
    this.nodes.forEach(function (n) {
      const d = Math.hypot(n.x - p.x, n.y - p.y);
      if (d < Math.max(bd, n.r + 8)) { bd = d; best = n; }
    });
    return best;
  }

  _bind() {
    this._down = function (ev) {
      const p = this._pos(ev);
      const n = this._hit(p);
      if (!n) return;
      this.dragging = n;
      n.fixed = true;
      this.alpha = Math.max(this.alpha, 0.6);
      this.start();
      this.canvas.setPointerCapture(ev.pointerId);
      ev.preventDefault();
    }.bind(this);

    this._move = function (ev) {
      const p = this._pos(ev);
      if (this.dragging) {
        this.dragging.x = p.x;
        this.dragging.y = p.y;
        this.alpha = Math.max(this.alpha, 0.35);
        return;
      }
      const n = this._hit(p);
      this.canvas.style.cursor = n ? "pointer" : "default";
      if (n !== this.hover) {
        this.hover = n;
        this.alpha = Math.max(this.alpha, 0.12);
        this.start();
        this.draw();
      }
    }.bind(this);

    this._up = function (ev) {
      if (this.dragging) {
        const p = this._pos(ev);
        const moved = Math.hypot(this.dragging.x - p.x, this.dragging.y - p.y);
        this.dragging.fixed = this.nodes.indexOf(this.dragging) === 0;
        this.dragging = null;
        if (moved < 3 && this._onClick) this._onClick(this.hover);
      }
    }.bind(this);

    this._leave = function () {
      this.hover = null;
      this.draw();
    }.bind(this);

    this.canvas.addEventListener("pointerdown", this._down);
    this.canvas.addEventListener("pointermove", this._move);
    this.canvas.addEventListener("pointerup", this._up);
    this.canvas.addEventListener("pointerleave", this._leave);

    if ("ResizeObserver" in window) {
      this._ro = new ResizeObserver(function () { this._resize(); }.bind(this));
      this._ro.observe(this.canvas);
    } else {
      window.addEventListener("resize", function () { this._resize(); }.bind(this));
    }
  }

  onClick(cb) {
    this._onClick = cb;
  }

  layoutSettled() {
    return this.alpha < 0.03;
  }
}



/* ===== graph-model.js ===== */
/* ============================================================
 * 遗脉星河 · Phase 4
 * 第三屏「文脉流转」：项目—传承人—保护单位—相关项目的关系星图
 *
 * 设计约束（与全站一致）：
 *  1. 边只来自数据里写明的四类关联，不生成师徒、家族、师承年代等任何虚构关系；
 *  2. 不聚合、不去重，一个节点就是一条原始记录；
 *  3. 数据量大时默认局部探索（一次只展开 1 跳邻居，有节点/边上限），
 *     靠搜索与点击逐层走，而不是一次性铺开 7,605 个实体；
 *  4. 搜索是主动查询，只定位与高亮，不改变地图与统计的口径。
 * ============================================================ */

const KIND_META = {
  project:  { label: "非遗项目",   cn: "项目",   color: "#b0503c", ring: "rgba(240, 214, 170, 0.55)", r: 7.4 },
  rep:      { label: "代表性传承人", cn: "传承人", color: "#c6a35f", ring: "rgba(198, 163, 95, 0.5)",  r: 5.4 },
  unit:     { label: "保护单位",   cn: "保护单位", color: "#6fa89b", ring: "rgba(111, 168, 155, 0.5)", r: 6.0 },
  relproj:  { label: "相关项目",   cn: "相关项目", color: "#8a4365", ring: "rgba(176, 106, 142, 0.6)", r: 5.6 }
};

const LINK_STYLE = {
  rep:  { color: "rgba(198, 163, 95, 0.34)",  w: 1,    dash: null },
  unit: { color: "rgba(111, 168, 155, 0.34)", w: 1,    dash: null },
  rel:  { color: "rgba(176, 106, 142, 0.26)", w: 0.9,  dash: [4, 4] }
};

const MAX_NODES = 240;
const MAX_LINKS = 480;
const PER_KIND = 10;

function esc__graph_model(s) {
  return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
  });
}

/* ---------------- 数据模型 ---------------- */
class GraphModel {
  constructor(records, reps, rel) {
    this.projects = records;
    this.reps = reps;
    this.rel = rel;
    this.pById = new Map();
    this.rById = new Map();
    this.uById = new Map();
    this.pReps = new Map();
    this.rProjects = new Map();
    this.pUnit = new Map();
    this.uProjects = new Map();
    this.pRelated = new Map();
    this.build();
  }

  build() {
    this.projects.forEach(function (p) { this.pById.set(String(p.id), p); }, this);
    this.reps.forEach(function (r) { this.rById.set(String(r.id), r); }, this);
    (this.rel.units || []).forEach(function (u) { this.uById.set(u.id, u); }, this);

    const self = this;
    (this.rel.projectRep || []).forEach(function (e) {
      const p = String(e.p), r = String(e.r);
      if (!self.pById.has(p) || !self.rById.has(r)) return;
      if (!self.pReps.has(p)) self.pReps.set(p, []);
      self.pReps.get(p).push(r);
      if (!self.rProjects.has(r)) self.rProjects.set(r, []);
      self.rProjects.get(r).push(p);
    });
    (this.rel.projectUnit || []).forEach(function (e) {
      const p = String(e.p);
      if (!self.pById.has(p) || !self.uById.has(e.u)) return;
      self.pUnit.set(p, e.u);
      if (!self.uProjects.has(e.u)) self.uProjects.set(e.u, []);
      self.uProjects.get(e.u).push(p);
    });
    (this.rel.projectProject || []).forEach(function (e) {
      const a = String(e.a), b = String(e.b);
      if (!self.pById.has(a) || !self.pById.has(b)) return;
      if (!self.pRelated.has(a)) self.pRelated.set(a, []);
      self.pRelated.get(a).push(b);
    });

    // 度数（用于挑默认种子与节点大小）
    this.degree = new Map();
    this.pById.forEach(function (p, id) {
      const n = (self.pReps.get(id) || []).length + (self.pRelated.get(id) || []).length;
      self.degree.set("p:" + id, n);
    });
    this.rById.forEach(function (r, id) {
      self.degree.set("r:" + id, (self.rProjects.get(id) || []).length);
    });
    this.uById.forEach(function (u) {
      self.degree.set("u:" + u.id, (u.projectIds || []).length);
    });
  }

  projectName(id) {
    const p = this.pById.get(String(id));
    return p ? p.name : "—";
  }

  node(key) {
    const kind = key.slice(0, key.indexOf(":"));
    const id = key.slice(key.indexOf(":") + 1);
    if (kind === "p") {
      const p = this.pById.get(id);
      if (!p) return null;
      return {
        key: key, kind: "project", id: id,
        label: p.name,
        sub: [p.category, p.batchName, p.declareArea].filter(Boolean).join(" · "),
        meta: p
      };
    }
    if (kind === "r") {
      const r = this.rById.get(id);
      if (!r) return null;
      const pn = (this.rProjects.get(id) || []).slice(0, 1).map(this.projectName, this);
      return {
        key: key, kind: "rep", id: id,
        label: r.name || "—",
        sub: [r.nation, pn[0]].filter(Boolean).join(" · ") || "传承人",
        meta: r
      };
    }
    if (kind === "q") {
      const p = this.pById.get(id);
      if (!p) return null;
      return {
        key: key, kind: "relproj", id: id,
        label: p.name,
        tag: p.declareArea || "",
        sub: [p.category, p.declareArea].filter(Boolean).join(" · "),
        meta: p
      };
    }
    if (kind === "u") {
      const u = this.uById.get(id);
      if (!u) return null;
      return {
        key: key, kind: "unit", id: id,
        label: u.name,
        sub: (u.projectIds || []).length + " 个项目",
        meta: u
      };
    }
    return null;
  }

  neighbors(key) {
    const kind = key.slice(0, 1);
    const id = key.slice(2);
    const out = [];
    if (kind === "p") {
      const u = this.pUnit.get(id);
      if (u) out.push({ key: "u:" + u, kind: "unit" });
      (this.pReps.get(id) || []).slice(0, PER_KIND).forEach(function (r) { out.push({ key: "r:" + r, kind: "rep" }); });
      (this.pRelated.get(id) || []).slice(0, PER_KIND).forEach(function (q) { out.push({ key: "q:" + q, kind: "rel" }); });
    } else if (kind === "r") {
      (this.rProjects.get(id) || []).slice(0, PER_KIND).forEach(function (p) { out.push({ key: "p:" + p, kind: "rep" }); });
    } else if (kind === "u") {
      (this.uProjects.get(id) || []).slice(0, PER_KIND).forEach(function (p) { out.push({ key: "p:" + p, kind: "unit" }); });
    }
    return out;
  }

  /* 一层邻里：中心 + 邻居（邻居里的项目若来自 relatedIds，标为 relproj） */
  neighborhood(key, offset) {
    const center = this.node(key);
    if (!center) return { nodes: [], links: [], more: false };
    const off = Math.max(0, offset | 0);
    const nodes = [center];
    const links = [];
    const seen = new Set([key]);
    let more = false;

    const add = (k, kind, linkKind) => {
      const n = this.node(k);
      if (!n) return null;
      if (!seen.has(k)) {
        if (nodes.length >= MAX_NODES) return null;
        seen.add(k);
        n.kind = kind;
        nodes.push(n);
      }
      links.push({ a: key, b: k, kind: linkKind });
      return n;
    };
    // 每个方向一次最多铺 PER_KIND 条，offset 用于「展开这一圈」接着往下翻
    const page = (arr) => {
      const list = arr || [];
      if (list.length > off + PER_KIND) more = true;
      return list.slice(off, off + PER_KIND);
    };

    if (center.kind === "project") {
      const u = this.pUnit.get(center.id);
      if (u) add("u:" + u, "unit", "unit");
      page(this.pReps.get(center.id)).forEach(function (r) { add("r:" + r, "rep", "rep"); });
      page(this.pRelated.get(center.id)).forEach(function (q) {
        const n = add("p:" + q, "relproj", "rel");
        if (n && !n.tag) n.tag = (this.pById.get(q) || {}).declareArea || "";
      }, this);
    } else if (center.kind === "rep") {
      page(this.rProjects.get(center.id)).forEach(function (p) {
        const n = add("p:" + p, "project", "rep");
        if (n && center.meta) n.sub = [center.meta.name, center.meta.nation].filter(Boolean).join(" · ");
      });
    } else if (center.kind === "unit") {
      page(this.uProjects.get(center.id)).forEach(function (p) { add("p:" + p, "project", "unit"); });
    }
    return { nodes: nodes, links: links, more: more };
  }


  /* 搜索：项目 / 传承人，返回最多 8 条 */
  /* 搜索索引只建一次，7605 条记录，输入时只做 indexOf */
  _index() {
    if (this._idx) return this._idx;
    const out = [];
    this.projects.forEach(function (p) {
      out.push({
        kind: "project", id: String(p.id), name: p.name || "—",
        meta: [p.category, p.declareArea].filter(Boolean).join(" · "),
        _n: String(p.name || "").toLowerCase()
      });
    });
    this.reps.forEach(function (r) {
      out.push({
        kind: "rep", id: String(r.id), name: r.name || "—",
        meta: [r.nation, r.projectName].filter(Boolean).join(" · "),
        _n: String(r.name || "").toLowerCase()
      });
    });
    this._idx = out;
    return out;
  }

  search(q, limit) {
    const s = String(q || "").trim().toLowerCase();
    if (!s) return [];
    const all = this._index();
    const hits = [];
    for (let i = 0; i < all.length; i++) {
      const item = all[i];
      const at = item._n.indexOf(s);
      if (at < 0) continue;
      hits.push({ item: item, pos: at, len: item._n.length });
    }
    hits.sort(function (a, b) {
      if (a.pos !== b.pos) return a.pos - b.pos;
      if (a.len !== b.len) return a.len - b.len;
      return a.item.name < b.item.name ? -1 : 1;
    });
    return hits.slice(0, limit || 8).map(function (h) {
      return { kind: h.item.kind, id: h.item.id, name: h.item.name, meta: h.item.meta };
    });
  }


  /* 默认种子：关联最多的项目里，取第一个有传承人的 */
  /* 默认入口：传承人最多的项目（同分取名字短的），一屏就能看出四类实体 */
  seedKey() {
    let best = null, bestS = -1, bestName = "";
    this.pById.forEach(function (p, id) {
      const reps = (this.pReps.get(id) || []).length;
      const rels = (this.pRelated.get(id) || []).length;
      const score = reps * 3 + Math.min(rels, 12) + (this.pUnit.has(id) ? 2 : 0);
      const name = p.name || "";
      if (score > bestS || (score === bestS && name.length < bestName.length)) {
        bestS = score; best = "p:" + id; bestName = name;
      }
    }, this);
    return best || (this.projects[0] ? "p:" + this.projects[0].id : null);
  }


  /* 常见入口：关联较多的十来个项目（按度数，去重名称） */
  seeds(n) {
    const max = n || 6;
    const arr = [];
    this.pById.forEach(function (p, id) {
      arr.push({ key: "p:" + id, name: p.name, cat: p.category, deg: this.degree.get("p:" + id) || 0 });
    }, this);
    arr.sort(function (a, b) { return b.deg - a.deg; });

    const base = function (s) { return String(s || "").replace(/[（(].*$/, "").trim(); };
    const out = [], seenBase = new Set(), seenCat = new Set();
    const take = function (it) {
      const b = base(it.name);
      if (seenBase.has(b)) return false;
      seenBase.add(b);
      out.push({ key: it.key, name: it.name, short: b });
      return true;
    };
    let i;
    for (i = 0; i < arr.length && out.length < max; i++) {
      if (seenCat.has(arr[i].cat)) continue;
      seenCat.add(arr[i].cat);
      take(arr[i]);
    }
    for (i = 0; i < arr.length && out.length < max; i++) take(arr[i]);
    return out;
  }

}

/* ===== archive.js ===== */
/**
 * 档案层：项目详情页与传承人详情页。
 *
 * 三条硬规矩：
 *   1. 正文只做排版，不改写、不缩写、不润色；
 *   2. 缺什么写「—」，不拿常识补；
 *   3. 关系图只画数据里存在的边，没有的数据留白。
 */




const SOURCE_LABEL__archive = {
  admin_code: "申报编号中的区划码",
  admin_code_prefecture: "区划码（地级）",
  admin_code_conflict: "区划码与文本冲突，取省级",
  successor_name: "现行区划名匹配",
  declare_name: "申报地区名匹配",
  declare_text: "申报地区文本匹配",
};

const CHAP = ["壹", "贰", "叁", "肆", "伍", "陆", "柒"];

function esc__archive(s) {
  return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
  });
}

function num(n) {
  return Number(n).toLocaleString("en-US");
}

function shortLabel(s, n) {
  const t = String(s || "");
  return t.length > n ? t.slice(0, n) + "…" : t;
}

function catOf(rec) {
  return CATEGORIES.find(function (c) { return c.key === rec.categoryKey || c.name === rec.category; }) || null;
}

function paras(text) {
  return String(text || "")
    .split(/\n+/)
    .map(function (s) { return s.trim(); })
    .filter(Boolean);
}

class Archive {
  constructor(opts) {
    this.records = opts.records || [];
    this._detailCache = new Map();
    this.byId = new Map(this.records.map(function (r) { return [r.id, r]; }));
    this.el = document.getElementById("archive");
    this.isOpen = false;
    this.current = null;
    this._prevHash = null;
    this._last = location.hash;
    this._graph = null;
    this._repsPromise = null;
    this._relPromise = null;
    this.repMap = new Map();
    this.relByProject = null;
    this._scrollY = 0;
  }

  init() {
    const self = this;
    this.el.addEventListener("click", function (ev) {
      const close = ev.target.closest("[data-act='close']");
      if (close) { self.close(); return; }
      const go = ev.target.closest("[data-go]");
      if (go) {
        ev.preventDefault();
        location.hash = go.getAttribute("data-go");
      }
    });
    window.addEventListener("hashchange", function () { self.sync(); });
    document.addEventListener("keydown", function (ev) {
      if (ev.key !== "Escape" || !self.isOpen) return;
      ev.preventDefault();
      self.close();
    });
    this.sync();
  }

  /* ---------------- 路由 ---------------- */

  sync() {
    const h = location.hash;
    const m = /^#\/(project|rep)\/(\w+)$/.exec(h);
    if (!m) {
      if (this.isOpen) this.hide();
      this._last = h;
      return;
    }
    if (!this.isOpen) {
      this._prevHash = this._last && !/^#\/(project|rep)\//.test(this._last) ? this._last : this._prevHash;
      this._scrollY = window.scrollY;
    }
    this._last = h;
    this.show();
    if (this.current === h) return;
    this.current = h;
    if (m[1] === "project") this.renderProject(m[2]);
    else this.renderRep(m[2]);
  }

  show() {
    if (this.isOpen) return;
    this.isOpen = true;
    document.documentElement.classList.add("is-locked");
    document.body.classList.add("is-locked");
    this.el.hidden = false;
    this.el.innerHTML = "";
    requestAnimationFrame(function () { this.el.classList.add("is-open"); }.bind(this));
    this.el.querySelector(".archive-scroll");
  }

  close() {
    if (!this.isOpen) return;
    if (this._prevHash !== null) {
      history.back();
    } else {
      const prev = this._prevHash || "";
      history.replaceState(null, "", location.pathname + location.search + prev);
      this.hide();
    }
  }

  hide() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.current = null;
    this.el.classList.remove("is-open");
    document.documentElement.classList.remove("is-locked");
    document.body.classList.remove("is-locked");
    if (this._graph) { this._graph.destroy(); this._graph = null; }
    const el = this.el;
    setTimeout(function () { if (!el.classList.contains("is-open")) el.hidden = true; }, 320);
    window.scrollTo(0, this._scrollY || 0);
  }

  _shell(kind, body) {
    return (
      '<div class="archive-bar">' +
        '<button class="abtn" type="button" data-act="close">← 返回</button>' +
        '<span class="abrand"><img src="assets/logo/favicon.svg" alt="">遗见山河 · ' + (kind === "project" ? "项目档案" : "传承人档案") + "</span>" +
        '<button class="abtn" type="button" data-act="close">关闭</button>' +
      "</div>" +
      '<div class="archive-scroll">' +
        '<article class="dossier">' + body + "</article>" +
      "</div>"
    );
  }

  _loading(label) {
    return (
      '<div class="archive-loading"><span class="spin"></span><span>' + esc__archive(label) + "</span></div>"
    );
  }

  /* ---------------- 数据 ---------------- */

  _ensureReps() {
    if (!this._repsPromise) {
      this._repsPromise = loadRepresentatives().then(function (res) {
        const recs = (res && res.records) || [];
        recs.forEach(function (r) { this.repMap.set(r.id, r); }, this);
        return recs;
      }.bind(this));
    }
    return this._repsPromise;
  }

  _ensureRelations() {
    if (!this._relPromise) {
      this._relPromise = loadRelations().then(function (res) {
        const byP = new Map();
        (res.projectRep || []).forEach(function (e) {
          let arr = byP.get(e.p);
          if (!arr) { arr = []; byP.set(e.p, arr); }
          arr.push(e);
        });
        this.relByProject = byP;
        return res;
      }.bind(this));
    }
    return this._relPromise;
  }

  /* ---------------- 项目档案 ---------------- */

  async renderProject(id) {
    const base = this.byId.get(id);
    if (!base) {
      this.el.innerHTML = this._shell("project",
        '<div class="archive-loading"><span>没有找到编号为 ' + esc__archive(id) + " 的项目记录。</span></div>");
      return;
    }
    /* 关联编号 / 原始链接 / 区划码在详情分片里，第一次打开时取一片（约 156 KB） */
    if (!this._detailCache.has(id)) {
      this.el.innerHTML = this._shell("project",
        '<div class="archive-loading"><span class="spin"></span><span>正在调取档案…</span></div>');
    }
    const extra = this._detailCache.has(id)
      ? this._detailCache.get(id)
      : await loadProjectDetail(id).then(function (d) { return d; }).catch(function () { return {}; });
    this._detailCache.set(id, extra);
    const rec = Object.assign({}, base, extra);
    const cat = catOf(rec);
    this.el.innerHTML = this._shell("project", this._projectShell(rec, cat));

    this._ensureReps().then(function () { this._fillReps(rec); }.bind(this)).catch(function () {});

    loadProjectText(id)
      .then(function (text) { this._fillStory(text); }.bind(this))
      .catch(function () { this._fillStory(""); }.bind(this));

    this._ensureRelations()
      .then(function () { this._fillProjectGraph(rec, cat); }.bind(this))
      .catch(function () {});
  }

  _projectShell(rec, cat) {
    const chips = [];
    if (cat) chips.push('<span class="chip is-cat" style="--chip-ink:' + cat.ink + '">' + esc__archive(cat.name) + "</span>");
    if (rec.batchName) chips.push('<span class="chip">' + esc__archive(rec.batchName) + (rec.year ? " · " + rec.year : "") + "</span>");
    if (rec.recordType === "扩展项目") chips.push('<span class="chip is-ext">扩展项目</span>');
    else if (rec.recordType === "新增项目") chips.push('<span class="chip is-new">新增项目</span>');
    if (rec.province) chips.push('<span class="chip">' + esc__archive(rec.province) + "</span>");

    const loc = rec.location || {};
    const parts = [rec.province, rec.prefecture].filter(Boolean);
    const place = (parts[1] && parts[1] !== parts[0] ? parts.join(" · ") : parts[0] || "") || rec.declareArea || "";

    const rows = [
      ["项目名称", rec.name, esc__archive(rec.name)],
      ["项目编号", rec.code, esc__archive(rec.code || "") + (rec.seq ? '　<span class="rec-sub">序号 ' + esc__archive(rec.seq) + "</span>" : "")],
      ["类别", rec.category, esc__archive(rec.category || "")],
      ["批次与年份", rec.batchName, esc__archive(rec.batchName || "") + (rec.year ? "（" + rec.year + " 年）" : "")],
      ["记录类型", rec.recordType, esc__archive(rec.recordType || "")],
      ["申报地区或单位", rec.declareArea, esc__archive(rec.declareArea || "")],
      ["所属地区", place, esc__archive(place || "")],
      ["保护单位", rec.protectionUnit, esc__archive(rec.protectionUnit || "")],
      ["坐标精度", loc.level, esc__archive(LEVEL_LABEL[loc.level] || "") + (loc.source ? '　<span class="rec-sub">依据：' + esc__archive(SOURCE_LABEL__archive[loc.source] || loc.source) + "</span>" : "")],
      ["数据来源", rec.sourceUrl, rec.sourceUrl ? '<a href="' + esc__archive(rec.sourceUrl) + '" target="_blank" rel="noopener">中国非物质文化遗产网 ↗</a>' : ""],
    ];

    return (
      '<div class="dossier-top">' +
        (cat ? '<img class="dossier-icon" src="' + iconSrc(cat.key) + '" alt="" draggable="false">' : "") +
        '<div class="dossier-main">' +
          '<p class="dossier-kicker">PROJECT · 项目卷宗</p>' +
          '<h1 class="dossier-name">' + esc__archive(rec.name) + "</h1>" +
          '<p class="dossier-sub">' + esc__archive(rec.code || "") + (rec.category ? "　" + esc__archive(rec.category) : "") + "</p>" +
          '<div class="chips">' + chips.join("") + "</div>" +
        "</div>" +
      "</div>" +

      this._chap(0, "基础档案") +
      this._recRows(rows) +

      this._chap(1, "项目故事") +
      '<div class="story" id="story">' + this._loading("正在读取项目正文…") + "</div>" +

      this._chap(2, "保护单位") +
      '<div class="unit-box"><div class="unit-name">' + esc__archive(rec.protectionUnit || "—") + "</div></div>" +

      this._chap(3, "相关传承人") +
      '<div id="proj-reps">' + this._loading("正在读取传承人记录…") + "</div>" +

      this._chap(4, "相关项目") +
      '<div id="proj-related">' + this._loading("正在整理相关项目…") + "</div>" +

      this._chap(5, "传承脉络") +
      '<div class="net-wrap"><canvas class="net-canvas" id="net"></canvas>' +
        this._netLegend() +
      "</div>" +

      '<footer class="dossier-foot">' +
        '<div class="foot-links"><button class="abtn" type="button" data-act="close">← 回到星图</button></div>' +
      "</footer>"
    );
  }

  _recRows(rows) {
    return '<div class="recs">' + rows.map(function (r) {
      const empty = r[1] == null || r[1] === "";
      return '<dl class="rec"><dt>' + r[0] + '</dt><dd class="' + (empty ? "is-empty" : "") + '">' + (empty ? "—" : r[2]) + "</dd></dl>";
    }).join("") + "</div>";
  }

  _projCard(r, withMeta) {
    const meta = withMeta ? [r.category, r.batchName, r.declareArea].filter(Boolean) : [r.declareArea || r.province, r.batchName].filter(Boolean);
    const cat = catOf(r);
    const icon = cat ? '<img class="pc-icon" src="' + iconSrc(cat.key) + '" alt="" loading="lazy" decoding="async" draggable="false">' : "";
    return (
      '<button class="proj-card" type="button" data-go="#/project/' + esc__archive(r.id) + '">' +
        icon +
        '<span class="pc-main">' +
          '<span class="pc-code">' + esc__archive(r.code || "—") + "</span>" +
          '<span class="pc-name">' + esc__archive(r.name) + "</span>" +
          (meta.length ? '<span class="pc-meta">' + meta.map(function (m) { return "<span>" + esc__archive(m) + "</span>"; }).join("") + "</span>" : "") +
        "</span>" +
      "</button>"
    );
  }

  _repCard(r, withBio) {
    const meta = [r.nation, r.sex, r.birthRaw ? r.birthRaw + " 生" : ""].filter(Boolean);
    return (
      '<button class="person-card" type="button" data-go="#/rep/' + esc__archive(r.id) + '">' +
        '<span class="avatar" style="' + avatarStyle(r.id) + '">' + esc__archive(avatarInitial(r.name)) + "</span>" +
        '<span class="pc-main">' +
          '<span class="pc-name">' + esc__archive(r.name || "—") + "</span>" +
          (meta.length ? '<span class="pc-meta">' + meta.map(function (m) { return "<span>" + esc__archive(m) + "</span>"; }).join("") + "</span>" : "") +
          (withBio && r.bioShort ? '<span class="pc-bio">' + esc__archive(r.bioShort) + "</span>" : "") +
        "</span>" +
      "</button>"
    );
  }

  _chap(i, title, cap) {
    return (
      '<h2 class="chap"><span class="chap-no">' + CHAP[i] + "</span>" +
      '<span class="chap-title">' + esc__archive(title) + "</span>" +
      (cap ? '<span class="chap-cap">' + esc__archive(cap) + "</span>" : "") +
      "</h2>"
    );
  }

  _netLegend() {
    return (
      '<div class="net-legend">' +
        '<span class="net-key"><i class="net-dot" style="background:#a13b2c"></i>本项目</span>' +
        '<span class="net-key"><i class="net-dot" style="background:#3f6357"></i>保护单位</span>' +
        '<span class="net-key"><i class="net-dot" style="background:#9b7b3c"></i>相关传承人</span>' +
        '<span class="net-key"><i class="net-dot" style="background:#f2eade;box-shadow:0 0 0 1px rgba(161,59,44,.6)"></i>相关项目</span>' +
        '<span class="net-key">连线＝数据中确有的关联</span>' +
      "</div>"
    );
  }

  _fillStory(text) {
    const host = document.getElementById("story");
    if (!host) return;
    let body = String(text || "");
    body = body.replace(/^申报地区或单位：.*\n?/, "");
    const list = paras(body);
    if (!list.length) {
      host.classList.add("is-empty");
      host.innerHTML = '<p class="is-empty">—</p>';
      return;
    }
    host.innerHTML = list.map(function (p) { return "<p>" + esc__archive(p) + "</p>"; }).join("");
    host.style.maxHeight = "none";
  }

  _fillReps(rec) {
    const host = document.getElementById("proj-reps");
    if (!host) return;
    const ids = rec.repIds || [];
    const list = ids.map(function (id) { return this.repMap.get(id); }.bind(this)).filter(Boolean);
    if (!list.length) {
      host.innerHTML = '<p class="is-empty">—</p>';
      return;
    }
    host.innerHTML = '<div class="card-grid">' + list.map(function (r) {
      return this._repCard(r, true);
    }, this).join("") + "</div>";
  }

  _fillRelated(rec) {
    const host = document.getElementById("proj-related");
    if (!host) return;
    const ids = rec.relatedIds || [];
    const all = ids.map(function (id) { return this.byId.get(id); }.bind(this)).filter(Boolean);
    if (!all.length) {
      host.innerHTML = '<p class="is-empty">—</p>';
      return;
    }
    host.innerHTML = '<div class="card-grid">' + all.map(function (r) {
      return this._projCard(r, false);
    }, this).join("") + "</div>";
  }

  _fillProjectGraph(rec, cat) {
    this._fillRelated(rec);
    const canvas = document.getElementById("net");
    if (!canvas) return;

    const nodes = [{ id: "p:" + rec.id, label: shortLabel(rec.name, 11), kind: "project", r: 11 }];
    const links = [];
    if (rec.protectionUnit) {
      nodes.push({ id: "u", label: shortLabel(rec.protectionUnit, 12), kind: "unit" });
      links.push({ source: "p:" + rec.id, target: "u", kind: "unit", len: 92 });
    }
    const repIds = (rec.repIds || []).filter(function (id) { return this.repMap.has(id); }, this);
    repIds.forEach(function (id) {
      const r = this.repMap.get(id);
      nodes.push({ id: "r:" + id, label: shortLabel(r.name || "—", 8), kind: "rep" });
      links.push({ source: "p:" + rec.id, target: "r:" + id, kind: "rep", len: 104 });
    }, this);
    (rec.relatedIds || []).forEach(function (id) {
      const r = this.byId.get(id);
      if (!r) return;
      nodes.push({ id: "q:" + id, label: shortLabel(r.declareArea || r.name, 9), kind: "relproj" });
      links.push({ source: "p:" + rec.id, target: "q:" + id, kind: "rel", len: 122 });
    }, this);

    if (nodes.length <= 1) {
      canvas.style.display = "none";
      const lg = document.querySelector(".net-legend");
      if (lg) lg.style.display = "none";
      canvas.insertAdjacentHTML("afterend", '<p class="is-empty">—</p>');
      return;
    }

    this._graph = new ForceGraph(canvas);
    this._graph.onClick(function (n) {
      if (!n) return;
      if (n.kind === "rep" || n.kind === "otherrep") location.hash = "#/rep/" + n.id.slice(2);
      else if (n.kind === "relproj") location.hash = "#/project/" + n.id.slice(2);
    });
    this._graph.setData({ nodes: nodes, links: links });
  }

  /* ---------------- 传承人档案 ---------------- */

  async renderRep(id) {
    this.el.innerHTML = this._shell("rep", this._loading("正在读取传承人记录…"));
    let reps;
    try {
      reps = await this._ensureReps();
    } catch (e) {
      this.el.innerHTML = this._shell("rep", '<div class="archive-loading"><span>传承人数据加载失败。</span></div>');
      return;
    }
    const rep = this.repMap.get(id);
    if (!rep) {
      this.el.innerHTML = this._shell("rep", '<div class="archive-loading"><span>没有找到编号为 ' + esc__archive(id) + " 的传承人记录。</span></div>");
      return;
    }
    const rel = await this._ensureRelations().catch(function () { return null; });
    this.el.innerHTML = this._shell("rep", this._repShell(rep, rel));

    loadRepText(id)
      .then(function (t) { this._fillRepStory(t); }.bind(this))
      .catch(function () { this._fillRepStory(""); }.bind(this));

    this._ensureRelations()
      .then(function () { this._fillRepGraph(rep); }.bind(this))
      .catch(function () {});
  }

  _repShell(rep, rel) {
    const cat = CATEGORIES.find(function (c) { return c.name === rep.category || c.key === rep.categoryKey; });
    const amb = rel && rel.ambiguities
      ? rel.ambiguities.find(function (a) { return String(a.repId) === String(rep.id); })
      : null;
    const projects = (rep.projectIds || []).map(function (id) { return this.byId.get(id); }, this).filter(Boolean);
    const first = projects[0] || null;

    const rows = [
      ["姓名", rep.name, esc__archive(rep.name || "")],
      ["序号", rep.seq, esc__archive(rep.seq || "")],
      ["性别", rep.sex, esc__archive(rep.sex || "")],
      ["出生", rep.birthRaw || rep.birthYear, esc__archive(rep.birthRaw || (rep.birthYear ? rep.birthYear + " 年" : ""))],
      ["民族", rep.nation, esc__archive(rep.nation || "")],
      ["类别", rep.category, esc__archive(rep.category || "")],
      ["项目名称", rep.projectName || (first ? first.name : ""), esc__archive(rep.projectName || (first ? first.name : "") || "")],
      ["项目编号", rep.projectCode || (first ? first.code : ""), esc__archive(rep.projectCode || (first ? first.code : "") || "")],
      ["申报地区", rep.declareArea || (first ? first.declareArea : ""), esc__archive(rep.declareArea || (first ? first.declareArea : "") || "")],
      ["公布时间", rep.batchRaw, esc__archive(rep.batchRaw || "")],
      ["数据来源", rep.sourceUrl, rep.sourceUrl ? '<a href="' + esc__archive(rep.sourceUrl) + '" target="_blank" rel="noopener">中国非物质文化遗产网 ↗</a>' : ""],
    ];

    const relReps = (rep.relatedRepIds || []).map(function (id) { return this.repMap.get(id); }, this).filter(Boolean);
    const relProjs = (rep.relatedProjectIds || []).map(function (id) { return this.byId.get(id); }, this).filter(Boolean);

    return (
      '<div class="person-top">' +
        '<div class="person-side">' +
          '<div class="portrait" aria-hidden="true" style="' + avatarStyle(rep.id) + '"><span class="portrait-char">' + esc__archive(avatarInitial(rep.name)) + "</span></div>" +
        "</div>" +
        '<div class="dossier-main">' +
          '<p class="dossier-kicker">INHERITOR · 传承人档案</p>' +
          '<h1 class="dossier-name">' + esc__archive(rep.name || "—") + "</h1>" +
          '<p class="dossier-sub">' + [rep.category, rep.nation, rep.declareArea].filter(Boolean).map(esc__archive).join("　") + "</p>" +
          '<div class="chips">' +
            (cat ? '<span class="chip is-cat" style="--chip-ink:' + cat.ink + '">' + esc__archive(cat.name) + "</span>" : "") +
            (rep.seq ? '<span class="chip">序号 ' + esc__archive(rep.seq) + "</span>" : "") +
            (rep.projectCode ? '<span class="chip">' + esc__archive(rep.projectCode) + "</span>" : "") +
            (amb ? '<span class="chip is-warn" title="编号对应多条项目，归属未确认">待核验</span>' : "") +
          "</div>" +
        "</div>" +
      "</div>" +

      this._chap(0, "人物档案") +
      this._recRows(rows) +

      this._chap(1, "人物简介") +
      '<div class="story" id="rep-story">' + this._loading("正在读取人物简介…") + "</div>" +

      this._chap(2, "关联项目") +
      '<div id="rep-projects">' + this._repProjects(projects) + "</div>" +

      this._chap(3, "相关传承人") +
      '<div id="rep-reps">' + (relReps.length
        ? '<div class="card-grid">' + relReps.map(function (r) { return this._repCard(r, false); }, this).join("") + "</div>"
        : '<p class="is-empty">—</p>') + "</div>" +

      this._chap(4, "相关项目") +
      '<div id="rep-related">' + (relProjs.length
        ? '<div class="card-grid">' + relProjs.map(function (r) { return this._projCard(r, true); }, this).join("") + "</div>"
        : '<p class="is-empty">—</p>') + "</div>" +

      this._chap(5, "关联网络") +
      '<div class="net-wrap"><canvas class="net-canvas" id="net"></canvas>' +
        '<div class="net-legend">' +
          '<span class="net-key"><i class="net-dot" style="background:#9b7b3c"></i>本人</span>' +
          '<span class="net-key"><i class="net-dot" style="background:#a13b2c"></i>关联项目</span>' +
          '<span class="net-key"><i class="net-dot" style="background:#f2eade;box-shadow:0 0 0 1px rgba(155,123,60,.65)"></i>同项目的其他传承人</span>' +
        "</div>" +
      "</div>" +

      '<footer class="dossier-foot">' +
        '<div class="foot-links"><button class="abtn" type="button" data-act="close">← 回到星图</button></div>' +
      "</footer>"
    );
  }

  _repProjects(projects) {
    if (!projects.length) return '<p class="is-empty">—</p>';
    return '<div class="card-grid">' + projects.map(function (r) {
      return this._projCard(r, true);
    }, this).join("") + "</div>";
  }

  _fillRepStory(text) {
    const host = document.getElementById("rep-story");
    if (!host) return;
    const list = paras(text);
    if (!list.length) {
      host.classList.add("is-empty");
      host.innerHTML = '<p class="is-empty">—</p>';
      return;
    }
    host.innerHTML = list.map(function (p) { return "<p>" + esc__archive(p) + "</p>"; }).join("");
  }

  _fillRepGraph(rep) {
    const canvas = document.getElementById("net");
    if (!canvas) return;
    const nodes = [{ id: "r:" + rep.id, label: shortLabel(rep.name || "—", 8), kind: "rep", r: 10 }];
    const links = [];
    const projIds = rep.projectIds || [];

    projIds.forEach(function (pid) {
      const p = this.byId.get(pid);
      if (!p) return;
      nodes.push({ id: "p:" + pid, label: shortLabel(p.name, 10), kind: "project", r: 8 });
      links.push({ source: "r:" + rep.id, target: "p:" + pid, kind: "proj", len: 118 });
    }, this);

    // 同一项目下的其他传承人：以关联表为准
    const others = new Map();
    if (this.relByProject) {
      projIds.forEach(function (pid) {
        (this.relByProject.get(+pid) || this.relByProject.get(pid) || []).forEach(function (e) {
          if (String(e.r) === String(rep.id)) return;
          if (!others.has(e.r)) others.set(e.r, e.p);
        });
      }, this);
    }
    const otherIds = Array.from(others.keys()).slice(0, 8);
    otherIds.forEach(function (rid) {
      const o = this.repMap.get(rid) || this.repMap.get(Number(rid));
      if (!o) return;
      nodes.push({ id: "o:" + rid, label: shortLabel(o.name || "—", 8), kind: "otherrep" });
      links.push({ source: "r:" + rep.id, target: "o:" + rid, kind: "peer", len: 132 });
    }, this);

    this._graph = new ForceGraph(canvas);
    this._graph.onClick(function (n) {
      if (!n) return;
      if (n.kind === "project") location.hash = "#/project/" + n.id.slice(2);
      else if (n.kind === "otherrep") location.hash = "#/rep/" + n.id.slice(2);
    });
    this._graph.setData({ nodes: nodes, links: links });
  }
}



/* ===== flow.js ===== */


/* ---------------- 画布：布局 + 绘制 + 交互 ---------------- */
class FlowView {
  constructor(canvas, opts) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.opts = opts || {};
    this.nodes = [];
    this.links = [];
    this.byKey = new Map();
    this.k = 1;
    this.tx = 0;
    this.ty = 0;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.alpha = 0;
    this.raf = 0;
    this.hover = null;
    this.selected = null;
    this.highlightKey = null;
    this.dragging = null;
    this.panning = null;
    this.pointers = new Map();
    this.pinch = null;
    this._bound = false;
    this._glowCache = new Map();
    this.iconImg = {};
    this._hoverT0 = 0;
    this._hoverFrom = 0;
    this.hoverK = 1;
    this.animUntil = 0;
    this._loadIcons();
    this._bind();
    this.resize();
  }

  /* ---------- 尺寸 ---------- */
  resize() {
    const box = this.canvas.parentElement.getBoundingClientRect();
    const w = Math.max(240, box.width), h = Math.max(240, box.height);
    this.w = w; this.h = h;
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    if (!this._placed) { this.tx = w / 2; this.ty = h / 2; this._placed = true; }
    this.draw();
  }

  _loadIcons() {
    const keys = ["literature", "music", "dance", "drama", "quyi", "sports", "finearts", "craft", "medicine", "folklore"];
    const self = this;
    keys.forEach(function (k) {
      const img = new Image();
      img.src = iconSrc(k);
      img.onload = function () { self.draw(); };
      self.iconImg[k] = img;
    });
  }

  _glowSprite(color) {
    const hit = this._glowCache.get(color);
    if (hit) return hit;
    const size = 96;
    const c = document.createElement("canvas");
    c.width = size; c.height = size;
    const ctx = c.getContext("2d");
    const h = String(color).replace("#", "");
    const rgb = parseInt(h.slice(0, 2), 16) + "," + parseInt(h.slice(2, 4), 16) + "," + parseInt(h.slice(4, 6), 16);
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, "rgba(" + rgb + ",0.46)");
    g.addColorStop(0.18, "rgba(" + rgb + ",0.2)");
    g.addColorStop(0.48, "rgba(" + rgb + ",0.055)");
    g.addColorStop(1, "rgba(" + rgb + ",0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    this._glowCache.set(color, c);
    return c;
  }

  /* ---------- 数据 ---------- */
  setData(data, centerKey) {
    const nodes = data.nodes.map(function (n, i) {
      const meta = KIND_META[n.kind] || KIND_META.project;
      const ang = (i / Math.max(1, data.nodes.length)) * Math.PI * 2;
      const rad = i === 0 ? 0 : 112 + (i % 5) * 16;
      return {
        key: n.key, kind: n.kind, id: n.id, label: n.label, tag: n.tag, sub: n.sub, meta: n.meta,
        r: meta.r,
        x: (i === 0 ? 0 : Math.cos(ang) * rad),
        y: (i === 0 ? 0 : Math.sin(ang) * rad),
        vx: 0, vy: 0,
        fixed: i === 0,
        deg: 0
      };
    });
    this.nodes = nodes;
    this.byKey = new Map(nodes.map(function (n) { return [n.key, n]; }));
    this.links = data.links.filter(function (l) { return this.byKey.has(l.a) && this.byKey.has(l.b); }, this);
    this.links.forEach(function (l) {
      const a = this.byKey.get(l.a), b = this.byKey.get(l.b);
      a.deg++; b.deg++;
    }, this);
    this.nodes.forEach(function (n) { n.r = (KIND_META[n.kind] || KIND_META.project).r + Math.min(3.4, n.deg * 0.5); });
    this.selected = null;
    this.hover = null;
    this.highlightKey = centerKey || (nodes[0] && nodes[0].key) || null;
    this.alpha = 1;
    this.centerOn(this.highlightKey, true);
    this.start();
  }

  /* 在局部图里补充邻居 */
  addNodes(data, aroundKey) {
    let added = 0;
    const anchor = this.byKey.get(aroundKey);
    data.nodes.forEach(function (n) {
      if (this.byKey.has(n.key)) return;
      if (this.nodes.length >= MAX_NODES) return;
      const meta = KIND_META[n.kind] || KIND_META.project;
      const ax = anchor ? anchor.x : 0, ay = anchor ? anchor.y : 0;
      const ang = Math.random() * Math.PI * 2, rad = 70 + Math.random() * 50;
      const node = {
        key: n.key, kind: n.kind, id: n.id, label: n.label, tag: n.tag, sub: n.sub, meta: n.meta,
        r: meta.r, x: ax + Math.cos(ang) * rad, y: ay + Math.sin(ang) * rad,
        vx: 0, vy: 0, fixed: false, deg: 0
      };
      this.nodes.push(node);
      this.byKey.set(node.key, node);
      added++;
    }, this);
    data.links.forEach(function (l) {
      if (!this.byKey.has(l.a) || !this.byKey.has(l.b)) return;
      if (this.links.length >= MAX_LINKS) return;
      const dup = this.links.some(function (x) {
        return (x.a === l.a && x.b === l.b) || (x.a === l.b && x.b === l.a);
      });
      if (dup) return;
      this.links.push({ a: l.a, b: l.b, kind: l.kind });
      this.byKey.get(l.a).deg++;
      this.byKey.get(l.b).deg++;
    }, this);
    if (added) { this.alpha = Math.max(this.alpha, 0.7); this.start(); }
    return added;
  }

  has(key) { return this.byKey.has(key); }

  /* ---------- 视口 ---------- */
  centerOn(key, reset) {
    const n = this.byKey.get(key);
    if (!n) return;
    this.highlightKey = key;
    if (reset) { this.k = 1; this.tx = this._cx() - n.x; this.ty = this._cy() - n.y; }
    else {
      // 平滑一点：直接把节点摆到画面中心（不改变缩放）
      this.tx = this._cx() - n.x * this.k;
      this.ty = this._cy() - n.y * this.k;
    }
    this.draw();
  }

  zoomBy(factor, cx, cy) {
    const k = Math.min(2.6, Math.max(0.34, this.k * factor));
    const px = cx == null ? this.w / 2 : cx;
    const py = cy == null ? this.h / 2 : cy;
    const wx = (px - this.tx) / this.k, wy = (py - this.ty) / this.k;
    this.k = k;
    this.tx = px - wx * k;
    this.ty = py - wy * k;
    this.draw();
  }

  /* 侧栏展开时把画面中心让到左边剩下的区域里 */
  _cx() {
    return (this.w - (this.padRight || 0)) / 2;
  }

  _cy() {
    return (this.h - (this.padBottom || 0)) / 2;
  }

  setPadBottom(px) {
    const prev = this.padBottom || 0;
    if (prev === px) return;
    this.padBottom = px;
    this.ty -= (px - prev) / 2;
    this.draw();
  }

  setPad(px) {
    const prev = this.padRight || 0;
    if (prev === px) return;
    this.padRight = px;
    this.tx -= (px - prev) / 2;
    this.draw();
  }

  resetView() {
    this.k = 1;
    const n = this.highlightKey && this.byKey.get(this.highlightKey);
    this.tx = this._cx() - (n ? n.x : 0);
    this.ty = this._cy() - (n ? n.y : 0);
    this.draw();
  }

  /* ---------- 物理 ---------- */
  start() {
    if (this.raf) return;
    const loop = () => {
      this.step();
      this.draw();
      if (this.alpha > 0.012 || this.dragging || performance.now() < this.animUntil) { this.raf = requestAnimationFrame(loop); }
      else { this.raf = 0; }
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() { if (this.raf) { cancelAnimationFrame(this.raf); this.raf = 0; } }

  step() {
    const nodes = this.nodes, links = this.links;
    const n = nodes.length;
    if (!n) return;
    this.alpha *= 0.975;
    const K = this.w < 430 ? 2300 : 5200;
    const dist = (a, b) => Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y)) || 0.01;

    for (let i = 0; i < n; i++) {
      const a = nodes[i];
      if (a.fixed) continue;
      for (let j = i + 1; j < n; j++) {
        const b = nodes[j];
        let dx = b.x - a.x, dy = b.y - a.y;
        let d2 = dx * dx + dy * dy;
        if (d2 < 1) { dx = (Math.random() - 0.5); dy = (Math.random() - 0.5); d2 = 1; }
        const d = Math.sqrt(d2);
        const f = K / d2;
        const ux = dx / d, uy = dy / d;
        a.vx -= ux * f; a.vy -= uy * f;
        if (!b.fixed) { b.vx += ux * f; b.vy += uy * f; }
        const min = a.r + b.r + 12;
        if (d < min) {
          const push = (min - d) * 0.34;
          a.vx -= ux * push; a.vy -= uy * push;
          if (!b.fixed) { b.vx += ux * push; b.vy += uy * push; }
        }
      }
    }

    links.forEach(function (l) {
      const a = this.byKey.get(l.a), b = this.byKey.get(l.b);
      if (!a || !b) return;
      const rest = (l.kind === "unit" ? 104 : l.kind === "rel" ? 128 : 116) * (this.w < 430 ? 0.7 : 1);
      const d = dist(a, b);
      const f = (d - rest) * 0.014;
      const ux = (b.x - a.x) / d, uy = (b.y - a.y) / d;
      if (!a.fixed) { a.vx += ux * f; a.vy += uy * f; }
      if (!b.fixed) { b.vx -= ux * f; b.vy -= uy * f; }
    }, this);

    for (let i = 0; i < n; i++) {
      const a = nodes[i];
      if (a.fixed) continue;
      a.vx += -a.x * 0.0022;
      a.vy += -a.y * 0.0022;
      a.vx *= 0.86; a.vy *= 0.86;
      const lim = 26;
      if (a.vx > lim) a.vx = lim; if (a.vx < -lim) a.vx = -lim;
      if (a.vy > lim) a.vy = lim; if (a.vy < -lim) a.vy = -lim;
      a.x += a.vx * this.alpha;
      a.y += a.vy * this.alpha;
    }
  }
  /* ---------- 绘制 ---------- */
  draw() {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    ctx.save();
    ctx.translate(this.tx, this.ty);
    ctx.scale(this.k, this.k);

    const hk = this.hover;
    const near = new Set();
    if (hk) {
      near.add(hk);
      this.links.forEach(function (l) {
        if (l.a === hk) near.add(l.b);
        if (l.b === hk) near.add(l.a);
      });
    }

    // 边
    this.links.forEach((l) => {
      const a = this.byKey.get(l.a), b = this.byKey.get(l.b);
      if (!a || !b) return;
      const st = LINK_STYLE[l.kind] || LINK_STYLE.rep;
      const on = !hk || l.a === hk || l.b === hk;
      ctx.save();
      ctx.globalAlpha = on ? (hk ? 0.95 : 0.7) : 0.12;
      ctx.strokeStyle = st.color;
      ctx.lineWidth = (l.a === hk || l.b === hk) ? st.w + 0.5 : st.w;
      if (st.dash) ctx.setLineDash(st.dash);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.restore();
    });

    // 节点
    const now = performance.now();
    if (this.hover) {
      const hp = Math.min(1, (now - this._hoverT0) / 190);
      const ease = 1 - Math.pow(1 - hp, 3);
      this.hoverK = this._hoverFrom + (1 - this._hoverFrom) * ease;
    }
    this.nodes.forEach((n) => {
      const meta = KIND_META[n.kind] || KIND_META.project;
      const on = !hk || near.has(n.key);
      const isSel = this.selected === n.key;
      const isHover = this.hover === n.key;
      const isProj = n.kind === "project" || n.kind === "relproj";
      const cat = isProj ? (CAT_BY_KEY[catKeyOf(n.meta || {})] || CAT_BY_KEY.literature) : null;
      const tone = n.kind === "rep" ? avatarTone(n.id) : null;
      const grow = isHover ? 1 + 0.1 * this.hoverK : (isSel ? 1.04 : 1);
      const iconSize = (n.kind === "project" ? 28 : 24) * grow;
      const avSize = Math.max(n.r, 10.2) * grow;
      const sqSize = Math.max(n.r * 1.7, 9) * grow;
      const glowColor = isProj ? cat.color : (n.kind === "rep" ? "#c6a35f" : "#6fa89b");
      const glowSize = (isProj ? iconSize * 2.5 : (n.kind === "rep" ? avSize * 4.4 : sqSize * 4.2));
      const glowA = on ? (isHover ? 0.95 : isSel ? 0.7 : 0.55) : 0.1;
      ctx.save();
      ctx.globalAlpha = (on ? 1 : 0.22) * glowA;
      ctx.drawImage(this._glowSprite(glowColor), n.x - glowSize / 2, n.y - glowSize / 2, glowSize, glowSize);
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = on ? 1 : 0.22;

      if (n.kind === "unit") {
        ctx.fillStyle = "rgba(111, 168, 155, 0.92)";
        ctx.strokeStyle = meta.ring;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.rect(n.x - sqSize / 2, n.y - sqSize / 2, sqSize, sqSize);
        ctx.fill();
        ctx.stroke();
      } else if (n.kind === "rep") {
        ctx.beginPath();
        ctx.arc(n.x, n.y, avSize, 0, Math.PI * 2);
        ctx.fillStyle = tone.darkBg;
        ctx.fill();
        ctx.strokeStyle = tone.darkBd;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = tone.darkInk;
        ctx.font = "500 " + Math.max(8.5, avSize * 0.95) + "px 'Noto Serif SC', 'Songti SC', serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(avatarInitial(n.label), n.x, n.y + 0.4);
      } else {
        const img = cat ? this.iconImg[cat.key] : null;
        if (img && img.complete && img.naturalWidth) {
          ctx.drawImage(img, n.x - iconSize / 2, n.y - iconSize / 2, iconSize, iconSize);
        } else if (cat) {
          ctx.fillStyle = cat.color;
          ctx.beginPath();
          ctx.arc(n.x, n.y, 2.6 * grow, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      const showLabel = isSel || isHover ||
        n.kind === "project" || n.kind === "unit" ||
        (n.kind === "rep" && this.k >= 0.6) ||
        n.kind === "relproj";
      if (showLabel && on) {
        const fs = n.kind === "project" ? 12 : n.kind === "rep" ? 11 : 10.5;
        ctx.font = "400 " + fs + "px 'Noto Serif SC', 'Songti SC', serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        const ty = n.kind === "unit" ? n.y + sqSize / 2 + 6 :
          n.kind === "rep" ? n.y + avSize + 5 :
          n.y + iconSize / 2 + 5;
        const full = (n.kind === "relproj" && n.tag) ? n.tag : n.label;
        const label = full.length > 14 ? full.slice(0, 13) + "…" : full;
        ctx.lineWidth = 3;
        ctx.strokeStyle = "rgba(6, 10, 17, 0.85)";
        ctx.strokeText(label, n.x, ty);
        ctx.fillStyle = n.kind === "project" ? "rgba(242, 234, 217, 0.95)" : "rgba(226, 232, 228, 0.8)";
        ctx.fillText(label, n.x, ty);
      }
      ctx.restore();
    });

    ctx.restore();

    if (!this.nodes.length) {
      ctx.save();
      ctx.fillStyle = "rgba(233, 227, 214, 0.32)";
      ctx.font = "400 13px 'Noto Serif SC', serif";
      ctx.textAlign = "center";
      ctx.fillText("搜索一个项目或一位传承人，从这里展开关系", this.w / 2, this.h / 2);
      ctx.restore();
    }
  }

  /* ---------- 命中 ---------- */
  toWorld(cx, cy) {
    return { x: (cx - this.tx) / this.k, y: (cy - this.ty) / this.k };
  }

  hit(cx, cy) {
    const w = this.toWorld(cx, cy);
    let best = null, bestD = 1e9;
    this.nodes.forEach(function (n) {
      const d = Math.hypot(n.x - w.x, n.y - w.y);
      const lim = n.r + 8 / this.k;
      if (d < lim && d < bestD) { bestD = d; best = n; }
    }, this);
    return best;
  }

  /* ---------- 交互 ---------- */
  _bind() {
    if (this._bound) return;
    this._bound = true;
    const cv = this.canvas;
    const pos = (e) => {
      const r = cv.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };

    cv.addEventListener("pointerdown", (e) => {
      cv.setPointerCapture(e.pointerId);
      const p = pos(e);
      this.pointers.set(e.pointerId, p);
      if (this.pointers.size === 2) {
        const [a, b] = Array.from(this.pointers.values());
        this.pinch = { dist: Math.hypot(a.x - b.x, a.y - b.y), k: this.k };
        this.dragging = null; this.panning = null;
        return;
      }
      if (this.pointers.size > 2) return;
      const n = this.hit(p.x, p.y);
      if (n) {
        const w = this.toWorld(p.x, p.y);
        this.dragging = { key: n.key, dx: n.x - w.x, dy: n.y - w.y, moved: 0, node: n };
        n.fixed = true;
        this.start();
      } else {
        this.panning = { x: p.x, y: p.y, tx: this.tx, ty: this.ty };
        cv.classList.add("is-dragging");
      }
    });

    cv.addEventListener("pointermove", (e) => {
      const p = pos(e);
      if (this.pointers.has(e.pointerId)) this.pointers.set(e.pointerId, p);

      if (this.pinch && this.pointers.size === 2) {
        const [a, b] = Array.from(this.pointers.values());
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        const target = Math.min(2.6, Math.max(0.34, this.pinch.k * (d / (this.pinch.dist || d))));
        const before = this.toWorld(mid.x, mid.y);
        this.k = target;
        this.tx = mid.x - before.x * this.k;
        this.ty = mid.y - before.y * this.k;
        this.draw();
        return;
      }

      if (this.dragging) {
        const w = this.toWorld(p.x, p.y);
        const n = this.dragging.node;
        this.dragging.moved += Math.abs(n.x - (w.x + this.dragging.dx)) + Math.abs(n.y - (w.y + this.dragging.dy));
        n.x = w.x + this.dragging.dx;
        n.y = w.y + this.dragging.dy;
        n.vx = 0; n.vy = 0;
        this.alpha = Math.max(this.alpha, 0.55);
        this.start();
        return;
      }
      if (this.panning) {
        this.tx = this.panning.tx + (p.x - this.panning.x);
        this.ty = this.panning.ty + (p.y - this.panning.y);
        this.draw();
        return;
      }

      const n = this.hit(p.x, p.y);
      const key = n ? n.key : null;
      if (key !== this.hover) {
        this.hover = key;
        this._hoverFrom = 0;
        this._hoverT0 = performance.now();
        this.animUntil = this._hoverT0 + 240;
        this.hoverK = 0;
        cv.classList.toggle("is-pointing", !!key);
        this.start();
        this.draw();
        if (this.opts.onHover) this.opts.onHover(key ? this.byKey.get(key) : null, p);
      } else if (key && this.opts.onHover) {
        this.opts.onHover(this.byKey.get(key), p);
      }
    });

    const end = (e) => {
      this.pointers.delete(e.pointerId);
      if (this.pointers.size < 2) this.pinch = null;
      if (this.dragging) {
        const node = this.dragging.node;
        const moved = this.dragging.moved;
        // 拖过一次就钉住，摆好的位置不弹回去；单击（几乎没位移）仍然交还给力导向
        node.fixed = moved >= 6;
        this.dragging = null;
        if (moved < 6 && this.opts.onSelect) this.opts.onSelect(node.key);
      }
      if (this.panning) { this.panning = null; cv.classList.remove("is-dragging"); }
      this.start();
    };
    cv.addEventListener("pointerup", end);
    cv.addEventListener("pointercancel", end);

    cv.addEventListener("pointerleave", () => {
      if (this.hover) { this.hover = null; this.hoverK = 0; this.draw(); if (this.opts.onHover) this.opts.onHover(null); }
    });

    cv.addEventListener("wheel", (e) => {
      e.preventDefault();
      const p = pos(e);
      this.zoomBy(e.deltaY > 0 ? 0.88 : 1.12, p.x, p.y);
    }, { passive: false });

    cv.addEventListener("dblclick", (e) => {
      const p = pos(e);
      const n = this.hit(p.x, p.y);
      if (n && this.opts.onExpand) this.opts.onExpand(n.key);
    });

    cv.addEventListener("keydown", (e) => {
      if (e.key === "+" || e.key === "=") this.zoomBy(1.15);
      else if (e.key === "-") this.zoomBy(0.87);
      else if (e.key === "0") this.resetView();
    });

    if (window.ResizeObserver) {
      this._ro = new ResizeObserver(() => this.resize());
      this._ro.observe(cv.parentElement);
    }
    window.addEventListener("resize", () => this.resize());
  }

  destroy() {
    this.stop();
    if (this._ro) this._ro.disconnect();
  }
}
/* ---------------- 控制器：搜索、种子、侧栏 ---------------- */
class Flow {
  constructor(opts) {
    this.records = opts.records;
    this.onOpen = opts.onOpen || function () {};
    this.root = document.getElementById("flow");
    this.stage = this.root.querySelector(".flow-stage");
    this.canvas = this.root.querySelector("#flow-canvas");
    this.panel = this.root.querySelector("#flow-panel");
    this.tip = this.root.querySelector("#flow-tip");
    this.statsEl = this.root.querySelector("#flow-stats");
    this.input = this.root.querySelector("#flow-q");
    this.results = this.root.querySelector("#flow-results");
    this.seedsEl = this.root.querySelector("#flow-seeds");
    this.clearBtn = this.root.querySelector("#flow-clear");
    this.ready = false;
    this.selIndex = -1;
    this.hits = [];
    this.view = null;
    this.model = null;
    this.cursor = new Map();
  }

  async init() {
    if (this.ready) return;
    this.ready = true;
    const [repsJson, rel] = await Promise.all([
      Promise.resolve(__DATA_LOADER).then(function (m) { return m.loadRepresentatives(); }),
      Promise.resolve(__DATA_LOADER).then(function (m) { return m.loadRelations(); })
    ]);
    this.model = new GraphModel(this.records, repsJson.records || [], rel);

    this.view = new FlowView(this.canvas, {
      onSelect: (key) => this.select(key),
      onHover: (node, p) => this.hover(node, p),
      onExpand: (key) => this.recenter(key)
    });

    this.renderSeeds();
    this.bindSearch();
    this.root.querySelectorAll("[data-flow-zoom]").forEach((b) => {
      b.addEventListener("click", () => {
        const act = b.getAttribute("data-flow-zoom");
        if (act === "in") this.view.zoomBy(1.18);
        else if (act === "out") this.view.zoomBy(0.85);
        else this.view.resetView();
      });
    });

    const seed = this.model.seedKey();
    this.apply(this.model.neighborhood(seed), seed, false);
  }

  apply(data, centerKey, animate) {
    this.cursor.set(centerKey, 0);
    this.view.setData(data, centerKey);
    this.updateStats();
    // 手机上侧栏是全屏盖住画布的，默认不弹，先让人看到星图
    if (window.innerWidth > 900) {
      const n = this.model.node(centerKey);
      if (n) this.select(centerKey, true);
    } else {
      this.closePanel();
      this.view.selected = null;
      this.view.draw();
    }
  }

  updateStats() {
    const v = this.view;
    if (!v) return;
    const nodes = v.nodes.length, links = v.links.length;
    this.statsEl.innerHTML = "当前局部 <b>" + nodes + "</b> 个节点 · <b>" + links + "</b> 条边" +
      (nodes >= 200 ? "<br>已达展示上限，用搜索继续走" : "");
  }

  /* ---------- 搜索 ---------- */
  bindSearch() {
    const input = this.input;
    let timer = 0;
    input.addEventListener("input", () => {
      clearTimeout(timer);
      const q = input.value;
      this.clearBtn.hidden = !q;
      timer = setTimeout(() => this.search(q), 160);
    });
    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") { e.preventDefault(); this.moveHit(1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); this.moveHit(-1); }
      else if (e.key === "Enter") {
        e.preventDefault();
        const item = this.hits[this.selIndex] || this.hits[0];
        if (item) this.pick(item);
      } else if (e.key === "Escape") {
        this.closeResults();
      }
    });
    this.clearBtn.addEventListener("click", () => {
      input.value = "";
      this.clearBtn.hidden = true;
      this.closeResults();
      this.clearHighlight();
      input.focus();
    });
    document.addEventListener("click", (e) => {
      if (!this.root.querySelector(".flow-search").contains(e.target)) this.closeResults();
    });
  }

  search(q) {
    const s = String(q || "").trim();
    if (!s) { this.closeResults(); return; }
    this.hits = this.model.search(s, 8);
    this.selIndex = this.hits.length ? 0 : -1;
    if (!this.hits.length) {
      this.results.hidden = false;
      this.results.innerHTML = '<li class="fr-empty">没有匹配的项目或传承人。可试试「昆曲」「苗族古歌」「王」。</li>';
      return;
    }
    this.results.hidden = false;
    this.results.innerHTML = this.hits.map((h, i) => {
      const kind = h.kind === "project" ? "项目" : "传承人";
      return '<li data-i="' + i + '" class="' + (i === this.selIndex ? "is-active" : "") + '" role="option">' +
        '<span class="fr-kind">' + kind + "</span>" +
        '<span class="fr-name">' + esc__graph_model(h.name) + "</span>" +
        '<span class="fr-meta">' + esc__graph_model(h.meta || "") + "</span>" +
        "</li>";
    }).join("");
    this.results.querySelectorAll("li[data-i]").forEach((li) => {
      li.addEventListener("click", () => this.pick(this.hits[Number(li.getAttribute("data-i"))]));
    });
  }

  moveHit(delta) {
    if (!this.hits.length) return;
    this.selIndex = (this.selIndex + delta + this.hits.length) % this.hits.length;
    this.results.querySelectorAll("li[data-i]").forEach((li) => {
      li.classList.toggle("is-active", Number(li.getAttribute("data-i")) === this.selIndex);
    });
  }

  closeResults() {
    this.results.hidden = true;
    this.results.innerHTML = "";
    this.selIndex = -1;
  }

  pick(hit) {
    const key = (hit.kind === "project" ? "p:" : "r:") + hit.id;
    this.closeResults();
    this.input.value = hit.name;
    this.clearBtn.hidden = false;
    this.focusKey(key);
    this.input.blur();
  }

  clearHighlight() {
    if (this.view) { this.view.highlightKey = null; this.view.selected = null; this.view.draw(); }
    this.closePanel();
  }

  /* ---------- 聚焦 / 展开 ---------- */
  focusKey(key) {
    if (!key) return;
    const exist = this.view.has(key);
    if (exist) {
      this.view.centerOn(key);
      this.view.selected = key;
      this.view.draw();
      this.select(key, true);
      return;
    }
    const data = this.model.neighborhood(key);
    if (!data.nodes.length) return;
    this.apply(data, key, true);
    this.view.centerOn(key, true);
  }

  /* 双击节点：以它为新的圆心，重铺一圈（原图不删数据，只是换个视角） */
  recenter(key) {
    const data = this.model.neighborhood(key);
    if (!data.nodes.length) return;
    this.cursor.clear();
    this.apply(data, key, true);
    // 以传承人为圆心时，顺带把他/她项目的下一圈接上，免得只剩两个点
    if (key.indexOf("r:") === 0) {
      data.nodes.forEach((n) => {
        if (n.kind !== "project") return;
        this.view.addNodes(this.model.neighborhood(n.key), n.key);
        this.cursor.set(n.key, 10);
      });
    }
    this.view.centerOn(key, true);
    this.updateStats();
    const n = this.view.byKey.get(key);
    if (n) this.toast("圆心换成「" + (n.tag && n.kind === "relproj" ? n.tag : n.label) + "」");
  }

  expand(key) {
    const off = (this.cursor.get(key) || 0) + 10;
    const data = this.model.neighborhood(key, off);
    const added = this.view.addNodes(data, key);
    this.updateStats();
    if (added) {
      this.cursor.set(key, off);
      this.select(key, true);
      this.toast("又接上 " + added + " 个");
    } else if (data.more) {
      this.toast("这一圈没有更多可以接的了");
    } else {
      this.toast("这一处的直接关联已经都在图上了");
    }
  }

  select(key, silent) {
    const n = this.view.byKey.get(key);
    if (!n) return;
    this.view.selected = key;
    this.view.highlightKey = key;
    this.view.draw();
    this.renderPanel(n);
    if (!silent) this.view.centerOn(key);
  }

  /* ---------- 侧栏 ---------- */
  renderPanel(n) {
    const model = this.model;
    const rows = [];
    const actions = [];
    let kicker = "", name = n.label, sub = n.sub || "";

    if (n.kind === "project" || n.kind === "relproj") {
      const p = model.pById.get(n.id) || {};
      kicker = n.kind === "relproj" ? "RELATED PROJECT · 相关项目" : "PROJECT · 非遗项目";
      rows.push(["项目编号", p.code || "—"]);
      rows.push(["类别", p.category || "—"]);
      rows.push(["批次", (p.batchName || "—") + (p.year ? "（" + p.year + "）" : "")]);
      rows.push(["申报地区", p.declareArea || "—"]);
      rows.push(["保护单位", p.protectionUnit || "—"]);
      const reps = (model.pReps.get(n.id) || []).length;
      const rels = (model.pRelated.get(n.id) || []).length;
      rows.push(["关联", reps + " 位传承人 · " + rels + " 条相关项目"]);
      actions.push('<button class="fp-btn is-primary" data-act="open" data-kind="project" data-id="' + n.id + '">打开卷宗</button>');
    } else if (n.kind === "rep") {
      const r = model.rById.get(n.id) || {};
      kicker = "INHERITOR · 代表性传承人";
      rows.push(["性别", r.sex || "—"]);
      rows.push(["民族", r.nation || "—"]);
      rows.push(["出生", r.birthRaw || "—"]);
      rows.push(["类别", r.category || "—"]);
      rows.push(["项目", r.projectName || "—"]);
      rows.push(["申报地区", r.declareArea || "—"]);
      const amb = (model.rel.ambiguities || []).find(function (a) { return String(a.repId) === String(n.id); });
      if (amb) {
        rows.push(["核验", "待核验"]);
      }
      actions.push('<button class="fp-btn is-primary" data-act="open" data-kind="rep" data-id="' + n.id + '">打开卷宗</button>');
    } else {
      const u = model.uById.get(n.id) || {};
      kicker = "PROTECTION UNIT · 保护单位";
      const ids = (u.projectIds || []);
      rows.push(["名下项目", ids.length + " 个项目记录"]);
      rows.push(["说明", "原始数据只有单位名称，无简介、地址"]);
    }

    const relList = this.relationList(n);

    const wide = window.innerWidth > 900;
    this.view.setPad(wide ? 320 : 0);
    this.view.setPadBottom(0);
    this.stage.classList.toggle("has-panel", !wide);
    this.panel.hidden = false;
    this.panel.innerHTML =
      '<button class="fp-close" data-act="close" aria-label="关闭侧栏">×</button>' +
      '<p class="fp-kind">' + kicker + "</p>" +
      '<h3 class="fp-name">' + esc__graph_model(name) + "</h3>" +
      '<p class="fp-sub">' + esc__graph_model(sub) + "</p>" +
      '<dl class="fp-rows">' + rows.map(function (r) {
        return '<div class="fp-row"><dt>' + r[0] + "</dt><dd>" + esc__graph_model(r[1]) + "</dd></div>";
      }).join("") + "</dl>" +
      (relList.length ? '<ul class="fp-rel">' + relList.join("") + "</ul>" : "") +
      (actions.length ? '<div class="fp-actions">' + actions.join("") + "</div>" : "") +
      '<p class="fp-note">点节点看档案，双击节点可重铺一圈。拖动可摆位，滚轮缩放。</p>';

    this.view.centerOn(n.key);

    this.panel.querySelectorAll("[data-act]").forEach((b) => {
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        const act = b.getAttribute("data-act");
        if (act === "close") this.closePanel();
        else if (act === "expand") this.expand(b.getAttribute("data-key"));
        else if (act === "open") {
          const kind = b.getAttribute("data-kind");
          const id = b.getAttribute("data-id");
          this.onOpen(kind, id);
        } else if (act === "goto") {
          this.focusKey(b.getAttribute("data-key"));
        }
      });
    });
  }

  relationList(n) {
    const model = this.model;
    const items = [];
    const push = (key, type, label) => {
      items.push('<li data-act="goto" data-key="' + key + '"><span class="fr-type">' + type +
        '</span><span class="fr-name">' + esc__graph_model(label) + "</span></li>");
    };
    if (n.kind === "project" || n.kind === "relproj") {
      const u = model.pUnit.get(n.id);
      if (u) {
        const unit = model.uById.get(u);
        push("u:" + u, "保护单位", unit ? unit.name : u);
      }
      (model.pReps.get(n.id) || []).slice(0, 10).forEach(function (r) {
        const rep = model.rById.get(r);
        push("r:" + r, "传承人", rep ? rep.name : r);
      });
      (model.pRelated.get(n.id) || []).slice(0, 10).forEach(function (q) {
        const p = model.pById.get(q);
        push("p:" + q, "相关项目", p ? p.name + (p.declareArea ? "（" + p.declareArea + "）" : "") : q);
      });
    } else if (n.kind === "rep") {
      (model.rProjects.get(n.id) || []).slice(0, 10).forEach(function (p) {
        push("p:" + p, "项目", model.projectName(p));
      });
    } else {
      (model.uProjects.get(n.id) || []).slice(0, 10).forEach(function (p) {
        push("p:" + p, "项目", model.projectName(p));
      });
    }
    return items;
  }

  closePanel() {
    this.panel.hidden = true;
    this.panel.innerHTML = "";
    if (this.view) {
      this.view.setPad(0);
      this.view.setPadBottom(0);
      this.stage.classList.remove("has-panel");
      this.view.selected = null;
      if (this.view.highlightKey) this.view.centerOn(this.view.highlightKey);
      this.view.draw();
    }
  }

  /* ---------- 悬停 ---------- */
  hover(node, p) {
    if (!node) { this.tip.hidden = true; return; }
    const kind = (KIND_META[node.kind] || KIND_META.project).label;
    const rel = this.relationList(node).length;
    this.tip.innerHTML = '<div class="ft-name">' + esc__graph_model(node.label) + "</div>" +
      '<div class="ft-meta">' + kind + (node.sub ? " · " + esc__graph_model(node.sub) : "") + "</div>" +
      (rel ? '<div class="ft-meta">' + rel + " 条真实关联</div>" : "") +
      '<div class="ft-hint">单击右侧查看概况，再双击进入文脉图示</div>';
    this.tip.hidden = false;
    const box = this.stage.getBoundingClientRect();
    const x = Math.min(box.width - 250, Math.max(8, p.x + 14));
    const y = Math.min(box.height - 90, Math.max(8, p.y + 12));
    this.tip.style.left = x + "px";
    this.tip.style.top = y + "px";
  }

  /* ---------- 种子 ---------- */
  renderSeeds() {
    const seeds = this.model.seeds(6);
    if (!seeds.length) return;
    this.seedsEl.innerHTML = '<span class="flow-chips-label">从一处开始</span>' +
      seeds.map(function (s) {
        return '<button class="chip-seed" type="button" data-key="' + s.key + '" title="' + esc__graph_model(s.name) + '">' + esc__graph_model(s.short || s.name) + "</button>";
      }).join("");
    this.seedsEl.querySelectorAll(".chip-seed").forEach((b) => {
      b.addEventListener("click", () => {
        const key = b.getAttribute("data-key");
        const data = this.model.neighborhood(key);
        this.apply(data, key, true);
        this.input.value = "";
        this.clearBtn.hidden = true;
      });
    });
  }

  toast(msg) {
    const t = document.getElementById("toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("is-on");
    clearTimeout(this._tt);
    this._tt = setTimeout(function () { t.classList.remove("is-on"); }, 1800);
  }
}


/* ===== catalog.js ===== */
/**
 * 名录：项目 / 传承人 / 项目—传承人 / 项目—相关项目 四个视图。
 * 全部字段取自本地 JSON，缺字段写「—」；搜索与分页都在本地完成，file:// 可用。
 */



const PAGE = 40;

function esc__catalog(s) {
  return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
  });
}

function val(v) {
  return v == null || v === "" ? "—" : v;
}

function catName(r) {
  const hit = CATEGORIES.find(function (c) { return c.key === r.categoryKey; }) ||
    CATEGORIES.find(function (c) { return c.name === r.category; });
  return hit ? hit.name : (r.category || "");
}

function projCell(r) {
  if (!r) return "—";
  const key = catKeyOf(r);
  const icon = key ? '<img class="ct-icon" src="' + iconSrc(key) + '" alt="" loading="lazy" decoding="async" draggable="false">' : "";
  const name = '<button type="button" class="ct-link" data-open="#/project/' + esc__catalog(String(r.id)) + '">' +
    esc__catalog(val(r.name)) + "</button>";
  return '<span class="ct-proj">' + icon + name + "</span>";
}

function catEnvText(e) {
  if (!e) return '<span class="ct-env ct-env-empty">—</span>';
  const l1 = [];
  if (e.elev != null) l1.push(fmtNum(Math.round(e.elev)) + "m");
  if (e.pft_group && PFT_BY_KEY[e.pft_group]) l1.push(PFT_BY_KEY[e.pft_group].name);
  const l2 = [];
  if (e.tavg != null) l2.push(Number(e.tavg).toFixed(1) + "℃");
  if (e.prec != null) l2.push(fmtNum(Math.round(e.prec)) + "mm");
  return '<span class="ct-env">' + esc__catalog(l1.join(" · ")) +
    (l2.length ? "<br>" + esc__catalog(l2.join(" · ")) : "") + "</span>";
}

const VIEWS = {
  projects: {
    heads: ["名称", "编号", "类别", "批次", "类型", "申报地区", "所在地", "保护单位", "环境", "精度"],
    widths: ["15%", "5%", "8%", "10%", "7%", "15%", "12%", "13%", "10%", "5%"],
  },
  reps: {
    heads: ["", "姓名", "序号", "性别", "出生", "民族", "类别", "项目", "申报地区", "公布时间"],
    widths: ["34px", "12%", "9%", "6%", "10%", "8%", "10%", "16%", "16%", "12%"],
  },
  projectRep: {
    heads: ["项目", "编号", "传承人", "序号", "民族", "关联依据"],
    widths: ["30%", "9%", "14%", "9%", "9%", "26%"],
  },
  projectProject: {
    heads: ["项目 A", "编号", "项目 B", "编号"],
    widths: ["40%", "10%", "40%", "10%"],
  },
};

class Catalog {
  constructor(opts) {
    this.records = opts.records || [];
    this.onOpen = opts.onOpen || function () {};
    this.env = opts.env || null;
    this.explore = opts.explore || null;
    this.byId = new Map(this.records.map(function (r) { return [r.id, r]; }));
    this.el = document.getElementById("tabs-catalog");
    this.root = document.getElementById("catalog");
    this.headEl = document.getElementById("catalog-thead");
    this.bodyEl = document.getElementById("catalog-tbody");
    this.pagerEl = document.getElementById("catalog-pager");
    this.countEl = document.getElementById("catalog-count");
    this.qEl = document.getElementById("catalog-q");
    this.catEl = document.getElementById("catalog-cat");
    this.provEl = document.getElementById("catalog-prov");
    this.toggleEl = document.getElementById("catalog-filter-toggle");
    this.advEl = document.getElementById("catalog-advanced");
    this.filterCountEl = document.getElementById("catalog-filter-count");
    this.clearEl = document.getElementById("catalog-clear");
    this.resetEl = document.getElementById("catalog-reset");
    this.vegChips = Array.prototype.slice.call(this.root ? this.root.querySelectorAll("#catalog-veg-chips .f-chip") : []);
    this.scrollEl = this.root ? this.root.querySelector(".catalog-scroll") : null;
    this.envInputs = {
      elev: [document.getElementById("catalog-elev-min"), document.getElementById("catalog-elev-max")],
      temp: [document.getElementById("catalog-temp-min"), document.getElementById("catalog-temp-max")],
      precip: [document.getElementById("catalog-precip-min"), document.getElementById("catalog-precip-max")],
    };
    this.view = "projects";
    this.page = 1;
    this.q = "";
    this.cat = "";
    this.prov = "";
    this.elev = [-200, 7000];
    this.temp = [-20, 30];
    this.precip = [0, 3000];
    this.pft = { forest: true, shrub: true, grass: true, crop: true, other: true };
    this.reps = null;
    this.rel = null;
    this.rows = [];
    this._repMap = new Map();
    this._loading = null;
  }

  init() {
    if (!this.root) return;
    const self = this;
    this._fillSelects();
    const bounds = { elev: [-200, 7000], temp: [-20, 30], precip: [0, 3000] };
    this.root.querySelectorAll(".ctab").forEach(function (btn) {
      btn.addEventListener("click", function () {
        self.view = btn.getAttribute("data-cat");
        self.page = 1;
        self.root.querySelectorAll(".ctab").forEach(function (b) {
          const on = b === btn;
          b.classList.toggle("is-active", on);
          b.setAttribute("aria-selected", on ? "true" : "false");
        });
        self.render();
      });
    });
    this.qEl.addEventListener("input", function () {
      self.q = self.qEl.value.trim().toLowerCase();
      self.page = 1;
      self.render();
    });
    if (this.catEl) this.catEl.addEventListener("change", function () {
      self.cat = self.catEl.value;
      self.page = 1;
      self.render();
    });
    if (this.provEl) this.provEl.addEventListener("change", function () {
      self.prov = self.provEl.value;
      self.page = 1;
      self.render();
    });
    if (this.toggleEl && this.advEl) this.toggleEl.addEventListener("click", function () {
      const open = self.advEl.hidden;
      self.advEl.hidden = !open;
      self.toggleEl.setAttribute("aria-expanded", open ? "true" : "false");
    });
    ["elev", "temp", "precip"].forEach(function (key) {
      const pair = self.envInputs[key] || [];
      const minEl = pair[0], maxEl = pair[1];
      if (!minEl || !maxEl) return;
      const lo0 = bounds[key][0], hi0 = bounds[key][1];
      const apply = function () {
        let lo = parseFloat(minEl.value), hi = parseFloat(maxEl.value);
        if (!Number.isFinite(lo)) lo = lo0;
        if (!Number.isFinite(hi)) hi = hi0;
        lo = clamp(lo, lo0, hi0);
        hi = clamp(hi, lo0, hi0);
        if (lo > hi) {
          if (document.activeElement === minEl) lo = hi;
          else hi = lo;
        }
        minEl.value = String(lo);
        maxEl.value = String(hi);
        self[key] = [lo, hi];
        self.page = 1;
        self.render();
      };
      [minEl, maxEl].forEach(function (el) {
        el.addEventListener("change", apply);
        el.addEventListener("keydown", function (e) {
          if (e.key === "Enter") { e.preventDefault(); apply(); }
        });
      });
    });
    (this.vegChips || []).forEach(function (btn) {
      btn.addEventListener("click", function () {
        const key = btn.getAttribute("data-pft");
        if (!key) return;
        self.pft[key] = !self.pft[key];
        btn.classList.toggle("is-on", self.pft[key]);
        btn.setAttribute("aria-pressed", self.pft[key] ? "true" : "false");
        self.page = 1;
        self.render();
      });
    });
    if (this.clearEl) this.clearEl.addEventListener("click", function () { self.clearFilters(); });
    if (this.resetEl) this.resetEl.addEventListener("click", function () { self.resetEnvFilters(); });
    this.bodyEl.addEventListener("click", function (ev) {
      const open = ev.target.closest("[data-open]");
      if (open) {
        location.hash = open.getAttribute("data-open");
        return;
      }
      const tr = ev.target.closest("tr[data-go]");
      if (tr) self._locateRow(tr);
    });
    this.bodyEl.addEventListener("keydown", function (ev) {
      if (ev.key !== "Enter" && ev.key !== " ") return;
      if (ev.target.closest("[data-open]")) return;
      const tr = ev.target.closest("tr[data-go]");
      if (tr) {
        ev.preventDefault();
        self._locateRow(tr);
      }
    });
    this.pagerEl.addEventListener("click", function (ev) {
      if (ev.target.closest("[data-page-jump]")) {
        self._jumpFromInput();
        return;
      }
      const b = ev.target.closest("[data-page]");
      if (!b) return;
      self.page = Number(b.getAttribute("data-page"));
      self.render();
      if (self.scrollEl) self.scrollEl.scrollIntoView({ block: "start", behavior: "smooth" });
    });
    this.pagerEl.addEventListener("keydown", function (ev) {
      if (ev.key !== "Enter" || !ev.target.classList.contains("pg-input")) return;
      ev.preventDefault();
      self._jumpFromInput();
    });
    this.pagerEl.addEventListener("input", function (ev) {
      if (!ev.target.classList.contains("pg-input")) return;
      ev.target.classList.remove("is-invalid");
      ev.target.removeAttribute("aria-invalid");
    });
    this.render();
    this._watchEnv();
  }

  _fillSelects() {
    const self = this;
    if (this.catEl) {
      CATEGORIES.forEach(function (cat) {
        const opt = document.createElement("option");
        opt.value = cat.key;
        opt.textContent = cat.name;
        self.catEl.appendChild(opt);
      });
    }
    if (this.provEl) {
      const seen = {};
      const provs = [];
      this.records.forEach(function (r) {
        if (r.province && !seen[r.province]) {
          seen[r.province] = 1;
          provs.push(r.province);
        }
      });
      provs.sort(function (a, b) { return a.localeCompare(b, "zh-Hans-CN"); });
      provs.forEach(function (name) {
        const opt = document.createElement("option");
        opt.value = name;
        opt.textContent = name;
        self.provEl.appendChild(opt);
      });
    }
  }

  _watchEnv() {
    if (!this.env || typeof this.env.ensure !== "function") return;
    const self = this;
    Promise.resolve(this.env.ensure()).then(function () {
      self.render();
    }).catch(function () {});
  }

  clearFilters() {
    this.q = "";
    this.cat = "";
    this.prov = "";
    if (this.qEl) this.qEl.value = "";
    if (this.catEl) this.catEl.value = "";
    if (this.provEl) this.provEl.value = "";
    this.resetEnvFilters(false);
    this.render();
  }

  resetEnvFilters(rerender) {
    const self = this;
    this.elev = [-200, 7000];
    this.temp = [-20, 30];
    this.precip = [0, 3000];
    this.pft = { forest: true, shrub: true, grass: true, crop: true, other: true };
    const defaults = { elev: [-200, 7000], temp: [-20, 30], precip: [0, 3000] };
    ["elev", "temp", "precip"].forEach(function (key) {
      const pair = self.envInputs[key] || [];
      if (pair[0]) pair[0].value = String(defaults[key][0]);
      if (pair[1]) pair[1].value = String(defaults[key][1]);
    });
    (this.vegChips || []).forEach(function (btn) {
      const key = btn.getAttribute("data-pft");
      const on = !!self.pft[key];
      btn.classList.toggle("is-on", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
    this.page = 1;
    if (rerender !== false) this.render();
  }

  _envConds() {
    const out = [];
    if (this.elev[0] > -200 || this.elev[1] < 7000) out.push("海拔");
    if (this.temp[0] > -20 || this.temp[1] < 30) out.push("气温");
    if (this.precip[0] > 0 || this.precip[1] < 3000) out.push("降水");
    if (!PFT_GROUPS.every(function (g) { return this.pft[g.key]; }, this)) out.push("植被");
    return out;
  }

  _envActive() {
    return this.elev[0] > -200 || this.elev[1] < 7000 ||
      this.temp[0] > -20 || this.temp[1] < 30 ||
      this.precip[0] > 0 || this.precip[1] < 3000 ||
      !PFT_GROUPS.every(function (g) { return this.pft[g.key]; }, this);
  }

  _matchEnv(pid) {
    if (!this.env || !this.env.envById || pid == null || pid === "") return true;
    if (!this._envActive()) return true;
    const e = this.env.envById.get(String(pid));
    if (!e) return false;
    if (e.elev == null || e.pft_group == null || e.tavg == null || e.prec == null) return false;
    if (e.elev < this.elev[0] || e.elev > this.elev[1]) return false;
    if (e.tavg < this.temp[0] || e.tavg > this.temp[1]) return false;
    if (e.prec < this.precip[0] || e.prec > this.precip[1]) return false;
    if (!this.pft[e.pft_group]) return false;
    return true;
  }

  _locateRow(tr) {
    const pid = tr.getAttribute("data-pid");
    const rid = tr.getAttribute("data-rid");
    const go = tr.getAttribute("data-go");
    const rec = pid ? this.byId.get(String(pid)) : null;
    if (!rec) {
      if (go) location.hash = go;
      return;
    }
    const rep = this.view === "reps" && rid && this._repMap ? this._repMap.get(String(rid)) : null;
    const h = window.__heritage;
    const reveal = window.__heritageReveal;
    if (typeof reveal === "function" && h) {
      try {
        reveal(h, rec, rep);
        return;
      } catch (err) {}
    }
    const ex = (h && h.explore) || this.explore;
    if (ex && typeof ex.selectRecord === "function") {
      ex.selectRecord(String(rec.id), true);
      return;
    }
    if (go) location.hash = go;
  }

  _need() {
    if (this.view === "projects") return Promise.resolve();
    if (this.view === "reps" && this.reps) return Promise.resolve();
    if (this.view === "reps" && this._loading === "reps") return this._loadingP;
    if (this.rel && this.reps) return Promise.resolve();
    if (this._loading === "all") return this._loadingP;
    this._loading = this.view === "reps" ? "reps" : "all";
    this._loadingP = Promise.all([
      this.reps ? Promise.resolve({ records: this.reps }) : loadRepresentatives(),
      this.rel ? Promise.resolve(this.rel) : loadRelations(),
    ]).then(function (res) {
      this.reps = (res[0] && res[0].records) || [];
      this.rel = res[1] || {};
      this._repMap = new Map(this.reps.map(function (r) { return [r.id, r]; }));
      this._loading = null;
    }.bind(this)).catch(function (err) {
      this._loading = null;
      throw err;
    }.bind(this));
    return this._loadingP;
  }

  _build() {
    const self = this;
    const q = this.q;
    let rows = [];
    if (this.view === "projects") {
      rows = this.records.map(function (r) {
        const loc = r.location || {};
        const place = [r.province, r.prefecture].filter(Boolean).join(" · ");
        const envRow = self.env && self.env.envById ? self.env.envById.get(String(r.id)) : null;
        return {
          cells: [
            projCell(r),
            esc__catalog(val(r.code)),
            esc__catalog(val(catName(r))),
            esc__catalog(val(r.batchName) + (r.year ? " " + r.year : "")),
            esc__catalog(val(r.recordType)),
            esc__catalog(val(r.declareArea)),
            esc__catalog(val(place)),
            esc__catalog(val(r.protectionUnit)),
            catEnvText(envRow),
            esc__catalog(LEVEL_LABEL[loc.level] || "未定位"),
          ],
          go: "#/project/" + r.id,
          pid: r.id,
          rid: "",
          catKey: catKeyOf(r),
          provKey: r.province || "",
          hay: [r.name, r.code, r.category, r.batchName, r.recordType, r.declareArea, place, r.protectionUnit, LEVEL_LABEL[loc.level] || ""].join(" ").toLowerCase(),
        };
      });
    } else if (this.view === "reps") {
      rows = this.reps.map(function (r) {
        const pids = (r.projectIds || []).map(String);
        const p = pids.length ? self.byId.get(pids[0]) : null;
        const catHit = CATEGORIES.find(function (c) { return c.name === r.category || c.key === r.categoryKey; });
        const catKey = catHit ? catHit.key : (p ? catKeyOf(p) : "");
        return {
          cells: [
            '<span class="ct-avatar" style="' + avatarStyle(r.id) + '">' + esc__catalog(avatarInitial(r.name)) + "</span>",
            '<button type="button" class="ct-link" data-open="#/rep/' + esc__catalog(String(r.id)) + '">' +
              esc__catalog(val(r.name)) + "</button>",
            esc__catalog(val(r.seq)),
            esc__catalog(val(r.sex)),
            esc__catalog(val(r.birthRaw)),
            esc__catalog(val(r.nation)),
            esc__catalog(val(r.category)),
            esc__catalog(val(r.projectName)),
            esc__catalog(val(r.declareArea)),
            esc__catalog(batchRawText(r.batchRaw)),
          ],
          go: "#/rep/" + r.id,
          pid: p ? p.id : "",
          rid: r.id,
          catKey: catKey,
          provKey: [r.declareArea, p && p.province, p && p.declareArea].filter(Boolean).join(" "),
          hay: [r.name, r.seq, r.sex, r.birthRaw, r.nation, r.category, r.projectName, r.declareArea, batchRawText(r.batchRaw)].join(" ").toLowerCase(),
        };
      });
    } else if (this.view === "projectRep") {
      const list = (this.rel && this.rel.projectRep) || [];
      rows = list.map(function (e) {
        const p = self.byId.get(String(e.p));
        const r = self._repMap.get(String(e.r));
        const pn = p ? p.name : "—";
        const rn = r ? r.name : "—";
        const catHit = r ? CATEGORIES.find(function (c) { return c.name === r.category; }) : null;
        return {
          cells: [
            projCell(p),
            esc__catalog(p ? val(p.code) : "—"),
            r ? '<button type="button" class="ct-link" data-open="#/rep/' + esc__catalog(String(r.id)) + '">' +
              esc__catalog(rn) + "</button>" : "—",
            esc__catalog(r ? val(r.seq) : "—"),
            esc__catalog(r ? val(r.nation) : "—"),
            esc__catalog({ declared: "申报编号", exact_fields: "字段精确匹配" }[e.via] || val(e.via)),
          ],
          go: p ? "#/project/" + p.id : (r ? "#/rep/" + r.id : ""),
          pid: p ? p.id : "",
          rid: r ? r.id : "",
          catKey: p ? catKeyOf(p) : (catHit ? catHit.key : ""),
          provKey: [p && p.province, r && r.declareArea].filter(Boolean).join(" "),
          hay: [pn, p ? p.code : "", rn, r ? r.seq : "", r ? r.nation : "", e.via].join(" ").toLowerCase(),
        };
      });
    } else {
      const list = (this.rel && this.rel.projectProject) || [];
      const seen = new Set();
      list.forEach(function (e) {
        const key = String(e.a) + "|" + String(e.b);
        if (seen.has(key)) return;
        seen.add(key);
        const a = self.byId.get(String(e.a));
        const b = self.byId.get(String(e.b));
        if (!a || !b) return;
        rows.push({
          cells: [
            projCell(a),
            esc__catalog(val(a.code)),
            projCell(b),
            esc__catalog(val(b.code)),
          ],
          go: "#/project/" + b.id,
          pid: b.id,
          rid: "",
          catKey: catKeyOf(b),
          provKey: b.province || "",
          hay: [a.name, a.code, b.name, b.code, e.code || ""].join(" ").toLowerCase(),
        });
      });
    }
    const cat = this.cat;
    const prov = this.prov;
    this.rows = rows.filter(function (row) {
      if (q && row.hay.indexOf(q) < 0) return false;
      if (cat && row.catKey !== cat) return false;
      if (prov && (!row.provKey || row.provKey.indexOf(prov) < 0)) return false;
      if (!self._matchEnv(row.pid)) return false;
      return true;
    });
  }

  render() {
    const heads = VIEWS[this.view].heads;
    const widths = VIEWS[this.view].widths;
    this.headEl.innerHTML = "<tr>" + heads.map(function (h, i) {
      return '<th style="width:' + widths[i] + '">' + h + "</th>";
    }).join("") + "</tr>";

    const ready = this.view === "projects" || (this.view === "reps" ? this.reps : (this.reps && this.rel));
    if (!ready) {
      this.countEl.textContent = "读取中…";
      this.bodyEl.innerHTML = '<tr><td class="ct-empty" colspan="' + heads.length + '">—</td></tr>';
      this.pagerEl.innerHTML = "";
      this._need().then(function () { this.render(); }.bind(this)).catch(function () {
        this.bodyEl.innerHTML = '<tr><td class="ct-empty" colspan="' + heads.length + '">—</td></tr>';
      }.bind(this));
      return;
    }

    this._build();
    const total = this.rows.length;
    const pages = Math.max(1, Math.ceil(total / PAGE));
    if (this.page > pages) this.page = pages;
    const slice = this.rows.slice((this.page - 1) * PAGE, this.page * PAGE);
    this.countEl.textContent = total.toLocaleString("en-US") + " 条";
    if (this.filterCountEl) {
      const n = this._envConds().length;
      this.filterCountEl.textContent = n ? n + " 项条件" : "全部";
    }
    this.bodyEl.innerHTML = slice.length
      ? slice.map(function (r) {
          return '<tr' + (r.go ? ' data-go="' + r.go + '" tabindex="0"' : "") +
            ' data-pid="' + esc__catalog(r.pid == null ? "" : String(r.pid)) + '"' +
            ' data-rid="' + esc__catalog(r.rid == null ? "" : String(r.rid)) + '">' +
            r.cells.map(function (c) { return "<td>" + c + "</td>"; }).join("") + "</tr>";
        }).join("")
      : '<tr><td class="ct-empty" colspan="' + heads.length + '">没有符合当前条件的记录</td></tr>';

    if (pages <= 1) {
      this.pagerEl.innerHTML = "";
    } else {
      const nums = [];
      const from = Math.max(1, this.page - 2);
      const to = Math.min(pages, from + 4);
      for (let i = from; i <= to; i++) {
        nums.push('<button type="button" class="pg' + (i === this.page ? " is-on" : "") + '" data-page="' + i + '">' + i + "</button>");
      }
      this.pagerEl.innerHTML =
        '<button type="button" class="pg" data-page="' + Math.max(1, this.page - 1) + '"' + (this.page === 1 ? " disabled" : "") + ">上一页</button>" +
        nums.join("") +
        '<button type="button" class="pg" data-page="' + Math.min(pages, this.page + 1) + '"' + (this.page === pages ? " disabled" : "") + ">下一页</button>" +
        '<span class="pg-jump">' +
          '<label for="catalog-page-input">跳至</label>' +
          '<input class="pg-input" id="catalog-page-input" type="number" inputmode="numeric" min="1" max="' + pages + '" step="1" placeholder="页码" aria-label="输入要跳转的页码">' +
          '<span>页</span>' +
          '<button type="button" class="pg pg-jump-btn" data-page-jump>跳转</button>' +
        '</span>' +
        '<span class="pg-info">' + this.page + " / " + pages + "</span>";
    }
  }

  _jumpFromInput() {
    const input = this.pagerEl.querySelector(".pg-input");
    if (!input) return;
    const pages = Math.max(1, Math.ceil(this.rows.length / PAGE));
    const raw = input.value.trim();
    const n = Number(raw);
    if (!raw || !Number.isFinite(n) || Math.floor(n) !== n) {
      input.classList.add("is-invalid");
      input.setAttribute("aria-invalid", "true");
      input.focus();
      return;
    }
    this.page = Math.max(1, Math.min(pages, n));
    this.render();
    if (this.scrollEl) this.scrollEl.scrollIntoView({ block: "start", behavior: "smooth" });
  }
}




/* ===== env-analysis.js ===== */
/**
 * 环境与空间统计图层。
 * 所有栅格、KDE、Kulldorff 都在构建期完成；这里只读取 data/env/env-data.js，
 * 负责开关图层、组合筛选、详情剖面与第二屏发现面板。
 */
class EnvAnalysis {
  constructor(opts) {
    this.map = opts.map;
    this.detail = opts.detail;
    this.records = opts.records;
    this.geoIndex = opts.geoIndex || {};
    this.themeSwitch = opts.themeSwitch;
    this.counts = opts.counts;
    this.toggleEl = opts.toggleEl;
    this.panelEl = opts.panelEl;
    this.findingsEl = opts.findingsEl;
    this.loaded = false;
    this.loading = null;
    this.data = null;
    this.envById = new Map();
    this.clusterById = new Map();
    this.kdeById = new Map();
    this.envIndex = new Map();
    this.layers = { pref: false, pft: false, kde: false, kull: false, kdeMode: "all" };
    this.filter = { elev: [], pft: [], kde: [], cluster: false, kde4: false };
    this._bound = false;
  }

  init() {
    this._bindPanel();
    this._bindFindings();
    this._bindDetail();
    if (this.findingsEl && "IntersectionObserver" in window) {
      const self = this;
      const io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { io.disconnect(); self.ensure().catch(function () {}); }
        });
      }, { rootMargin: "500px 0px" });
      io.observe(this.findingsEl);
      this._findingsIO = io;
    }
  }

  ensure() {
    if (this.loaded) return Promise.resolve(this.data);
    if (this.loading) return this.loading;
    const self = this;
    this.loading = new Promise(function (resolve, reject) {
      if (window.__ENV_DATA) {
        self._ready(window.__ENV_DATA);
        resolve(self.data);
        return;
      }
      const s = document.createElement("script");
      s.src = "data/env/env-data.js?v=2";
      s.async = true;
      s.onload = function () {
        if (!window.__ENV_DATA) { reject(new Error("环境数据为空")); return; }
        self._ready(window.__ENV_DATA);
        resolve(self.data);
      };
      s.onerror = function () { reject(new Error("环境数据加载失败")); };
      document.head.appendChild(s);
    });
    return this.loading;
  }

  _ready(data) {
    this.data = data;
    this.loaded = true;
    const project = data.project || {};
    const county = data.county || {};
    const prefecture = data.prefecture || {};
    const kull = envFeatures(data.kull);
    this.kull = kull;
    const self = this;

    // 聚类归属：项目点落在哪个显著圆内（重叠时取 RR 最大的那个）
    this.records.forEach(function (r) {
      const loc = r.location;
      if (!loc || loc.lon == null || loc.lat == null) return;
      let best = null;
      for (let i = 0; i < kull.length; i++) {
        const c = kull[i];
        if (self._distanceKm(loc.lon, loc.lat, c.center_lng, c.center_lat) <= c.radius_km) {
          if (!best || c.rr > best.rr) best = c;
        }
      }
      if (best) self.clusterById.set(r.id, best);
    });

    // KDE 等级：从高到低找第一个包含该点的等值面
    const kdeFeats = envFeatures(data.kde).map(function (f) {
      return { level: f.level, geom: f.geometry, bbox: self._geomBBox(f.geometry) };
    }).sort(function (a, b) { return b.level - a.level; });

    this.records.forEach(function (r) {
      const e = project[r.id];
      if (!e) return;
      const loc = r.location || {};
      let lvl = 0;
      if (loc.lon != null && loc.lat != null) {
        for (let i = 0; i < kdeFeats.length; i++) {
          const k = kdeFeats[i];
          if (loc.lon < k.bbox[0] || loc.lon > k.bbox[2] || loc.lat < k.bbox[1] || loc.lat > k.bbox[3]) continue;
          if (self._pointInGeom(loc.lon, loc.lat, k.geom)) { lvl = k.level; break; }
        }
      }
      const cl = self.clusterById.get(r.id) || null;
      const entry = {
        elev: e.elev,
        elev_band: e.elev_band,
        pft_group: e.pft_group,
        pft_dominant: e.pft_dominant,
        cluster: cl ? cl.cluster_id : null,
        rr: cl ? cl.rr : null,
        kde: lvl,
        tavg: e.climate && e.climate.tavg != null ? e.climate.tavg : null,
        prec: e.climate && e.climate.prec != null ? e.climate.prec : null,
      };
      self.envById.set(r.id, entry);
      self.envIndex.set(r.id, entry);
    });

    this.map.setEnvIndex(this.envIndex);
    this._buildFilterChips();
    this._renderFindings();
    this._fillOpenCard();
    this._renderLegend();
    this._setFoot();
    this._syncUI();
  }

  _bindDetail() {
    if (this._detailBound || !this.detail) return;
    this._detailBound = true;
    const self = this;
    const orig = this.detail.open.bind(this.detail);
    this.detail.open = function (project, group, point) {
      self.closePanel();
      const out = orig(project, group, point);
      if (self.loaded) self.fillCard(project);
      else self.ensure().then(function () { self.fillCard(project); }).catch(function () {});
      return out;
    };
  }

  _bindPanel() {
    if (this._bound) return;
    this._bound = true;
    const self = this;
    const toggle = this.toggleEl;
    if (toggle) {
      toggle.addEventListener("click", function () {
        const open = self.panelEl.hidden;
        self.panelEl.hidden = !open;
        toggle.classList.toggle("is-open", open);
        toggle.setAttribute("aria-expanded", open ? "true" : "false");
        if (open) {
          if (self.detail) self.detail.closeAll();
          self.ensure().then(function () { self._syncUI(); }).catch(function () {});
        }
      });
    }
    const close = this.panelEl && this.panelEl.querySelector("#env-close");
    if (close) close.addEventListener("click", function () { self.closePanel(); });

    if (this.panelEl) {
      this.panelEl.addEventListener("change", function (e) {
        const input = e.target;
        if (input && input.dataset && input.dataset.layer) {
          const key = input.dataset.layer;
          self.layers[key] = !!input.checked;
          self.map.setAnalysis({ pref: self.layers.pref, pft: self.layers.pft, kde: self.layers.kde, kull: self.layers.kull, kdeMode: self.layers.kdeMode });
          self._renderLegend();
        }
      });
    }

    const seg = this.panelEl && this.panelEl.querySelector("#env-kde-mode");
    if (seg) {
      seg.addEventListener("click", function (e) {
        const btn = e.target.closest ? e.target.closest("button[data-mode]") : null;
        if (!btn) return;
        self.layers.kdeMode = btn.dataset.mode;
        Array.prototype.forEach.call(seg.querySelectorAll("button"), function (b) { b.classList.toggle("is-on", b === btn); });
        self.map.setAnalysis({ kdeMode: self.layers.kdeMode });
        self._renderLegend();
      });
    }

    const clear = this.panelEl && this.panelEl.querySelector("#env-clear");
    if (clear) clear.addEventListener("click", function () { self.clearFilter(); });

    if (this.panelEl) {
      this.panelEl.addEventListener("click", function (e) {
        const chip = e.target.closest ? e.target.closest(".env-chip") : null;
        if (!chip) return;
        const kind = chip.dataset.kind;
        const key = chip.dataset.key;
        if (!kind || !key) return;
        const arr = self.filter[kind];
        const i = arr.indexOf(key);
        if (i >= 0) arr.splice(i, 1);
        else arr.push(key);
        self._applyFilter();
      });
    }

    const cluster = this.panelEl && this.panelEl.querySelector("#env-cluster");
    if (cluster) cluster.addEventListener("change", function () { self.filter.cluster = cluster.checked; self._applyFilter(); });
    const kde4 = this.panelEl && this.panelEl.querySelector("#env-kde4");
    if (kde4) kde4.addEventListener("change", function () { self.filter.kde4 = kde4.checked; self._applyFilter(); });
  }

  _bindFindings() {
    if (!this.findingsEl) return;
    const self = this;
    this.findingsEl.addEventListener("click", function (e) {
      const heat = e.target.closest ? e.target.closest(".env-heat-c[data-cat]") : null;
      if (heat) {
        self._focusHeat(heat.dataset.cat, heat.dataset.band);
        return;
      }
      const krow = e.target.closest ? e.target.closest("tr[data-cluster]") : null;
      if (krow) {
        const c = (self.kull || []).filter(function (x) { return x.cluster_id === krow.dataset.cluster; })[0];
        if (c) self._focusCluster(c);
        return;
      }
      const stack = e.target.closest ? e.target.closest("[data-kde-level]") : null;
      if (stack) {
        self.filter.kde = [Number(stack.dataset.kdeLevel)];
        self.filter.kde4 = false;
        const box = self.panelEl && self.panelEl.querySelector("#env-kde4");
        if (box) box.checked = false;
        self._applyFilter();
      }
    });
  }

  closePanel() {
    if (!this.panelEl) return;
    this.panelEl.hidden = true;
    if (this.toggleEl) {
      this.toggleEl.classList.remove("is-open");
      this.toggleEl.setAttribute("aria-expanded", "false");
    }
  }

  setLayer(key, on) {
    this.layers[key] = !!on;
    this.map.setAnalysis({ pref: this.layers.pref, pft: this.layers.pft, kde: this.layers.kde, kull: this.layers.kull, kdeMode: this.layers.kdeMode });
    this._syncUI();
    this._renderLegend();
  }

  _syncUI() {
    if (!this.panelEl) return;
    const self = this;
    Array.prototype.forEach.call(this.panelEl.querySelectorAll("[data-layer]"), function (input) {
      input.checked = !!self.layers[input.dataset.layer];
    });
    Array.prototype.forEach.call(this.panelEl.querySelectorAll("#env-kde-mode button"), function (b) {
      b.classList.toggle("is-on", b.dataset.mode === self.layers.kdeMode);
    });
    const cluster = this.panelEl.querySelector("#env-cluster");
    if (cluster) cluster.checked = !!this.filter.cluster;
    const kde4 = this.panelEl.querySelector("#env-kde4");
    if (kde4) kde4.checked = !!this.filter.kde4;
    Array.prototype.forEach.call(this.panelEl.querySelectorAll(".env-chip"), function (chip) {
      const arr = self.filter[chip.dataset.kind] || [];
      chip.classList.toggle("is-on", arr.indexOf(chip.dataset.key) >= 0);
    });
  }

  _applyFilter() {
    this.map.setEnvFilter({
      elev: this.filter.elev.slice(),
      pft: this.filter.pft.slice(),
      kde: this.filter.kde.slice(),
      cluster: !!this.filter.cluster,
      kde4: !!this.filter.kde4,
    });
    this._syncUI();
  }

  clearFilter() {
    this.filter = { elev: [], pft: [], kde: [], cluster: false, kde4: false };
    if (this._heatCat) {
      this._heatCat = null;
      if (this.themeSwitch) {
        this.themeSwitch.activeFilters.clear();
        this.map.setFilters(null);
        if (this.counts) this.themeSwitch.renderLegend(this.counts);
      }
    }
    this._applyFilter();
  }

  _buildFilterChips() {
    const elevBox = this.panelEl && this.panelEl.querySelector("#env-elev");
    const pftBox = this.panelEl && this.panelEl.querySelector("#env-pft");
    if (!elevBox || !pftBox) return;
    const elevCount = {};
    const pftCount = {};
    this.envById.forEach(function (e) {
      if (e.elev_band) elevCount[e.elev_band] = (elevCount[e.elev_band] || 0) + 1;
      if (e.pft_group) pftCount[e.pft_group] = (pftCount[e.pft_group] || 0) + 1;
    });
    elevBox.innerHTML = ELEV_BANDS.map(function (b) {
      return '<button type="button" class="env-chip" data-kind="elev" data-key="' + b.key + '" style="--chip:' + b.color + '"><i></i>' + b.name + ' <em>' + (elevCount[b.key] || 0) + "</em></button>";
    }).join("");
    pftBox.innerHTML = PFT_GROUPS.map(function (g) {
      return '<button type="button" class="env-chip" data-kind="pft" data-key="' + g.key + '" style="--chip:' + g.color + '"><i></i>' + g.name + ' <em>' + (pftCount[g.key] || 0) + "</em></button>";
    }).join("");
    Array.prototype.forEach.call(this.panelEl.querySelectorAll(".env-chip em"), function (em) {
      em.style.fontStyle = "normal";
      em.style.fontSize = "9px";
      em.style.color = "rgba(233,227,214,.32)";
    });
  }

  _setFoot() {
    const foot = this.panelEl && this.panelEl.querySelector("#env-foot");
    if (!foot || !this.data) return;
    const k = this.data.meta && this.data.meta.kde ? this.data.meta.kde : {};
    const s = this.data.meta && this.data.meta.kulldorff ? this.data.meta.kulldorff : {};
    foot.innerHTML = "DEM 90 m · PFT 1 km · 气候 1981–2010<br>KDE 高斯核，带宽 " + (k.bandwidth_km || 120) + " km；Kulldorff 泊松模型，面积背景，蒙特卡洛 " + (s.n_sim || 199) + " 次，p&lt;" + (s.p_threshold || 0.05);
  }

  _renderLegend() {
    const box = this.panelEl && this.panelEl.querySelector("#env-legend");
    if (!box) return;
    const parts = [];
    if (this.layers.pref) {
      parts.push('<div class="env-legend-title"><span>地市平均海拔</span><b>m</b></div>');
      parts.push('<div class="env-legend-ramp">' + ELEV_BANDS.map(function (b) { return '<i style="background:' + b.color + '"></i>'; }).join("") + "</div>");
      parts.push('<div class="env-legend-scale"><span>&lt;200</span><span>500</span><span>1000</span><span>2000</span><span>4000+</span></div>');
    }
    if (this.layers.pft) {
      parts.push('<div class="env-legend-title" style="margin-top:8px"><span>植被类型</span><b>点着色</b></div>');
      parts.push('<div class="env-legend-rows">' + PFT_GROUPS.map(function (g) { return '<div class="env-legend-row"><i style="background:' + g.color + '"></i><span>' + g.name + "</span></div>"; }).join("") + "</div>");
    }
    if (this.layers.kde) {
      const ramp = this.layers.kdeMode === "cat" ? ["#b69cff", "#45d4df", "#f475a0", "#ffcb58", "#68b5ff", "#8bdb68", "#ff965f", "#d8c580", "#5ed7ae", "#f17bd2"] : ["#3d7470", "#5f9e93", "#a4a96c", "#d6a45c", "#e07a4e"];
      parts.push('<div class="env-legend-title" style="margin-top:8px"><span>KDE ' + (this.layers.kdeMode === "cat" ? "分类别 · 4–5 级" : "全类别 · 5 级") + "</span><b>密度</b></div>");
      parts.push('<div class="env-legend-ramp">' + ramp.map(function (c) { return '<i style="background:' + c + '"></i>'; }).join("") + "</div>");
      parts.push('<div class="env-legend-scale"><span>低</span><span>高</span></div>');
    }
    if (this.layers.kull) {
      parts.push('<div class="env-legend-title" style="margin-top:8px"><span>Kulldorff 聚类</span><b>RR</b></div>');
      parts.push('<div class="env-legend-rows"><div class="env-legend-row"><i style="background:#d8b466"></i><span>相对风险 5–7</span></div><div class="env-legend-row"><i style="background:#d98b5f"></i><span>7–9</span></div><div class="env-legend-row"><i style="background:#c25a44"></i><span>≥ 9</span></div></div>');
      parts.push('<div class="env-legend-title" style="margin-top:6px"><span>只显示 p&lt;0.05</span><b>虚线圆</b></div>');
    }
    box.hidden = !parts.length;
    box.innerHTML = parts.join("");
  }

  _geomBBox(geom) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const polys = geom.type === "Polygon" ? [geom.coordinates] : geom.coordinates || [];
    for (let p = 0; p < polys.length; p++) {
      const ring = polys[p] && polys[p][0];
      if (!ring) continue;
      for (let i = 0; i < ring.length; i++) {
        const pt = ring[i];
        if (pt[0] < x0) x0 = pt[0];
        if (pt[0] > x1) x1 = pt[0];
        if (pt[1] < y0) y0 = pt[1];
        if (pt[1] > y1) y1 = pt[1];
      }
    }
    return [x0, y0, x1, y1];
  }

  _ringContains(ring, x, y) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0], yi = ring[i][1];
      const xj = ring[j][0], yj = ring[j][1];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }

  _pointInGeom(x, y, geom) {
    const polys = geom.type === "Polygon" ? [geom.coordinates] : geom.coordinates || [];
    for (let p = 0; p < polys.length; p++) {
      const poly = polys[p];
      if (!poly || !poly.length) continue;
      if (!this._ringContains(poly[0], x, y)) continue;
      let inHole = false;
      for (let h = 1; h < poly.length; h++) {
        if (this._ringContains(poly[h], x, y)) { inHole = true; break; }
      }
      if (!inHole) return true;
    }
    return false;
  }

  _distanceKm(lng1, lat1, lng2, lat2) {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLng = ((lng2 - lng1) * Math.PI) / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
  }

  _nearestPlace(lng, lat) {
    const cities = (this.geoIndex && this.geoIndex.cities) || [];
    let best = null;
    for (let i = 0; i < cities.length; i++) {
      const c = cities[i];
      const b = c.bbox;
      if (!b || b.length < 4) continue;
      const x = (b[0] + b[2]) / 2;
      const y = (b[1] + b[3]) / 2;
      const d = (x - lng) * (x - lng) + (y - lat) * (y - lat);
      if (!best || d < best.d) best = { d: d, name: c.name, prov: c.prov };
    }
    return best ? best.prov + " · " + best.name : "—";
  }

  _countyOf(r) {
    const loc = r.location || {};
    if (loc.code && this.data.county && this.data.county[loc.code]) return this.data.county[loc.code];
    if (r.province && r.prefecture && this.data.prefecture) {
      const k = r.province + "|" + r.prefecture;
      if (this.data.prefecture[k]) return this.data.prefecture[k];
    }
    return null;
  }

  fillCard(project) {
    if (!project || !this.data) return;
    const host = document.querySelector('.pcard[data-id="' + project.id + '"] .pcard-env');
    if (!host) return;
    const e = this.data.project[project.id];
    if (!e) {
      host.innerHTML = '<div class="pcard-env-head"><span>环境剖面</span><em>未提取</em></div><p class="pcard-env-foot">该项目没有坐标，或坐标落在 DEM / PFT 有效范围之外，字段留空，未做插值。</p>';
      return;
    }
    const band = ELEV_BY_KEY[e.elev_band] || { name: e.elev_band || "—" };
    const county = this._countyOf(project);
    const cl = this.clusterById.get(project.id);
    let html = '<div class="pcard-env-head"><span>环境剖面</span><em>构建期提取</em></div>';
    html += '<div class="pcard-env-grid">';
    html += '<div class="pcard-env-cell"><span>海拔</span><b>' + (e.elev == null ? "—" : Math.round(e.elev)) + '<small>m</small></b></div>';
    html += '<div class="pcard-env-cell"><span>高程带</span><b>' + escapeHtml(band.name) + "</b></div>";
    html += '<div class="pcard-env-cell"><span>主导植被</span><b>' + escapeHtml(e.pft_dominant || "—") + "</b></div>";
    html += '<div class="pcard-env-cell"><span>气候</span><b>' + (e.climate ? Number(e.climate.tavg).toFixed(1) + '<small>℃</small> / ' + Math.round(e.climate.prec) + '<small>mm</small>' : "—") + "</b></div>";
    html += "</div>";
    html += '<div class="pcard-env-chips">';
    if (cl) html += '<span class="pcard-env-chip is-kull">聚类 ' + escapeHtml(cl.cluster_id) + " · RR " + Number(cl.rr).toFixed(2) + " · p=" + Number(cl.p_value).toFixed(3) + "</span>";
    else html += '<span class="pcard-env-chip">不在显著聚类内</span>';
    html += '<span class="pcard-env-chip">KDE ' + (this.envById.get(project.id) ? this.envById.get(project.id).kde : 0) + " 级</span>";
    html += "</div>";

    const means = county && county.pft_means;
    if (means) {
      const scope = this.data.county[project.location && project.location.code] ? "县域" : "市域";
      const total = PFT_GROUPS.reduce(function (s, g) { return s + (Number(means[g.key]) || 0); }, 0) || 1;
      html += '<div class="pcard-env-pft"><div class="pcard-env-pft-label"><span>' + scope + "植被构成</span><span>" + (county.n_env || county.n || 0) + " 条环境记录</span></div>";
      html += '<div class="pcard-env-bar">';
      PFT_GROUPS.forEach(function (g) {
        const v = Number(means[g.key]) || 0;
        if (v > 0) html += '<i style="width:' + ((v / total) * 100).toFixed(1) + "%;background:" + g.color + '" title="' + g.name + " " + (v * 100).toFixed(1) + '%"></i>';
      });
      html += "</div><div class=\"pcard-env-pft-legend\">";
      PFT_GROUPS.forEach(function (g) { html += "<span><i style=\"background:" + g.color + "\"></i>" + g.name + "</span>"; });
      html += "</div></div>";
    }
    html += '<p class="pcard-env-foot">海拔取项目坐标所在 90 m 像元；植被取 1 km PFT 像元归并；气候为 1981–2010 年均值。未命中有效像元或落在范围外的字段留空，不作插值。</p>';
    host.innerHTML = html;
  }

  _fillOpenCard() {
    const card = document.querySelector(".pcard[data-id]");
    if (!card || !this.detail) return;
    const p = this.records.filter(function (r) { return String(r.id) === String(card.dataset.id); })[0];
    if (p) this.fillCard(p);
  }

  _catName(key) {
    return CAT_BY_KEY[key] ? CAT_BY_KEY[key].name : key;
  }

  _renderFindings() {
    if (!this.findingsEl || !this.data) return;
    const self = this;
    const envRecs = this.records.filter(function (r) { return self.envById.has(r.id); });
    const envCount = envRecs.filter(function (r) {
      const e = self.envById.get(r.id);
      return e && (e.elev != null || e.pft_group != null || e.cluster != null);
    }).length;
    const elevN = envRecs.filter(function (r) { const e = self.envById.get(r.id); return e && e.elev != null; }).length;
    const pftN = envRecs.filter(function (r) { const e = self.envById.get(r.id); return e && e.pft_group != null; }).length;
    const total = this.records.length;
    const byCat = {};
    CATEGORIES.forEach(function (c) { byCat[c.key] = { key: c.key, name: c.name, color: c.color, elev: [], crop: 0, tavg: [], prec: [], pft: {} }; });
    envRecs.forEach(function (r) {
      const e = self.envById.get(r.id);
      const c = byCat[r.categoryKey];
      if (!c || !e) return;
      if (e.elev != null) c.elev.push(e.elev);
      if (e.pft_group) c.pft[e.pft_group] = (c.pft[e.pft_group] || 0) + 1;
      const county = self._countyOf(r);
      if (county && county.pft_dominant === "crop") c.crop += 1;
      const pe = self.data.project[r.id];
      if (pe && pe.climate) {
        if (pe.climate.tavg != null) c.tavg.push(pe.climate.tavg);
        if (pe.climate.prec != null) c.prec.push(pe.climate.prec);
      }
    });
    const cats = CATEGORIES.map(function (c) {
      const v = byCat[c.key];
      const n = v.elev.length;
      return {
        key: c.key,
        name: c.name,
        color: c.color,
        n: n,
        avgElev: n ? v.elev.reduce(function (a, b) { return a + b; }, 0) / n : null,
        cropShare: n ? v.crop / n : 0,
        avgT: v.tavg.length ? v.tavg.reduce(function (a, b) { return a + b; }, 0) / v.tavg.length : null,
        avgP: v.prec.length ? v.prec.reduce(function (a, b) { return a + b; }, 0) / v.prec.length : null,
        pft: v.pft,
      };
    });
    const withElev = cats.filter(function (c) { return c.avgElev != null; });
    const topElev = withElev.slice().sort(function (a, b) { return b.avgElev - a.avgElev; })[0];
    const lowElev = withElev.slice().sort(function (a, b) { return a.avgElev - b.avgElev; })[0];
    const topCrop = cats.slice().sort(function (a, b) { return b.cropShare - a.cropShare; })[0];

    const kdeMax = {};
    envFeatures(this.data.kdeByCategory).forEach(function (f) {
      if (!kdeMax[f.category] || f.density > kdeMax[f.category]) kdeMax[f.category] = f.density;
    });
    const kdeRank = CATEGORIES.map(function (c) { return { key: c.key, name: c.name, v: kdeMax[c.key] || 0 }; }).sort(function (a, b) { return b.v - a.v; });

    const elevCount = {};
    const pftCount = {};
    envRecs.forEach(function (r) {
      const e = self.envById.get(r.id);
      if (e.elev_band) elevCount[e.elev_band] = (elevCount[e.elev_band] || 0) + 1;
      if (e.pft_group) pftCount[e.pft_group] = (pftCount[e.pft_group] || 0) + 1;
    });
    const topBand = Object.keys(elevCount).sort(function (a, b) { return elevCount[b] - elevCount[a]; })[0];
    const topPft = Object.keys(pftCount).sort(function (a, b) { return pftCount[b] - pftCount[a]; })[0];
    const bandName = ELEV_BY_KEY[topBand] ? ELEV_BY_KEY[topBand].name : "—";
    const pftName = PFT_BY_KEY[topPft] ? PFT_BY_KEY[topPft].name : "—";

    const kull = this.kull || envFeatures(this.data.kull);
    const maxK = kull.slice().sort(function (a, b) { return b.rr - a.rr; })[0];
    const clusterProj = this.clusterById.size;
    const clusterCat = {};
    this.clusterById.forEach(function (c, id) {
      const r = self.records.filter(function (x) { return x.id === id; })[0];
      if (r) clusterCat[r.categoryKey] = (clusterCat[r.categoryKey] || 0) + 1;
    });
    const topClusterCat = Object.keys(clusterCat).sort(function (a, b) { return clusterCat[b] - clusterCat[a]; })[0];

    const insight = function (k, text) {
      return '<article class="env-insight"><span class="env-insight-k">' + k + "</span><p>" + text + "</p></article>";
    };
    const pct = function (a, b) { return b ? ((a / b) * 100).toFixed(1) : "0.0"; };

    let html = '<header class="env-find-head"><div><p class="env-find-kicker">VOL. II · ENVIRONMENT &amp; SPACE</p><h3 class="env-find-title" id="env-find-title">环境与空间发现</h3></div><p class="env-find-sub">海拔 · 植被 · 核密度 · 空间扫描</p></header>';
    html += '<p class="env-find-lead">以下结论由构建期提取的环境变量与统计结果自动汇总，只陈述计数、占比、相对风险与 p 值，不解释因果。' + envCount.toLocaleString("en-US") + " 条项目具备可用环境值，占全部 " + total.toLocaleString("en-US") + " 条的 " + pct(envCount, total) + "%。</p>";

    html += '<div class="env-insights">';
    if (topElev) html += insight("海拔最高", "项目点平均海拔最高的是 <b>" + topElev.name + "</b>，约 <b>" + Math.round(topElev.avgElev).toLocaleString("en-US") + " m</b>；最低为 <b>" + lowElev.name + "</b>，约 <b>" + Math.round(lowElev.avgElev).toLocaleString("en-US") + " m</b>。");
    if (topCrop) html += insight("农田背景", "<b>" + topCrop.name + "</b> 类项目中有 <b>" + pct(Math.round(topCrop.cropShare * 1000) / 1000 * topCrop.n, topCrop.n) + "%</b> 位于农田主导区县，为十类中最高（" + Math.round(topCrop.cropShare * topCrop.n) + " 项）。");
    if (kdeRank.length) html += insight("KDE 峰值", "按类别 KDE 峰值最高的是 <b>" + kdeRank[0].name + "</b>（密度 " + kdeRank[0].v.toFixed(6) + "），最低为 <b>" + kdeRank[kdeRank.length - 1].name + "</b>（" + kdeRank[kdeRank.length - 1].v.toFixed(6) + "）。");
    if (maxK) html += insight("扫描聚类", "Kulldorff 扫描识别出 <b>" + kull.length + "</b> 个显著聚类（p&lt;0.05），最大相对风险为 <b>" + Number(maxK.rr).toFixed(2) + "</b>，中心在 <b>" + escapeHtml(this._nearestPlace(maxK.center_lng, maxK.center_lat)) + "</b> 附近，覆盖 <b>" + maxK.observed + "</b> 个项目。");
    html += insight("高程集中", "全部有海拔值的项目中，<b>" + bandName + "</b> 带最多，共 <b>" + (elevCount[topBand] || 0).toLocaleString("en-US") + "</b> 项，占 " + pct(elevCount[topBand] || 0, elevN) + "%。");
    html += insight("植被背景", "按项目点所在像元归并，<b>" + pftName + "</b> 是最常见的植被背景，覆盖 <b>" + (pftCount[topPft] || 0).toLocaleString("en-US") + "</b> 项（" + pct(pftCount[topPft] || 0, pftN) + "%）。");
    const topT = cats.filter(function (c) { return c.avgT != null; }).sort(function (a, b) { return b.avgT - a.avgT; });
    if (topT.length) html += insight("气候均值", "年均温最高的类别是 <b>" + topT[0].name + "</b>（" + topT[0].avgT.toFixed(1) + " ℃），最低为 <b>" + topT[topT.length - 1].name + "</b>（" + topT[topT.length - 1].avgT.toFixed(1) + " ℃）；年降水最多为 <b>" + cats.filter(function (c) { return c.avgP != null; }).sort(function (a, b) { return b.avgP - a.avgP; })[0].name + "</b>。");
    if (clusterProj) html += insight("聚类覆盖", "显著聚类内共覆盖 <b>" + clusterProj.toLocaleString("en-US") + "</b> 个项目，占全部项目的 <b>" + pct(clusterProj, total) + "%</b>；聚类内项目最多的类别是 <b>" + this._catName(topClusterCat) + "</b>。");
    html += "</div>";

    // 热力图 + 矩阵
    const bands = ELEV_BANDS;
    const heatCount = {};
    envRecs.forEach(function (r) {
      const e = self.envById.get(r.id);
      if (!e || !e.elev_band) return;
      const key = r.categoryKey + "|" + e.elev_band;
      heatCount[key] = (heatCount[key] || 0) + 1;
    });
    html += '<div class="env-find-grid">';
    html += '<div class="env-card"><div class="env-card-head"><h4 class="env-card-title"><span>Ⅰ</span>十类 × 海拔带</h4><span class="env-card-note">单元格为该类内占比</span></div><div class="env-heat">';
    html += '<div></div>' + bands.map(function (b) { return '<div class="env-heat-h">' + b.name + "</div>"; }).join("");
    cats.forEach(function (c) {
      const rowTotal = bands.reduce(function (s, b) { return s + (heatCount[c.key + "|" + b.key] || 0); }, 0) || 1;
      html += '<div class="env-heat-r">' + c.name + "</div>";
      bands.forEach(function (b) {
        const n = heatCount[c.key + "|" + b.key] || 0;
        const share = n / rowTotal;
        const alpha = n ? 0.1 + share * 0.78 : 0;
        const style = n ? "background:rgba(161,59,44," + alpha.toFixed(2) + ");color:#f7f1e6" : "";
        html += '<div class="env-heat-c' + (n ? "" : " is-empty") + '" data-cat="' + c.key + '" data-band="' + b.key + '" style="' + style + '" title="' + c.name + " · " + b.name + "：" + n + " 项（" + pct(n, rowTotal) + "%）\">" + (n || "·") + "</div>";
      });
    });
    html += "</div></div>";

    html += '<div class="env-card"><div class="env-card-head"><h4 class="env-card-title"><span>Ⅱ</span>十类 × 植被大类</h4><span class="env-card-note">按项目点像元计数</span></div><div class="env-matrix">';
    html += '<div></div>' + PFT_GROUPS.map(function (g) { return '<div class="env-matrix-h">' + g.name + "</div>"; }).join("");
    cats.forEach(function (c) {
      const totalRow = PFT_GROUPS.reduce(function (s, g) { return s + (c.pft[g.key] || 0); }, 0) || 1;
      html += '<div class="env-heat-r">' + c.name + "</div>";
      PFT_GROUPS.forEach(function (g) {
        const n = c.pft[g.key] || 0;
        const alpha = n ? 0.08 + (n / totalRow) * 0.62 : 0;
        html += '<div class="env-matrix-c" style="background:rgba(63,99,87,' + alpha.toFixed(2) + ')" title="' + c.name + " · " + g.name + "：" + n + " 项\"><span>" + (n || "·") + "</span></div>";
      });
    });
    html += "</div></div>";

    // KDE 等级 × 类别堆叠
    const levelCount = {};
    envRecs.forEach(function (r) {
      const e = self.envById.get(r.id);
      if (!e) return;
      const lv = String(e.kde || 0);
      if (!levelCount[lv]) levelCount[lv] = {};
      levelCount[lv][r.categoryKey] = (levelCount[lv][r.categoryKey] || 0) + 1;
    });
    html += '<div class="env-card is-wide"><div class="env-card-head"><h4 class="env-card-title"><span>Ⅲ</span>KDE 等级 × 类别</h4><span class="env-card-note">点击一行筛选对应密度等级</span></div><div class="env-stack">';
    [5, 4, 3, 2, 1, 0].forEach(function (lv) {
      const row = levelCount[String(lv)] || {};
      const sum = Object.keys(row).reduce(function (s, k) { return s + row[k]; }, 0);
      if (lv === 0 && !sum) return;
      html += '<div class="env-stack-row" data-kde-level="' + lv + '"><span class="env-stack-label">' + (lv === 0 ? "区外" : lv + " 级") + "</span><span class=\"env-stack-track\">";
      CATEGORIES.forEach(function (c) {
        const n = row[c.key] || 0;
        if (n) html += '<i style="width:' + ((n / (sum || 1)) * 100).toFixed(1) + "%;background:" + c.color + '" title="' + c.name + "：" + n + " 项\"></i>";
      });
      html += '</span><span class="env-stack-n">' + sum + "</span></div>";
    });
    html += '</div><div class="env-stack-key">' + CATEGORIES.map(function (c) { return "<span><i style=\"background:" + c.color + "\"></i>" + c.name + "</span>"; }).join("") + "</div></div>";

    // Kulldorff 表
    if (kull.length) {
      html += '<div class="env-card is-wide"><div class="env-card-head"><h4 class="env-card-title"><span>Ⅳ</span>Kulldorff 空间扫描聚类</h4><span class="env-card-note">点击行定位地图</span></div><div class="env-kull-scroll"><table class="env-kull-table"><thead><tr><th>聚类</th><th>中心</th><th>半径 km</th><th>观测</th><th>期望</th><th>RR</th><th>p</th></tr></thead><tbody>';
      kull.slice().sort(function (a, b) { return b.rr - a.rr; }).forEach(function (c) {
        html += '<tr data-cluster="' + c.cluster_id + '"><td>' + c.cluster_id + "</td><td>" + c.center_lng.toFixed(2) + ", " + c.center_lat.toFixed(2) + "</td><td>" + c.radius_km + "</td><td>" + c.observed + "</td><td>" + Number(c.expected).toFixed(1) + '</td><td class="env-rr">' + Number(c.rr).toFixed(2) + "</td><td>" + Number(c.p_value).toFixed(3) + "</td></tr>";
      });
      html += "</tbody></table></div></div>";
    }
    html += "</div>";

    const km = (this.data.meta && this.data.meta.kde) || {};
    const ksm = (this.data.meta && this.data.meta.kulldorff) || {};
    html += '<p class="env-find-foot">口径：统计基于 <b>' + envCount.toLocaleString("en-US") + "</b> 条有环境数据的项目（共 " + total.toLocaleString("en-US") + " 条）。KDE 使用高斯核，带宽 <b>" + (km.bandwidth_km || 120) + " km</b>，10 km 网格，密度单位为每 km²；分级阈值见 <code>data/env/env-meta.json</code>。Kulldorff 采用泊松模型，背景为 <b>面积背景</b>，扫描半径 100–500 km，蒙特卡洛 <b>" + (ksm.n_sim || 199) + "</b> 次，p 阈值 <b>" + (ksm.p_threshold || 0.05) + "</b>；p 为经验 p，受模拟次数限制。DEM 90 m、PFT 1 km、气候 1981–2010。" + (kull.length ? "" : " 本次未生成显著聚类，相关图层与图例不显示。") + "</p>";

    this.findingsEl.innerHTML = html;
  }

  _focusHeat(cat, band) {
    this.filter.elev = [band];
    this.filter.kde = [];
    this.filter.cluster = false;
    this.filter.kde4 = false;
    const self = this;
    this._heatCat = cat || null;
    if (this.themeSwitch && cat) {
      const t = this.themeSwitch;
      if (t.view !== "category") t.setView("category");
      t.activeFilters = new Set([cat]);
      if (this.counts) t.renderLegend(this.counts);
      Array.prototype.forEach.call(t.bodyEl.querySelectorAll(".lg-row"), function (row) {
        const on = row.dataset.filter === String(cat);
        row.classList.toggle("is-filtered", on);
        row.setAttribute("aria-pressed", on ? "true" : "false");
      });
      this.map.setFilters(new Set([cat]));
    }
    this._applyFilter();
    const stage = document.getElementById("stage");
    if (stage) stage.scrollIntoView({ behavior: "smooth", block: "start" });
    window.setTimeout(function () {
      self.map.setEnvFilter({ elev: [band], pft: [], kde: [], cluster: false, kde4: false });
    }, 380);
  }

  _focusCluster(c) {
    this.setLayer("kull", true);
    const stage = document.getElementById("stage");
    if (stage) stage.scrollIntoView({ behavior: "smooth", block: "start" });
    const self = this;
    this.map.reset();
    window.setTimeout(function () { self.map.locate(c.center_lng, c.center_lat, 4.8); }, 380);
  }
}


/* ===== app.js ===== */
/**
 * 装配层：载入数据 → 起地图 → 接视角切换 → 接详情层。
 */









const $ = function (sel) { return document.querySelector(sel); };
const $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };

function computeCounts(records) {
  const byCat = {};
  const byBatch = {};
  CATEGORIES.forEach(function (c) { byCat[c.key] = 0; });
  BATCHES.forEach(function (b) { byBatch[b.batch] = 0; });
  for (let i = 0; i < records.length; i++) {
    const r = records[i];
    if (r.categoryKey && byCat[r.categoryKey] != null) byCat[r.categoryKey] += 1;
    if (byBatch[r.batch] != null) byBatch[r.batch] += 1;
  }
  return { total: records.length, byCat: byCat, byBatch: byBatch };
}

function fail(err) {
  console.error(err);
  // file:// 直开时页面已经给出「需要本地服务器」的说明，不要把提示覆盖成报错
  if (window.__FILE_PROTOCOL__ || location.protocol === "file:") return;
  const box = $("#loading");
  if (box) {
    box.innerHTML = '<span class="loading-text">数据载入失败</span><span class="loading-sub">' + String(err && err.message ? err.message : err) + "</span>";
  }
}

function showToast(el, msg) {
  if (!el) return;
  el.textContent = msg;
  el.classList.add("is-on");
  window.clearTimeout(showToast._t);
  showToast._t = window.setTimeout(function () { el.classList.remove("is-on"); }, 2000);
}

async function boot() {
  window.__starfield = initStarfield($("#starfield"));

  let data;
  try {
    data = await loadCore();
  } catch (err) {
    fail(err);
    return;
  }

  const records = data.projects.records;
  const counts = computeCounts(records);

  const detail = new ProjectDetail({
    cardLayer: $("#card-layer"),
    clusterLayer: $("#cluster-layer"),
    toastEl: $("#toast"),
  });

  const map = new HeritageMap({
    el: $("#map"),
    data: data,
    onPoint: function (e) {
      detail.open(e.project, e.group, e.point);
    },
    onRegion: function (level, payload) {
      updateCrumb(level, payload);
    },
    onHover: function (project) {
      document.body.classList.toggle("is-pointing", !!project);
    },
  });

  let stats = null;
  let explore = null;

  const themeSwitch = new ThemeSwitch({
    tabsEl: $(".tabs"),
    legendEl: $("#legend"),
    toggleEl: $("#legend-toggle"),
    titleEl: $("#legend-title"),
    bodyEl: $("#legend-body"),
    footEl: $("#legend-foot"),
    crumbEl: $("#crumb"),
    onChange: function (view) {
      map.setTheme(view);
      themeSwitch.activeFilters.clear();
      map.setFilters(null);
      themeSwitch.renderLegend(counts);
      detail.closeAll();
      if (stats) stats.setLens(view, true);
      if (explore) explore.setLegendMode(view, null);
      else map.setFilters(null);
      verify(view);
    },
    onFilter: function (filters) {
      if (explore) explore.setLegendMode(themeSwitch.view, filters);
      else map.setFilters(filters);
    },
    onCrumb: function (level) {
      if (level === 0) map.reset();
      else if (level === 1) map.returnToProvince();
    },
  });

  const crumbBack = $("#crumb-back");
  const crumbBackLabel = crumbBack ? crumbBack.querySelector(".crumb-back-label") : null;

  function updateCrumb(level, payload) {
    let path;
    if (level === "nation" || !payload) {
      path = [{ label: "全国", level: 0 }];
    } else {
      path = [{ label: "全国", level: 0 }];
      if (payload.province) path.push({ label: payload.province.name, level: 1 });
      if (payload.city) path.push({ label: payload.city.name, level: 2 });
    }
    themeSwitch.setCrumb(path);
    if (crumbBack) {
      const canBack = level === "city" || level === "province";
      crumbBack.hidden = !canBack;
      if (canBack && crumbBackLabel) {
        const target = level === "city" ? payload.province.name : "全国";
        crumbBackLabel.textContent = "返回 " + target;
        crumbBack.setAttribute("aria-label", "返回上一级：" + target);
      }
    }
  }

  map.mount();
  themeSwitch.renderLegend(counts);
  themeSwitch.setCrumb([{ label: "全国", level: 0 }]);
  // 图例默认收起，标题栏提示「展开查看详情」，点击展开
  themeSwitch.toggleLegend(false);

  // ---- 第二屏：统计与档案（旧统计面板已并入地图与探索表） ----
  stats = null;
  const archive = new Archive({ records: records });
  archive.init();

  // ---- 环境与空间统计（首次打开面板 / 详情 / 滚到发现页时懒加载） ----
  const env = new EnvAnalysis({
    map: map,
    detail: detail,
    records: records,
    geoIndex: data.geoIndex,
    themeSwitch: themeSwitch,
    counts: counts,
    toggleEl: null,
    panelEl: null,
    findingsEl: null,
  });
  env.init();

  // ---- 地图统一点位 + 环境筛选 + 下方探索表 ----
  if (!window.Explore) {
    await new Promise(function (resolve) {
      var n = 0;
      (function wait() { if (window.Explore || n++ > 200) resolve(); else window.setTimeout(wait, 20); })();
    });
  }
  if (window.Explore) {
    explore = new window.Explore({ data: data, map: map, detail: detail, env: env, themeSwitch: themeSwitch, categories: CATEGORIES, batches: BATCHES });
    explore.init();
  }

  renderAbout(records);
  watchNav();
  watchReveal();


  // ---- 第二屏：名录（进视口才建索引） ----
  let catalog = null;
  function bootCatalog() {
    if (catalog) return;
    Promise.resolve({ Catalog: Catalog }).then(function (m) {
      catalog = new m.Catalog({
        records: records,
        env: env,
        explore: explore,
        onOpen: function (kind, id) {
          location.hash = "#/" + (kind === "rep" ? "rep" : "project") + "/" + id;
        },
      });
      return catalog.init();
    }).catch(function (err) {
      console.error("[catalog] 名录初始化失败", err);
    });
  }
  const catSection = document.getElementById("catalog");
  if (catSection && "IntersectionObserver" in window) {
    const io2 = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { io2.disconnect(); bootCatalog(); }
      });
    }, { rootMargin: "600px 0px" });
    io2.observe(catSection);
    window.__bootCatalog = bootCatalog;
  } else {
    bootCatalog();
    window.__bootCatalog = bootCatalog;
  }

  // ---- 第三屏：关系星图（进视口才拉数据，首屏不多下 3.3MB） ----
  let flow = null;
  function bootFlow() {
    if (flow) return;
    Promise.resolve({ Flow: Flow }).then(function (m) {
      flow = new m.Flow({
        records: records,
        onOpen: function (kind, id) {
          location.hash = "#/" + (kind === "rep" ? "rep" : "project") + "/" + id;
        },
      });
      return flow.init();
    }).catch(function (err) {
      console.error("[flow] 关系星图初始化失败", err);
    });
  }
  const flowSection = document.getElementById("flow");
  if (flowSection && "IntersectionObserver" in window) {
    const io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          io.disconnect();
          bootFlow();
        }
      });
    }, { rootMargin: "600px 0px" });
    io.observe(flowSection);
    window.__bootFlow = bootFlow;
  } else {
    bootFlow();
    window.__bootFlow = bootFlow;
  }

  function locateFromStats(name, kind, provName) {
    const stage = document.getElementById("stage");
    if (stage) stage.scrollIntoView({ behavior: "smooth", block: "start" });
    const provs = (data.geoIndex && data.geoIndex.provinces) || [];
    map.reset();
    if (kind === "province") {
      const prov = provs.filter(function (p) { return p.name === name; })[0];
      if (prov) window.setTimeout(function () { map.drillProvince(prov); }, 420);
      return;
    }
    const prov = provs.filter(function (p) { return p.name === provName; })[0];
    if (!prov) return;
    window.setTimeout(function () {
      map.drillProvince(prov).then(function () {
        const city = (map.currentCities || []).filter(function (c) { return c.name === name; })[0];
        if (city) map.drillCity(city);
      });
    }, 420);
  }

  if ($("#crumb-back")) {
    $("#crumb-back").addEventListener("click", function () { map.back(); });
  }

  function inEnv() {
    return !!(explore && explore.state && explore.state.bg !== "admin" && window.__earth);
  }

  $$("#controls .ctl").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const act = btn.dataset.act;
      if (inEnv()) {
        if (act === "zoom-in") window.__earth.zoom(1 / 1.45);
        else if (act === "zoom-out") window.__earth.zoom(1.45);
        else if (act === "reset") window.__earth.reset();
        return;
      }
      if (act === "zoom-in") map.zoomBy(1.45);
      else if (act === "zoom-out") map.zoomBy(1 / 1.45);
      else if (act === "reset") map.reset();
      else if (act === "boundary") {
        const on = !btn.classList.contains("is-on");
        btn.classList.toggle("is-on", on);
        btn.setAttribute("aria-pressed", on ? "true" : "false");
        map.setBoundary(on);
      }
    });
  });

  document.addEventListener("keydown", function (e) {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.key === "+" || e.key === "=") {
      if (inEnv()) window.__earth.zoom(1.4); else map.zoomBy(1.4);
    } else if (e.key === "-" || e.key === "_") {
      if (inEnv()) window.__earth.zoom(1 / 1.4); else map.zoomBy(1 / 1.4);
    } else if (e.key === "0") {
      if (inEnv()) window.__earth.reset(); else map.reset();
    } else if (e.key === "Escape") {
      const panel = $("#env-panel");
      if (panel && !panel.hidden) { env.closePanel(); e.preventDefault(); return; }
      if (inEnv()) { explore.setBackground("admin"); e.preventDefault(); return; }
      if (map.back()) e.preventDefault();
    }
    else if (e.key === "b" || e.key === "B") {
      const btn = $("#controls .ctl[data-act=boundary]");
      if (btn) btn.click();
    }
  });

  const loader = $("#loading");
  window.setTimeout(function () {
    if (loader) loader.classList.add("is-done");
    /* 片头开始前先锁住整页滚动：否则用户在片头播放期间往下滚，
       就能把下方的「非遗地理志」翻出来，而片头还盖在舞台上面。 */
    document.documentElement.classList.add("is-intro");
    startOpeningFilm();
  }, 1560);
  window.setTimeout(function () {
    const hint = $(".scroll-hint");
    if (hint) hint.classList.add("is-on");
  }, 1100);

  function verify(view) {
    const c = map.counts();
    console.log(
      "%c[遗见山河]",
      "color:#c9a45c",
      "视角=" + (view || "category"),
      "记录=" + c.total,
      "上图=" + c.plotted,
      "未定位=" + c.unlocated,
      "series 数据=" + map.chart.getOption().series[0].data.length
    );
    return c;
  }

  const c0 = verify("category");
  const catSum = Object.keys(counts.byCat).reduce(function (a, k) { return a + counts.byCat[k]; }, 0);

  window.__heritage = { ec: echarts,
    map: map,
    projectDetail: detail,
    categories: CATEGORIES,
    batches: BATCHES,
    iconSrc: iconSrc,
    data: data,
    counts: counts,
    stats: stats,
    explore: explore,
    get earth() { return window.__earth || null; },
    archive: archive,
    env: env,
    get flow() { return flow; },
    get catalog() { return catalog; },
    bootFlow: function () { return bootFlow(); },
    bootCatalog: function () { return bootCatalog(); },
    verify: verify,
    checkAllThemes: function () {
      const prev = map.theme;
      const out = {};
      ["category", "batch"].forEach(function (v) { map.setTheme(v); out[v] = map.counts().total + "|" + map.chart.getOption().series[0].data.length; });
      map.setTheme(prev);
      return out;
    },
  };

  console.log("记录总数 " + c0.total + "，类别合计 " + catSum + "，上图 " + c0.plotted + "，未定位 " + c0.unlocated);
}

function fmtNum(n) {
  return Number(n).toLocaleString("en-US");
}

function renderAbout(records) {
  const level = { district: 0, city: 0, province: 0, unknown: 0 };
  const lost = [];
  records.forEach(function (r) {
    const lv = (r.location && r.location.level) || "unknown";
    if (level[lv] == null) level[lv] = 0;
    level[lv] += 1;
    if (lv === "unknown") lost.push(r);
  });
  const val = {
    total: records.length,
    district: level.district,
    city: level.city,
    province: level.province,
    unknown: level.unknown,
  };
  document.querySelectorAll("#about [data-num]").forEach(function (el) {
    const k = el.getAttribute("data-num");
    if (val[k] != null) el.textContent = fmtNum(val[k]);
  });
  const ul = document.getElementById("unknown-list");
  if (!ul) return;
  ul.innerHTML = lost.map(function (r) {
    return "<li><span>" + (r.name || "—") + "</span><i>" + (r.declareArea || "—") + "</i></li>";
  }).join("") || "<li><span>—</span></li>";
}


function watchReveal() {
  const items = document.querySelectorAll("[data-reveal]");
  if (!items.length) return;
  if (!("IntersectionObserver" in window)) {
    items.forEach(function (el) { el.classList.add("is-in"); });
    return;
  }
  const io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (!en.isIntersecting) return;
      en.target.classList.add("is-in");
      io.unobserve(en.target);
    });
  }, { threshold: 0.08, rootMargin: "0px 0px -8% 0px" });
  items.forEach(function (el) { io.observe(el); });
}

function watchNav() {
  const links = Array.prototype.slice.call(document.querySelectorAll(".topnav .nav-link"));
  const map = {};
  links.forEach(function (a) { map[a.getAttribute("href").slice(1)] = a; });
  const ids = links.map(function (a) { return a.getAttribute("href").slice(1); });
  if (!("IntersectionObserver" in window)) return;
  const io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      links.forEach(function (a) {
        const on = a === map[e.target.id];
        a.classList.toggle("is-current", on);
        if (on) a.setAttribute("aria-current", "page");
        else a.removeAttribute("aria-current");
      });
    });
  }, { rootMargin: "-45% 0px -50% 0px", threshold: 0 });
  ids.forEach(function (id) {
    const el = document.getElementById(id);
    if (el) io.observe(el);
  });
}

function startOpeningFilm() {
  var film = document.getElementById("opening-film");
  var stage = document.getElementById("stage");
  if (!film || !stage) {
    document.documentElement.classList.remove("is-intro");
    document.body.classList.add("is-ready");
    return;
  }
  document.body.classList.remove("is-ready");
  var reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var skip = document.getElementById("opening-skip");
  var done = function () {
    if (film._startWatchdog) window.clearTimeout(film._startWatchdog);
    film.classList.add("is-done");
    stage.classList.remove("is-intro-playing");
    stage.classList.add("is-intro-complete");
    if (skip) { skip.hidden = true; skip.onclick = null; }
    /* 片头结束（看完 / 跳过 / 出错 / 兜底）才解除滚动锁 */
    document.documentElement.classList.remove("is-intro");
    document.body.classList.add("is-ready");
    try { film.pause(); } catch (err) {}
  };
  if (reducedMotion) { done(); return; }
  /* 深链或刷新后已滚过首屏：不要在地图上方看不见的地方播开场 */
  if ((location.hash && location.hash !== "#stage") || window.scrollY > 20) { done(); return; }
  stage.classList.add("is-intro-playing");
  if (skip) {
    skip.hidden = false;
    skip.onclick = function () { done(); };
  }
  film.addEventListener("ended", done, { once: true });
  film.addEventListener("error", done, { once: true });
  var started = false;
  film.addEventListener("playing", function () {
    started = true;
    if (film._startWatchdog) window.clearTimeout(film._startWatchdog);
  }, { once: true });
  film.playbackRate = 1.5;
  film.addEventListener("timeupdate", function () {
    if (Math.abs(film.playbackRate - 1.5) > 0.01) film.playbackRate = 1.5;
  });
  // 只做“视频始终没开始播放”的兜底，不截断正常播放；完整播完由 ended 事件进入主图
  film._startWatchdog = window.setTimeout(function () { if (!started) done(); }, 14000);
  var playPromise = film.play();
  if (playPromise && typeof playPromise.catch === "function") playPromise.catch(done);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot);
} else {
  boot();
}


/* 动态 import 在 file:// 下不可用，这里直接给出同一组函数 */
var __DATA_LOADER = { loadCore: loadCore, loadCityMap: loadCityMap, loadRepresentatives: loadRepresentatives, loadRelations: loadRelations, loadProjectDetail: loadProjectDetail, loadProjectText: loadProjectText, loadRepText: loadRepText };
