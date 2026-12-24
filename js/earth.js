/* ============================================================
   山河行迹 · Three.js 离线三维大地
   90 m DEM + 本地地表纹理 + 高程设色 / 等高线 + 电影级后期
   无 fetch / 无远程资源，双击 index.html 即可运行
   ============================================================ */
(function () {
  "use strict";

  var WEST = 73.45112711590004;
  var EAST = 135.0;
  var SOUTH = 17.629164462900043;
  var NORTH = 53.554166475099954;
  var HW = 2400;
  var HH = 1724;
  var MAP_W = 1000;
  var MAP_H = 712;
  var HSCALE = 0.0068;
  var SERIF = '"Noto Serif SC", "Songti SC", "STSong", serif';
  var SANS = '"Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';
  var LAYERS = {
    terrain: { title: "地形 · 海拔", en: "RELIEF", mix: 0.18, contour: 0.78 },
    vegetation: { title: "植被 · 类型", en: "VEGETATION", mix: 0.06, contour: 0.28 },
    temp: { title: "气温 · 年均温", en: "TEMP", mix: 0.06, contour: 0.24 },
    precip: { title: "降水 · 年降水", en: "RAIN", mix: 0.06, contour: 0.24 }
  };
  var CAT_COLORS = {
    literature: "#b69cff", music: "#45d4df", dance: "#f475a0", drama: "#ffcb58",
    quyi: "#68b5ff", sports: "#8bdb68", finearts: "#ff965f", craft: "#d8c580",
    medicine: "#5ed7ae", folklore: "#f17bd2"
  };
  var DENSITY = {
    pink: "#e01f78",
    pinkHi: "#ff5ab0",
    band0: 0.40,
    band1: 0.60,
    band2: 0.80,
    lift0: 1.15,
    lift1: 2.65,
    lift2: 4.35,
    speed: 2.513274,
    amplitude: 0.22
  };

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function el(id) { return document.getElementById(id); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function decodeHeight() {
    if (window.__CHINA_HEIGHT_GRID) return window.__CHINA_HEIGHT_GRID;
    var src = window.__CHINA_HEIGHT;
    if (!src || !src.b64) throw new Error("高度场未加载");
    var bin = atob(src.b64);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    window.__CHINA_HEIGHT_GRID = new Int16Array(bytes.buffer, 0, bytes.length >> 1);
    return window.__CHINA_HEIGHT_GRID;
  }
  var GRID = null;
  function coarsenHeight(src, factor) {
    var w = Math.floor(HW / factor), h = Math.floor(HH / factor);
    var out = new Float32Array(w * h);
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var sum = 0, n = 0;
        for (var dy = 0; dy < factor; dy++) {
          var sy = y * factor + dy;
          if (sy >= HH) break;
          for (var dx = 0; dx < factor; dx++) {
            var sx = x * factor + dx;
            if (sx >= HW) break;
            sum += src[sy * HW + sx]; n++;
          }
        }
        out[y * w + x] = n ? sum / n : 0;
      }
    }
    HW = w; HH = h;
    return out;
  }
  function blurHeight(src) {
    var a = Float32Array.from(src);
    var b = new Float32Array(a.length);
    var w = HW, h = HH, x, y, i;
    for (var pass = 0; pass < 3; pass++) {
      for (y = 0; y < h; y++) {
        var row = y * w;
        for (x = 0; x < w; x++) {
          var xm = x > 0 ? x - 1 : 0, xp = x < w - 1 ? x + 1 : w - 1;
          b[row + x] = a[row + xm] * 0.25 + a[row + x] * 0.5 + a[row + xp] * 0.25;
        }
      }
      for (y = 0; y < h; y++) {
        var ym = (y > 0 ? y - 1 : 0) * w, yp = (y < h - 1 ? y + 1 : h - 1) * w;
        for (x = 0; x < w; x++) {
          a[y * w + x] = b[ym + x] * 0.25 + b[y * w + x] * 0.5 + b[yp + x] * 0.25;
        }
      }
    }
    return a;
  }
  function sampleHeight(lon, lat) {
    if (lon < WEST || lon > EAST || lat < SOUTH || lat > NORTH) return 0;
    var gx = (lon - WEST) / (EAST - WEST) * (HW - 1);
    var gy = (NORTH - lat) / (NORTH - SOUTH) * (HH - 1);
    var x0 = Math.floor(gx), y0 = Math.floor(gy);
    var x1 = Math.min(x0 + 1, HW - 1), y1 = Math.min(y0 + 1, HH - 1);
    var fx = gx - x0, fy = gy - y0;
    var a = GRID[y0 * HW + x0], b = GRID[y0 * HW + x1];
    var c = GRID[y1 * HW + x0], d = GRID[y1 * HW + x1];
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
  }
  function lonToX(lon) { return (lon - WEST) / (EAST - WEST) * MAP_W - MAP_W / 2; }
  function latToZ(lat) { return (NORTH - lat) / (NORTH - SOUTH) * MAP_H - MAP_H / 2; }
  function worldY(elev) { return Math.max(0, elev) * HSCALE; }

  function ringCentroid(ring) {
    var n = ring.length, a = 0, cx = 0, cy = 0;
    for (var i = 0, j = n - 1; i < n; j = i++) {
      var x0 = ring[j][0], y0 = ring[j][1], x1 = ring[i][0], y1 = ring[i][1];
      var cr = x0 * y1 - x1 * y0;
      a += cr; cx += (x0 + x1) * cr; cy += (y0 + y1) * cr;
    }
    if (Math.abs(a) < 1e-9) return [ring[0][0], ring[0][1]];
    a *= 0.5;
    return [cx / (6 * a), cy / (6 * a)];
  }
  function cleanProvinceName(name) {
    return String(name || "").replace(/(维吾尔|壮族|回族|蒙古族|藏族|特别行政区|自治区|省|市)/g, "");
  }
  function makeCanvas(w, h) {
    var c = document.createElement("canvas"); c.width = w; c.height = h; return c;
  }
  function loadImage(url) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error("image load failed")); };
      img.src = url;
    });
  }
  function textureFromImage(img, maxW, srgb) {
    var w = img.naturalWidth || img.width;
    var h = img.naturalHeight || img.height;
    var scale = Math.min(1, maxW / Math.max(1, w));
    var cw = Math.max(1, Math.round(w * scale));
    var ch = Math.max(1, Math.round(h * scale));
    var c = makeCanvas(cw, ch);
    var g = c.getContext("2d");
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = "high";
    g.drawImage(img, 0, 0, cw, ch);
    var tex = new THREE.CanvasTexture(c);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.anisotropy = 4;
    if (srgb) tex.encoding = THREE.sRGBEncoding;
    tex.needsUpdate = true;
    return tex;
  }
  function onePixel(color) {
    var c = makeCanvas(1, 1); var g = c.getContext("2d");
    g.fillStyle = color; g.fillRect(0, 0, 1, 1);
    var t = new THREE.CanvasTexture(c); t.needsUpdate = true; return t;
  }
  function rampCanvas() {
    var c = makeCanvas(256, 1), g = c.getContext("2d");
    var grad = g.createLinearGradient(0, 0, 256, 0);
    grad.addColorStop(0.00, "#4d6b4a");
    grad.addColorStop(0.05, "#6d8752");
    grad.addColorStop(0.16, "#9ca568");
    grad.addColorStop(0.30, "#c0ad76");
    grad.addColorStop(0.45, "#b78d61");
    grad.addColorStop(0.62, "#8d6b57");
    grad.addColorStop(0.78, "#c9bfae");
    grad.addColorStop(0.90, "#f2efe7");
    grad.addColorStop(1.00, "#ffffff");
    g.fillStyle = grad; g.fillRect(0, 0, 256, 1);
    var t = new THREE.CanvasTexture(c);
    t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter;
    t.encoding = THREE.sRGBEncoding; t.needsUpdate = true;
    return t;
  }
  function rampColor(t) {
    var stops = [[0,77,107,74],[0.05,109,135,82],[0.16,156,165,104],[0.30,192,173,118],[0.45,183,141,97],[0.62,141,107,87],[0.78,201,191,174],[0.90,242,239,231],[1,255,255,255]];
    for (var i = 1; i < stops.length; i++) {
      if (t <= stops[i][0]) {
        var a = stops[i - 1], b = stops[i], k = (t - a[0]) / (b[0] - a[0] || 1);
        return "rgb(" + Math.round(lerp(a[1], b[1], k)) + "," + Math.round(lerp(a[2], b[2], k)) + "," + Math.round(lerp(a[3], b[3], k)) + ")";
      }
    }
    return "#ffffff";
  }
  function dotTexture(color) {
    var s = 96, c = makeCanvas(s, s), g = c.getContext("2d");
    g.clearRect(0, 0, s, s);
    g.beginPath(); g.arc(s / 2, s / 2, s * 0.39, 0, Math.PI * 2);
    g.fillStyle = "rgba(250,246,232,.94)"; g.fill();
    g.lineWidth = 6; g.strokeStyle = color || "#c9a45c"; g.stroke();
    g.beginPath(); g.arc(s / 2, s / 2, s * 0.13, 0, Math.PI * 2);
    g.fillStyle = color || "#c9a45c"; g.fill();
    var t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
  }
  function svgTexture(svg, cb) {
    if (!svg) { cb(null); return; }
    var img = new Image();
    img.onload = function () {
      try {
        var s = 128, c = makeCanvas(s, s), g = c.getContext("2d");
        g.clearRect(0, 0, s, s);
        g.drawImage(img, 0, 0, s, s);
        var t = new THREE.CanvasTexture(c);
        t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter;
        t.encoding = THREE.sRGBEncoding; t.needsUpdate = true;
        cb(t);
      } catch (e) { cb(null); }
    };
    img.onerror = function () { cb(null); };
    img.src = svg;
  }

  var TERRAIN_VERT = [
    "attribute float aElev;",
    "attribute vec2 aLL;",
    "varying float vElev;",
    "varying vec2 vLL;",
    "varying vec3 vWorld;"
  ].join("\n");
  var TERRAIN_FRAG = [
    "uniform sampler2D uRamp;",
    "uniform sampler2D uMask;",
    "uniform sampler2D uHill;",
    "uniform float uMix;",
    "uniform float uContour;",
    "uniform float uGrid;",
    "uniform sampler2D uDensity;",
    "uniform float uDensityOn;",
    "varying float vElev;",
    "varying vec2 vLL;",
    "varying vec3 vWorld;"
  ].join("\n");
  var FINAL_FRAG = [
    "uniform sampler2D tDiffuse;",
    "uniform float uTime;",
    "uniform float uVignette;",
    "uniform float uGrain;",
    "uniform float uExposure;",
    "varying vec2 vUv;",
    "vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0); }",
    "void main(){",
    "  vec3 c = texture2D(tDiffuse, vUv).rgb * uExposure;",
    "  c = aces(c);",
    "  vec2 p = vUv - 0.5;",
    "  float vig = smoothstep(0.78, 0.22, length(p));",
    "  c *= mix(1.0, vig, uVignette);",
    "  float n = fract(sin(dot(vUv * vec2(12.9898,78.233) + uTime, vec2(1.0))) * 43758.5453);",
    "  c += (n - 0.5) * uGrain;",
    "  c = pow(max(c, 0.0), vec3(0.454545));",
    "  gl_FragColor = vec4(c, 1.0);",
    "}"
  ].join("\n");

  function EarthThree() {
    this.records = [];
    this.cats = [];
    this.catOn = {};
    this.passive = false;
    this.tex = {};
    this.layer = "terrain";
    this.visible = false;
    this.showLabels = true;
    this.showBounds = true;
    this._raf = 0;
    this._tween = null;
    this._hoverAt = 0;
    this._down = null;
    this._projectPoints = {};
    this._city = null;
    this._labelEls = [];
    this._densityShell = null;
    this._densityUniforms = null;
    this._densityBaseY = null;
  }

  EarthThree.prototype.init = function () {
    this.root = el("earth-layer");
    this.host = el("earth-stage");
    this.loading = el("earth-loading");
    this.tip = el("earth-tip");
    this.now = el("earth-now");
    this.legendTitle = el("earth-legend-title");
    this.legendBody = el("earth-legend-body");
    this.h = window.__heritage || {};
    this.records = (this.h.data && this.h.data.projects && this.h.data.projects.records) || [];
    this.cats = this.h.categories || [];
    this.detail = this.h.projectDetail;
    this.cats.forEach(function (c) { this.catOn[c.key] = true; }, this);

    var rawHeights = decodeHeight();
    GRID = blurHeight(coarsenHeight(rawHeights, 4));
    this._initThree();
    this._buildTerrain();
    this._buildDensityOverlay();
    this._buildProvince();
    this._buildProvinceLabels();
    this._buildMarkers();
    this._buildProjectPoints();
    this._bindUI();
    this._loadTextures();
    this._renderLegend();
    this._resize();
    var self = this;
    setTimeout(function () { if (self.loading) self.loading.classList.add("is-done"); }, 900);
    this._tick();
  };

  EarthThree.prototype._initThree = function () {
    var renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: "high-performance", stencil: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 760 ? 1.15 : 1.4));
    renderer.setSize(this.host.clientWidth || window.innerWidth, this.host.clientHeight || window.innerHeight, false);
    renderer.outputEncoding = THREE.LinearEncoding;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.autoClear = true;
    this.host.appendChild(renderer.domElement);
    this.renderer = renderer;

    var scene = new THREE.Scene();
    scene.background = new THREE.Color(0xd8e4dd).convertSRGBToLinear();
    scene.fog = new THREE.FogExp2(0xd8e4dd, 0.00012);
    this.scene = scene;

    var camera = new THREE.PerspectiveCamera(38, 1, 1, 12000);
    this.camera = camera;

    var controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.065;
    controls.rotateSpeed = 0.46;
    controls.zoomSpeed = 0.82;
    controls.panSpeed = 0.7;
    controls.screenSpacePanning = false;
    controls.enablePan = true;
    controls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
    controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };
    controls.minDistance = 190;
    controls.maxDistance = 4600;
    controls.minPolarAngle = 0.26;
    controls.maxPolarAngle = 1.40;
    controls.target.set(0, 14, 0);
    this.controls = controls;

    // 省名、地市名是盖在画布上的 DOM 按钮；滚轮落在它们身上时 OrbitControls 收不到，
    // 事件会顺着页面滚走（表现为「放大之后滚轮缩不回去，页面反而往下跳」）。
    // 在承载层兜一次：只要鼠标还在图上，滚轮一律用来缩放。
    var wheelSelf = this;
    this.root.addEventListener("wheel", function (ev) {
      if (!wheelSelf.visible || !wheelSelf.controls || !wheelSelf.controls.enabled) return;
      if (ev.target === renderer.domElement) return; // 画布上的滚轮已由 OrbitControls 处理
      if (ev.target.closest && ev.target.closest(".earth-foot,.earth-tip")) return; // 这两处留给页面滚动
      ev.preventDefault();
      ev.stopPropagation();
      wheelSelf.zoom(ev.deltaY > 0 ? 1.16 : 0.86);
    }, { passive: false });

    var sun = new THREE.DirectionalLight(0xfff4df, 1.45);
    sun.position.set(-0.74, 0.58, 0.42).normalize().multiplyScalar(900);
    scene.add(sun);
    var fill = new THREE.HemisphereLight(0xddebe2, 0x4d4433, 0.22);
    scene.add(fill);
    var rim = new THREE.DirectionalLight(0xaecbd0, 0.16);
    rim.position.set(0.7, 0.35, -0.6).normalize().multiplyScalar(800);
    scene.add(rim);

    var skyGeo = new THREE.SphereGeometry(7600, 40, 24);
    var skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        top: { value: new THREE.Color(0xe9efdf).convertSRGBToLinear() },
        mid: { value: new THREE.Color(0xcedfd7).convertSRGBToLinear() },
        bot: { value: new THREE.Color(0xa9c3bd).convertSRGBToLinear() }
      },
      vertexShader: "varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: "uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying vec3 vP; void main(){ float h = normalize(vP).y; vec3 c = mix(bot, mid, smoothstep(-0.15,0.20,h)); c = mix(c, top, smoothstep(0.18,0.72,h)); gl_FragColor = vec4(c,1.0); }"
    });
    this.sky = new THREE.Mesh(skyGeo, skyMat);
    scene.add(this.sky);

    var ocean = new THREE.Mesh(
      new THREE.PlaneGeometry(9000, 9000),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(0x6e9994).convertSRGBToLinear(), roughness: 0.78, metalness: 0.02 })
    );
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.y = -5;
    this.ocean = ocean;
    scene.add(ocean);

    /* 环境图幅（地形 / 植被 / 气温 / 降水）的背景：
       一张云山画贴在相机前方 3000 的幕布上，按 cover 裁切，随视口宽高比重新贴合。
       它替掉原来的天空球与海平面 —— 那两样合起来就是原来那层满屏的青绿色。
       幕布 depthWrite/depthTest 都关掉、renderOrder 最小，于是永远画在最底下，
       既不写深度也不参与拾取（raycast 置空），相机拉到最远时也不会把它当近景。 */
    /* 底色给纸白：万一贴图没贴上，幕布也是纸色而不是一块黑。 */
    var backMat = new THREE.MeshBasicMaterial({ color: 0xf3ede1, depthWrite: false, depthTest: false, fog: false, toneMapped: false });
    var back = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), backMat);
    back.frustumCulled = false;
    back.renderOrder = -1000;
    back.raycast = function () {};
    back.position.set(0, 0, -3000);
    camera.add(back);
    scene.add(camera);
    this.backdrop = back;

    var backSelf = this;
    function applyBackdropTexture(tex) {
      tex.encoding = THREE.sRGBEncoding;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      tex.needsUpdate = true;
      backMat.map = tex;
      /* 有贴图时用纯白乘色，画保持原样；纸色只在贴图缺席时兜底。 */
      backMat.color.set(0xffffff);
      backMat.needsUpdate = true;
      if (backSelf._fitBackdrop) backSelf._fitBackdrop();
    }
    /* 背景画优先用 assets/bg/baitian-wash.js 里内嵌的那份 data URI：
       双击打开（file://）时图片与画布会被判为跨源，texImage2D 抛 SecurityError，
       贴图上传失败，幕布就只剩一块黑 —— 环境图幅看起来「背景变黑」正是这个原因。
       data URI 不受同源限制；没有内嵌数据时才退回现场处理的 baitian.jpg。 */
    if (window.__BG_PAINTING) {
      var washImg = new Image();
      washImg.onload = function () { applyBackdropTexture(new THREE.Texture(washImg)); };
      washImg.onerror = function () { backMat.color.set(0xf3ede1); };
      washImg.src = window.__BG_PAINTING;
    } else if (location.protocol === "file:") {
      /* 没有内嵌数据又用 file:// 打开：图片与画布都算跨源，贴图上传会静默失败、
         幕布渲染成一块黑。宁可不贴：撤掉幕布、把画布底色换成纸色，至少不是黑的。 */
      back.visible = false;
      backMat.color.set(0xf3ede1);
      if (scene.background && scene.background.set) scene.background.set(0xe9e3d6);
      if (window.console) console.warn("[遗脉星河] 缺少 assets/bg/baitian-wash.js，环境图幅背景退回纸色。");
    } else {
      var bgImg = new Image();
      bgImg.onload = function () {
        /* 在离屏画布上先把画处理一遍：轻微模糊（把它推成远景，不跟地图抢焦）、
           顶部与底部各加一层纸白渐变（顶栏字、底部数据来源那行要在它上面读得清）。 */
        var W = 1900, H = Math.round(W * bgImg.height / bgImg.width);
        var cv = document.createElement("canvas");
        cv.width = W; cv.height = H;
        var c2 = cv.getContext("2d");
        /* 原画直接铺满，不再整体模糊：之前 blur(2.4px) 把云山糊成一片，
           看着像贴图本身不清楚。只在下面压极淡的纸白与上下两段渐变。 */
        c2.drawImage(bgImg, 0, 0, W, H);
        c2.fillStyle = "rgba(255,252,246,.05)";
        c2.fillRect(0, 0, W, H);
        var topG = c2.createLinearGradient(0, 0, 0, H * 0.16);
        topG.addColorStop(0, "rgba(252,249,242,.42)");
        topG.addColorStop(1, "rgba(252,249,242,0)");
        c2.fillStyle = topG; c2.fillRect(0, 0, W, H * 0.16);
        var botG = c2.createLinearGradient(0, H * 0.72, 0, H);
        botG.addColorStop(0, "rgba(250,246,238,0)");
        botG.addColorStop(1, "rgba(250,246,238,.34)");
        c2.fillStyle = botG; c2.fillRect(0, H * 0.72, W, H * 0.28);
        applyBackdropTexture(new THREE.CanvasTexture(cv));
      };
      bgImg.src = "assets/bg/baitian.jpg";
    }

    this._initPost();
    this._onResize = this._resize.bind(this);
    window.addEventListener("resize", this._onResize);
    /* The viewport can stay open while responsive layout changes the map host.
       Keep the WebGL drawing buffer and camera projection tied to the host itself. */
    if (typeof ResizeObserver === "function") {
      this._hostResizeObserver = new ResizeObserver(this._onResize);
      this._hostResizeObserver.observe(this.host);
    }
    renderer.domElement.addEventListener("pointerdown", this._onDown.bind(this));
    renderer.domElement.addEventListener("pointerup", this._onUp.bind(this));
    renderer.domElement.addEventListener("pointermove", this._onMove.bind(this));
    renderer.domElement.addEventListener("pointerleave", this._hideTip.bind(this));
    renderer.domElement.addEventListener("dblclick", this._onDouble.bind(this));
  };

  EarthThree.prototype._initPost = function () {
    this.composer = new THREE.EffectComposer(this.renderer);
    this.composer.addPass(new THREE.RenderPass(this.scene, this.camera));
    this.bokeh = null;
    if (window.innerWidth >= 760) {
      this.bokeh = new THREE.BokehPass(this.scene, this.camera, { focus: 1100, aperture: 0.000032, maxblur: 0.005 });
      this.composer.addPass(this.bokeh);
    }
    this.finalPass = new THREE.ShaderPass({
      uniforms: {
        tDiffuse: { value: null },
        uTime: { value: 0 },
        uVignette: { value: 0.26 },
        uGrain: { value: 0.018 },
        uExposure: { value: 0.92 }
      },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: FINAL_FRAG
    });
    this.finalPass.renderToScreen = true;
    this.composer.addPass(this.finalPass);
    try {
      this.smaa = new THREE.SMAAPass(window.innerWidth, window.innerHeight);
      this.smaa.renderToScreen = true;
      this.finalPass.renderToScreen = false;
      this.composer.addPass(this.smaa);
    } catch (e) {
      this.smaa = null;
    }
  };

  EarthThree.prototype._buildTerrain = function () {
    var mobile = window.innerWidth < 760;
    var gw = mobile ? 512 : 768;
    var gh = Math.round(gw * HH / HW);
    var rows = gh, cols = gw;
    var count = rows * cols;
    var pos = new Float32Array(count * 3);
    var uv = new Float32Array(count * 2);
    var elev = new Float32Array(count);
    var ll = new Float32Array(count * 2);
    var idx = new Uint32Array((cols - 1) * (rows - 1) * 6);
    var k = 0, ci = 0;
    for (var j = 0; j < rows; j++) {
      var lat = NORTH - (NORTH - SOUTH) * j / (rows - 1);
      var z = -MAP_H / 2 + MAP_H * j / (rows - 1);
      for (var i = 0; i < cols; i++) {
        var lon = WEST + (EAST - WEST) * i / (cols - 1);
        var x = -MAP_W / 2 + MAP_W * i / (cols - 1);
        var e = sampleHeight(lon, lat);
        pos[k * 3] = x; pos[k * 3 + 1] = worldY(e); pos[k * 3 + 2] = z;
        uv[k * 2] = i / (cols - 1); uv[k * 2 + 1] = 1 - j / (rows - 1);
        elev[k] = e;
        ll[k * 2] = lon; ll[k * 2 + 1] = lat;
        k++;
      }
    }
    for (var y = 0; y < rows - 1; y++) {
      for (var x = 0; x < cols - 1; x++) {
        var a = y * cols + x, b = a + 1, c = a + cols, d = c + 1;
        idx[ci++] = a; idx[ci++] = c; idx[ci++] = b;
        idx[ci++] = b; idx[ci++] = c; idx[ci++] = d;
      }
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    geo.setAttribute("aElev", new THREE.BufferAttribute(elev, 1));
    geo.setAttribute("aLL", new THREE.BufferAttribute(ll, 2));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeVertexNormals();
    geo.computeBoundingSphere();

    var fallback = this._fallbackTexture(gw, gh, elev);
    this.tex.terrain = fallback;
    this.tex.mask = onePixel("#ffffff");
    this.tex.hill = onePixel("#ffffff");
    var ramp = rampCanvas();

    var mat = new THREE.MeshStandardMaterial({
      map: fallback, color: 0xffffff, roughness: 0.94, metalness: 0.0,
      side: THREE.FrontSide, transparent: false
    });
    var self = this;
    this.terrainUniforms = null;
    mat.onBeforeCompile = function (shader) {
      shader.uniforms.uRamp = { value: ramp };
      shader.uniforms.uMask = { value: self.tex.mask };
      shader.uniforms.uHill = { value: self.tex.hill };
      shader.uniforms.uMix = { value: 0.18 };
      shader.uniforms.uContour = { value: 0.9 };
      shader.uniforms.uGrid = { value: 0.055 };
      shader.uniforms.uDensity = { value: self.tex.density || onePixel("rgba(0,0,0,0)") };
      shader.uniforms.uDensityOn = { value: 1 };
      shader.vertexShader = TERRAIN_VERT + "\n" + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvElev = aElev; vLL = aLL; vWorld = (modelMatrix * vec4(transformed,1.0)).xyz;"
      );
      shader.fragmentShader = TERRAIN_FRAG + "\n" + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <clipping_planes_fragment>",
        "#include <clipping_planes_fragment>\nvec4 mc = texture2D(uMask, vUv);\nif (max(max(mc.r, mc.g), mc.b) < 0.34) discard;"
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <map_fragment>",
        [
          "#include <map_fragment>",
          "vec3 base = diffuseColor.rgb;",
          "float hN = clamp(vElev / 6200.0, 0.0, 1.0);",
          "vec3 ramp = texture2D(uRamp, vec2(hN, 0.5)).rgb;",
          "base = mix(base, ramp, uMix);",
          "vec4 kd = texture2D(uDensity, vUv);",
          "base = mix(base, kd.rgb, kd.a * 0.82 * uDensityOn);",
          "float hs = texture2D(uHill, vUv).r;",
          "base *= mix(0.74, 1.18, hs);",
          "vec3 wn = inverseTransformDirection(normalize(vNormal), viewMatrix);",
          "float slope = 1.0 - clamp(wn.y, 0.0, 1.0);",
          "base *= mix(1.025, 0.68, smoothstep(0.14, 0.78, slope));",
          "float ch = vElev / 300.0;",
          "float dch = fwidth(ch);",
          "float minor = 1.0 - smoothstep(0.0, dch * 1.45, abs(fract(ch + 0.5) - 0.5));",
          "float ch5 = vElev / 1500.0;",
          "float major = 1.0 - smoothstep(0.0, fwidth(ch5) * 1.45, abs(fract(ch5 + 0.5) - 0.5));",
          "float contour = max(minor * 0.30, major * 0.72) * uContour * clamp(1.0 - dch * 0.20, 0.0, 1.0);",
          "base = mix(base, vec3(0.18, 0.17, 0.12), contour);",
          "vec2 g = vLL / 5.0;",
          "vec2 dg = fwidth(g);",
          "float gx = 1.0 - smoothstep(0.0, dg.x * 1.2, abs(fract(g.x + 0.5) - 0.5));",
          "float gy = 1.0 - smoothstep(0.0, dg.y * 1.2, abs(fract(g.y + 0.5) - 0.5));",
          "base = mix(base, vec3(0.10, 0.12, 0.09), max(gx, gy) * uGrid);",
          "base = mix(base, vec3(0.94, 0.95, 0.93), smoothstep(4680.0, 5600.0, vElev) * 0.36);",
          "diffuseColor.rgb = base;"
        ].join("\n")
      );
      self.terrainUniforms = shader.uniforms;
    };
    var mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = false;
    mesh.castShadow = false;
    this.terrain = mesh;
    this.scene.add(mesh);
  };


  EarthThree.prototype._buildDensityOverlay = function () {
    var mobile = window.innerWidth < 760;
    var cols = mobile ? 200 : 280;
    var rows = mobile ? 143 : 200;
    var count = cols * rows;
    var pos = new Float32Array(count * 3);
    var uv = new Float32Array(count * 2);
    var dens = new Float32Array(count);
    var baseY = new Float32Array(count);
    var idx = new Uint32Array((cols - 1) * (rows - 1) * 6);
    var k = 0, ci = 0;
    for (var j = 0; j < rows; j++) {
      var lat = NORTH - (NORTH - SOUTH) * j / (rows - 1);
      var z = -MAP_H / 2 + MAP_H * j / (rows - 1);
      for (var i = 0; i < cols; i++) {
        var lon = WEST + (EAST - WEST) * i / (cols - 1);
        var x = -MAP_W / 2 + MAP_W * i / (cols - 1);
        var e = sampleHeight(lon, lat);
        var y = worldY(e) + 0.42;
        pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
        uv[k * 2] = i / (cols - 1); uv[k * 2 + 1] = 1 - j / (rows - 1);
        baseY[k] = y;
        k++;
      }
    }
    for (var yy = 0; yy < rows - 1; yy++) {
      for (var xx = 0; xx < cols - 1; xx++) {
        var a = yy * cols + xx, b = a + 1, c = a + cols, d = c + 1;
        idx[ci++] = a; idx[ci++] = c; idx[ci++] = b;
        idx[ci++] = b; idx[ci++] = c; idx[ci++] = d;
      }
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    geo.setAttribute("aDensity", new THREE.BufferAttribute(dens, 1));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    this._densityBaseY = baseY;

    var uniforms = {
      uTime: { value: 0 },
      uPulseSpeed: { value: DENSITY.speed },
      uPulseAmplitude: { value: DENSITY.amplitude },
      uPink: { value: new THREE.Color(DENSITY.pink).convertSRGBToLinear() },
      uPinkHi: { value: new THREE.Color(DENSITY.pinkHi).convertSRGBToLinear() }
    };
    var mat = new THREE.ShaderMaterial({
      uniforms: uniforms,
      transparent: true,
      depthTest: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: [
        "attribute float aDensity;",
        "varying float vDensity;",
        "varying vec2 vUv;",
        "varying vec3 vWorld;",
        "varying vec3 vNormalW;",
        "varying vec3 vViewDir;",
        "void main(){",
        "  vDensity = aDensity;",
        "  vUv = uv;",
        "  float d = aDensity;",
        "  float l0 = smoothstep(0.38, 0.43, d);",
        "  float l1 = smoothstep(0.58, 0.63, d);",
        "  float l2 = smoothstep(0.78, 0.84, d);",
        "  float lift = 1.40 * l0 + 1.70 * l1 + 1.90 * l2;",
        "  vec3 p = position;",
        "  p.y += lift;",
        "  vWorld = (modelMatrix * vec4(p, 1.0)).xyz;",
        "  vNormalW = normalize(mat3(modelMatrix) * normal);",
        "  vViewDir = normalize(cameraPosition - vWorld);",
        "  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);",
        "}"
      ].join("\n"),
      fragmentShader: [
        "uniform float uTime;",
        "uniform float uPulseSpeed;",
        "uniform float uPulseAmplitude;",
        "uniform vec3 uPink;",
        "uniform vec3 uPinkHi;",
        "varying float vDensity;",
        "varying vec2 vUv;",
        "varying vec3 vWorld;",
        "varying vec3 vNormalW;",
        "varying vec3 vViewDir;",
        "float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }",
        "void main(){",
        "  float d = vDensity;",
        "  float edge = smoothstep(0.36, 0.45, d);",
        "  if (edge < 0.01) discard;",
        "  float boost = smoothstep(0.40, 0.84, d);",
        "  float ring = smoothstep(0.48, 0.51, d) * (1.0 - smoothstep(0.54, 0.57, d));",
        "  ring += smoothstep(0.68, 0.71, d) * (1.0 - smoothstep(0.74, 0.78, d));",
        "  vec3 base = mix(uPink, uPinkHi, boost);",
        "  float phase = hash(floor(vWorld / vec3(22.0, 7.0, 22.0))) * 6.2831853;",
        "  float amp = uPulseAmplitude * smoothstep(0.30, 0.70, d);",
        "  float pulse = 1.0 + sin(uTime * uPulseSpeed + phase) * amp;",
        "  float fres = pow(1.0 - abs(dot(normalize(vNormalW), normalize(vViewDir))), 2.2);",
        "  vec3 col = base * (1.08 + 0.55 * boost) * pulse + uPinkHi * ring * 0.34;",
        "  float alpha = (0.10 + 0.055 * boost) * (0.60 + 1.05 * fres) * edge;",
        "  alpha = clamp(alpha + ring * 0.18, 0.0, 0.60);",
        "  gl_FragColor = vec4(col, alpha);",
        "}"
      ].join("\n")
    });
    var mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 2;
    mesh.frustumCulled = false;
    this._densityShell = mesh;
    this._densityUniforms = uniforms;
    this.scene.add(mesh);
  };

  EarthThree.prototype._fallbackTexture = function (gw, gh, elev) {
    var cw = Math.min(1024, gw), ch = Math.round(cw * gh / gw);
    var c = makeCanvas(cw, ch), g = c.getContext("2d");
    var img = g.createImageData(cw, ch);
    for (var y = 0; y < ch; y++) {
      for (var x = 0; x < cw; x++) {
        var sx = Math.floor(x * gw / cw), sy = Math.floor(y * gh / ch);
        var e = elev[sy * gw + sx];
        var col = rampColor(clamp(e / 6200, 0, 1));
        var m = col.match(/\d+/g);
        var i = (y * cw + x) * 4;
        img.data[i] = +m[0]; img.data[i + 1] = +m[1]; img.data[i + 2] = +m[2]; img.data[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    var t = new THREE.CanvasTexture(c);
    t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter;
    t.encoding = THREE.sRGBEncoding; t.needsUpdate = true;
    return t;
  };

  EarthThree.prototype._buildProvince = function () {
    var gj = this.h.data && (this.h.data.province || this.h.data["data/geo/province.json"]);
    if (!gj) return;
    var positions = [];
    var self = this;
    var labels = {};
    this.provinceShapes = [];
    (gj.features || []).forEach(function (f) {
      var geom = f.geometry || {};
      var polys = geom.type === "Polygon" ? [geom.coordinates] : (geom.coordinates || []);
      var best = null, bestArea = 0;
      polys.forEach(function (poly) {
        (poly || []).forEach(function (ring) {
          if (!ring || ring.length < 4) return;
          for (var i = 0; i < ring.length - 1; i++) {
            var a = ring[i], b = ring[i + 1];
            if (!a || !b) continue;
            positions.push(lonToX(a[0]), worldY(sampleHeight(a[0], a[1])) + 0.55, latToZ(a[1]));
            positions.push(lonToX(b[0]), worldY(sampleHeight(b[0], b[1])) + 0.55, latToZ(b[1]));
          }
          var ar = 0;
          for (var k = 0, j = ring.length - 1; k < ring.length; j = k++) {
            ar += (ring[j][0] + ring[k][0]) * (ring[j][1] - ring[k][1]);
          }
          ar = Math.abs(ar / 2);
          if (ar > bestArea) { bestArea = ar; best = ring; }
        });
      });
      var name = f.properties && (f.properties.name || f.properties.NAME || f.properties.prov);
      if (!name || !best) return;
      var cen = ringCentroid(best);
      labels[name] = { name: name, lon: cen[0], lat: cen[1], count: 0, cat: "craft" };
      self.provinceShapes.push({ name: name, lon: cen[0], lat: cen[1], ring: best, count: 0, cat: "craft" });
    });
    if (!positions.length) return;
    var geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    this.bounds = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({
      color: new THREE.Color(0x40553f).convertSRGBToLinear(), transparent: true, opacity: 0.38, depthWrite: false
    }));
    this.bounds.renderOrder = 3;
    this.scene.add(this.bounds);

    this.records.forEach(function (p) {
      if (!p.province || !labels[p.province]) return;
      var g = labels[p.province];
      g.count++;
      var cc = CAT_COLORS[p.categoryKey];
      if (cc) g.cat = p.categoryKey;
    });
    this.provinceShapes.forEach(function (s) {
      var g = labels[s.name];
      if (!g) return;
      s.count = g.count;
      s.cat = g.cat;
    });
    this.provinceData = this.provinceShapes.slice();
  };

  EarthThree.prototype._buildProvinceLabels = function () {
    var self = this;
    (this.provinceData || []).forEach(function (d) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "earth-province";
      b.innerHTML = '<i style="background:' + (CAT_COLORS[d.cat] || "#c9a45c") + '"></i><b>' + cleanProvinceName(d.name) + '</b><span>' + d.count + '</span>';
      b.setAttribute("aria-label", d.name + " · " + d.count + " 项");
      b.addEventListener("click", function (ev) { ev.stopPropagation(); self._focusProvince(d); });
      self.root.appendChild(b);
      d.el = b;
      self._labelEls.push(d);
    });
  };

  EarthThree.prototype._buildCityLabels = function () {
    var self = this;
    this._cityLabels = [];
    (this.cityData || []).forEach(function (d) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "earth-city";
      b.innerHTML = "<b>" + cleanProvinceName(d.name) + "</b><span>" + d.n + "</span>";
      b.setAttribute("aria-label", d.name + " · " + d.n + " 项");
      b.addEventListener("click", function (ev) { ev.stopPropagation(); self._focusCity(d); });
      b.style.display = "none";
      self.root.appendChild(b);
      self._cityLabels.push({ d: d, el: b });
    });
  };

  EarthThree.prototype._buildMarkers = function () {
    var groups = {};
    var self = this;
    var cityData = [];
    this.records.forEach(function (p) {
      var loc = p.location || {};
      if (typeof loc.lon !== "number" || typeof loc.lat !== "number") return;
      var parts = [(p.province || ""), (p.prefecture || loc.anchorName || "")];
      var key = parts[0] + "|" + parts[1];
      var g = groups[key] || (groups[key] = { lon: 0, lat: 0, n: 0, cats: {}, name: parts[1] || "地市", province: parts[0] });
      g.lon += loc.lon; g.lat += loc.lat; g.n++;
      g.cats[p.categoryKey] = (g.cats[p.categoryKey] || 0) + 1;
    });
    Object.keys(groups).forEach(function (k) {
      var g = groups[k];
      if (!g.n) return;
      var best = null, bestN = -1;
      Object.keys(g.cats).forEach(function (c) { if (g.cats[c] > bestN) { bestN = g.cats[c]; best = c; } });
      var lon = g.lon / g.n, lat = g.lat / g.n;
      cityData.push({ lon: lon, lat: lat, n: g.n, cat: best, name: g.name, province: g.province, x: lonToX(lon), z: latToZ(lat), y: worldY(sampleHeight(lon, lat)) + 2.2 });
    });
    this.cityData = cityData;
    this._buildCityLabels();
    var pos = new Float32Array(cityData.length * 3);
    var col = new Float32Array(cityData.length * 3);
    cityData.forEach(function (d, i) {
      pos[i * 3] = d.x; pos[i * 3 + 1] = d.y; pos[i * 3 + 2] = d.z;
      var c = new THREE.Color(CAT_COLORS[d.cat] || "#c9a45c");
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    });
    var geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    var mat = new THREE.PointsMaterial({
      size: 11, map: dotTexture("#c9a45c"), vertexColors: true, transparent: true,
      alphaTest: 0.22, depthWrite: false, sizeAttenuation: false
    });
    this.cityPoints = new THREE.Points(geo, mat);
    this.cityPoints.renderOrder = 4;
    this.scene.add(this.cityPoints);
  };

  EarthThree.prototype._buildProjectPoints = function () {
    if (!window.__CAT_SVG) return;
    var self = this;
    var catKeys = this.cats.length ? this.cats.map(function (c) { return c.key; }) : Object.keys(CAT_COLORS);
    var byCat = {};
    catKeys.forEach(function (k) { byCat[k] = []; });
    this.records.forEach(function (p) {
      var loc = p.location || {};
      if (typeof loc.lon !== "number" || typeof loc.lat !== "number") return;
      if (!byCat[p.categoryKey]) byCat[p.categoryKey] = [];
      byCat[p.categoryKey].push(p);
    });
    Promise.all(catKeys.map(function (k) {
      return new Promise(function (resolve) {
        svgTexture(window.__CAT_SVG[k], function (t) { resolve([k, t]); });
      });
    })).then(function (list) {
      list.forEach(function (pair) {
        var k = pair[0], tex = pair[1];
        var arr = byCat[k] || [];
        if (!arr.length || !tex) return;
        var pos = new Float32Array(arr.length * 3);
        var items = [];
        arr.forEach(function (p, i) {
          var loc = p.location;
          var x = lonToX(loc.lon), z = latToZ(loc.lat);
          var y = worldY(sampleHeight(loc.lon, loc.lat)) + 3.4;
          pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
          items.push({ p: p, x: x, y: y, z: z, v: new THREE.Vector3() });
        });
        var geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
        var mat = new THREE.PointsMaterial({
          size: 21, map: tex, transparent: true, alphaTest: 0.15,
          depthWrite: false, sizeAttenuation: false, color: 0xffffff
        });
        var pts = new THREE.Points(geo, mat);
        pts.renderOrder = 5;
        pts.visible = false;
        self.scene.add(pts);
        self._projectPoints[k] = { pts: pts, items: items };
      });
    });
  };


  EarthThree.prototype._applyDensityTexture = function (img) {
    if (!this._densityShell || !img || !this._densityBaseY) return;
    var geo = this._densityShell.geometry;
    var pos = geo.attributes.position.array;
    var uv = geo.attributes.uv.array;
    var dens = geo.attributes.aDensity.array;
    var w = Math.min(1024, img.naturalWidth || img.width || 1024);
    var h = Math.max(1, Math.round(w * (img.naturalHeight || img.height || 1) / (img.naturalWidth || img.width || 1)));
    var c = makeCanvas(w, h), g = c.getContext("2d");
    g.clearRect(0, 0, w, h);
    g.drawImage(img, 0, 0, w, h);
    var data = g.getImageData(0, 0, w, h).data;
    var n = dens.length;
    for (var i = 0; i < n; i++) {
      var u = uv[i * 2], v = uv[i * 2 + 1];
      var px = Math.min(w - 1, Math.max(0, Math.floor(u * w)));
      var py = Math.min(h - 1, Math.max(0, Math.floor((1 - v) * h)));
      var d = Math.min(1, data[(py * w + px) * 4 + 3] / 198);
      dens[i] = d;
      var l0 = smooth((d - 0.38) / 0.05);
      var l1 = smooth((d - 0.58) / 0.05);
      var l2 = smooth((d - 0.78) / 0.06);
      pos[i * 3 + 1] = this._densityBaseY[i] + 1.40 * l0 + 1.70 * l1 + 1.90 * l2;
    }
    geo.attributes.aDensity.needsUpdate = true;
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
  };


  EarthThree.prototype._buildDensityContours = function (img) {
    if (!img) return;
    if (this._densityContours) {
      this.scene.remove(this._densityContours);
      this._densityContours.traverse(function (o) {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
      this._densityContours = null;
    }
    var mobile = window.innerWidth < 760;
    var cols = mobile ? 360 : 600;
    var rows = mobile ? 257 : 428;
    var iw = img.naturalWidth || img.width || 1024;
    var ih = img.naturalHeight || img.height || 1;
    var w = Math.min(1200, iw);
    var h = Math.max(1, Math.round(w * ih / iw));
    var c = makeCanvas(w, h), g = c.getContext("2d");
    g.clearRect(0, 0, w, h);
    g.drawImage(img, 0, 0, w, h);
    var data = g.getImageData(0, 0, w, h).data;
    function densAt(i, j) {
      var px = Math.min(w - 1, Math.max(0, Math.round(i * (w - 1) / (cols - 1))));
      var py = Math.min(h - 1, Math.max(0, Math.round(j * (h - 1) / (rows - 1))));
      return Math.min(1, data[(py * w + px) * 4 + 3] / 198);
    }
    function liftFor(d) {
      return 1.40 * smooth((d - 0.38) / 0.05) +
             1.70 * smooth((d - 0.58) / 0.05) +
             1.90 * smooth((d - 0.78) / 0.06);
    }
    function worldAt(i, j) {
      var lon = WEST + (EAST - WEST) * i / (cols - 1);
      var lat = NORTH - (NORTH - SOUTH) * j / (rows - 1);
      var x = -MAP_W / 2 + MAP_W * i / (cols - 1);
      var z = -MAP_H / 2 + MAP_H * j / (rows - 1);
      var y = worldY(sampleHeight(lon, lat)) + liftFor(densAt(i, j)) + 0.30;
      return [x, y, z];
    }
    function pushEdge(out, i0, j0, i1, j1, d0, d1, level) {
      var t = (level - d0) / (d1 - d0);
      if (!isFinite(t)) t = 0.5;
      t = clamp(t, 0, 1);
      out.push(worldAt(i0 + (i1 - i0) * t, j0 + (j1 - j0) * t));
    }
    var levels = [0.42, 0.60, 0.76];
    var group = new THREE.Group();
    group.renderOrder = 3;
    group.frustumCulled = false;
    for (var li = 0; li < levels.length; li++) {
      var level = levels[li];
      var verts = [];
      function addWall(a, b) {
        var bottom = 0.16;
        var h = 1.80 + li * 1.05;
        var ax = a[0], ay = a[1] + bottom, az = a[2];
        var bx = b[0], by = b[1] + bottom, bz = b[2];
        verts.push(ax, ay, az, bx, by, bz, ax, ay + h, az);
        verts.push(bx, by, bz, bx, by + h, bz, ax, ay + h, az);
      }
      for (var j = 0; j < rows - 1; j++) {
        for (var i = 0; i < cols - 1; i++) {
          var d00 = densAt(i, j), d10 = densAt(i + 1, j);
          var d01 = densAt(i, j + 1), d11 = densAt(i + 1, j + 1);
          var mask = (d00 > level ? 1 : 0) | (d10 > level ? 2 : 0) |
                     (d11 > level ? 4 : 0) | (d01 > level ? 8 : 0);
          if (mask === 0 || mask === 15) continue;
          var pts = [];
          if (((mask & 1) !== 0) !== ((mask & 2) !== 0)) pushEdge(pts, i, j, i + 1, j, d00, d10, level);
          if (((mask & 2) !== 0) !== ((mask & 4) !== 0)) pushEdge(pts, i + 1, j, i + 1, j + 1, d10, d11, level);
          if (((mask & 4) !== 0) !== ((mask & 8) !== 0)) pushEdge(pts, i + 1, j + 1, i, j + 1, d11, d01, level);
          if (((mask & 8) !== 0) !== ((mask & 1) !== 0)) pushEdge(pts, i, j + 1, i, j, d01, d00, level);
          if (pts.length === 2) {
            addWall(pts[0], pts[1]);
          } else if (pts.length === 4) {
            addWall(pts[0], pts[1]);
            addWall(pts[2], pts[3]);
          }
        }
      }
      if (!verts.length) continue;
      var geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
      var col = new THREE.Color(li === 0 ? "#8e0f4d" : (li === 1 ? "#b81462" : "#dc2a7d"));
      var mat = new THREE.MeshBasicMaterial({
        color: col, transparent: true, opacity: li === 0 ? 0.40 : (li === 1 ? 0.48 : 0.56),
        depthTest: true, depthWrite: false, side: THREE.DoubleSide
      });
      var line = new THREE.Mesh(geo, mat);
      line.renderOrder = 3;
      line.frustumCulled = false;
      group.add(line);
    }
    this._densityContours = group;
    this.scene.add(group);
  };

  EarthThree.prototype._loadTextures = function () {
    var self = this;
    var T = window.__EARTH_TEXTURES || {};
    var maxTex = Math.min(3072, this.renderer.capabilities.maxTextureSize || 2048);
    // 优先使用内嵌的 NASA / Natural Earth 卫星底图；没有则退回原有地表晕渲
    var sat = window.__SAT_CHINA;
    if (sat) {
      loadImage(sat).then(function (img) {
        var t = textureFromImage(img, maxTex, true);
        self.tex.terrain = t;
        self.terrain.material.map = t;
        self.terrain.material.needsUpdate = true;
      }).catch(function () {});
    }
    if (T.terrain) {
      loadImage(T.terrain).then(function (img) {
        var t = textureFromImage(img, maxTex, true);
        self.tex.layers = self.tex.layers || {};
        self.tex.layers.terrain = t;
        if (!window.__SAT_CHINA) {
          self.tex.terrain = t;
          self.terrain.material.map = t;
          self.terrain.material.needsUpdate = true;
        }
      }).catch(function () {});
    }
    ["vegetation", "temp", "precip"].forEach(function (k) {
      if (!T[k]) return;
      loadImage(T[k]).then(function (img) {
        self.tex.layers = self.tex.layers || {};
        self.tex.layers[k] = textureFromImage(img, 1536, true);
      }).catch(function () {});
    });
    if (T.china_mask) {
      loadImage(T.china_mask).then(function (img) {
        var t = textureFromImage(img, 2048, false);
        self.tex.mask = t;
        if (self.terrainUniforms) self.terrainUniforms.uMask.value = t;
      }).catch(function () {});
    }
    if (T.density) {
      loadImage(T.density).then(function (img) {
        self._applyDensityTexture(img);
        self._buildDensityContours(img);
        var t = textureFromImage(img, 2048, false);
        self.tex.density = t;
        if (self.terrainUniforms) self.terrainUniforms.uDensity.value = t;
      }).catch(function () {});
    }
    if (T.hillshade) {
      loadImage(T.hillshade).then(function (img) {
        var t = textureFromImage(img, 1536, false);
        self.tex.hill = t;
        if (self.terrainUniforms) self.terrainUniforms.uHill.value = t;
      }).catch(function () {});
    }
  };

  EarthThree.prototype._bindUI = function () {
    var self = this;
    if (this.now) this.now.addEventListener("click", function () { self.reset(); });
    document.addEventListener("keydown", function (e) {
      if (!self.visible) return;
      if (e.key === "0") self.reset();
      if (e.key === "+" || e.key === "=") self.zoom(0.8);
      if (e.key === "-" || e.key === "_") self.zoom(1.25);
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-earth-layer]"), function (btn) {
      btn.addEventListener("click", function () { self.setLayer(btn.getAttribute("data-earth-layer")); });
    });
    var legend = document.querySelector(".earth-legend");
    var legendHead = legend && legend.querySelector(".earth-legend-head");
    if (legendHead) legendHead.addEventListener("click", function () {
      if (window.innerWidth <= 760) legend.classList.toggle("is-open");
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-earth-act]"), function (btn) {
      btn.addEventListener("click", function () {
        var act = btn.getAttribute("data-earth-act");
        if (act === "in") self.zoom(0.78);
        else if (act === "out") self.zoom(1.28);
        else if (act === "reset") self.reset();
        else if (act === "labels") {
          self.showLabels = !self.showLabels;
          btn.classList.toggle("is-on", self.showLabels);
          btn.setAttribute("aria-pressed", String(self.showLabels));
          self._labelEls.forEach(function (d) { if (!self.showLabels) d.el.style.display = "none"; });
        } else if (act === "bounds") {
          self.showBounds = !self.showBounds;
          btn.classList.toggle("is-on", self.showBounds);
          btn.setAttribute("aria-pressed", String(self.showBounds));
          if (self.bounds) self.bounds.visible = self.showBounds;
        }
      });
    });
  };

  EarthThree.prototype._renderLegend = function () {
    if (!this.legendBody) return;
    var L = LAYERS[this.layer];
    if (this.legendTitle) this.legendTitle.textContent = L.title;
    var html = "";
    if (this.layer === "terrain") {
      html += '<div class="earth-ramp"><span class="earth-ramp-bar" style="background:linear-gradient(90deg,#4d6b4a,#6d8752,#9ca568,#c0ad76,#b78d61,#8d6b57,#c9bfae,#f2efe7)"></span><div class="earth-ramp-labels"><span>0</span><span>1500</span><span>3000</span><span>4500</span><span>6000+ m</span></div></div>';
    } else if (this.layer === "vegetation") {
      html += '<div class="earth-veg"><span><i style="background:#4d7248"></i>森林</span><span><i style="background:#8a9960"></i>灌丛</span><span><i style="background:#c4b878"></i>草地</span><span><i style="background:#b7a565"></i>农田</span><span><i style="background:#d8d0b8"></i>其他</span></div>';
    } else if (this.layer === "temp") {
      html += '<div class="earth-ramp"><span class="earth-ramp-bar" style="background:linear-gradient(90deg,#44658c,#7fa7b7,#d8d3ad,#e0b46d,#c97745)"></span><div class="earth-ramp-labels"><span>-10°</span><span>0°</span><span>10°</span><span>20°</span><span>25°+</span></div></div>';
    } else {
      html += '<div class="earth-ramp"><span class="earth-ramp-bar" style="background:linear-gradient(90deg,#ccb87b,#a8bf8a,#6fa79c,#4f8aa4,#365f88)"></span><div class="earth-ramp-labels"><span>0</span><span>250</span><span>500</span><span>1000</span><span>1800+ mm</span></div></div>';
    }
    html += '<div class="earth-density-key">' +
      '<span><i class="ed-pulse"></i>密度 · 高亮脉冲</span>' +
      '<span><i class="ed-shell"></i>密度 · 等值面壳</span>' +
      '</div>';
    html += '<div class="earth-cats">';
    var counts = {};
    this.records.forEach(function (p) { counts[p.categoryKey] = (counts[p.categoryKey] || 0) + 1; });
    (this.cats.length ? this.cats : Object.keys(CAT_COLORS).map(function (k) { return { key: k, name: k, color: CAT_COLORS[k] }; })).forEach(function (c) {
      html += '<button type="button" class="earth-cat' + (this.catOn[c.key] ? "" : " is-off") + '" data-cat="' + c.key + '">' +
        '<img src="assets/icons/cat/' + c.key + '.svg" alt=""><span>' + (c.name || c.key) + '</span><i>' + (counts[c.key] || 0) + '</i></button>';
    }, this);
    html += '</div>';
    this.legendBody.innerHTML = html;
    var self = this;
    Array.prototype.forEach.call(this.legendBody.querySelectorAll(".earth-cat"), function (btn) {
      btn.addEventListener("click", function () { self.toggleCat(btn.getAttribute("data-cat")); });
    });
  };

  EarthThree.prototype.setLayer = function (key) {
    if (!LAYERS[key]) return;
    this.layer = key;
    Array.prototype.forEach.call(document.querySelectorAll("[data-earth-layer]"), function (b) {
      var on = b.getAttribute("data-earth-layer") === key;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-selected", String(on));
    });
    var map = (this.tex.layers && this.tex.layers[key]) || this.tex.terrain;
    if (map) { this.terrain.material.map = map; this.terrain.material.needsUpdate = true; }
    if (this.terrainUniforms) {
      var L = LAYERS[key];
      this.terrainUniforms.uMix.value = L.mix;
      this.terrainUniforms.uContour.value = L.contour;
      this.terrainUniforms.uDensityOn.value = 0;
    }
    this._renderLegend();
  };

  EarthThree.prototype.toggleCat = function (key) {
    if (!key) return;
    this.catOn[key] = !this.catOn[key];
    var g = this._projectPoints[key];
    if (g) g.pts.visible = this.catOn[key] && this.camera.position.distanceTo(this.controls.target) < 620;
    if (!this.legendBody) return;
    Array.prototype.forEach.call(this.legendBody.querySelectorAll(".earth-cat"), function (b) {
      if (b.getAttribute("data-cat") === key) b.classList.toggle("is-off", !this.catOn[key]);
    }, this);
  };

  /** 作为主舞台的第五档背景激活：不重置相机，保持位置与缩放。 */
  EarthThree.prototype.activate = function () {
    this.passive = false;
    this.root.hidden = false;
    this.root.setAttribute("aria-hidden", "false");
    /* 背景交给幕布上那张云山画：天空球与海平面会让出画面，
       否则不透明的海平面会把画挡住，只剩下半屏青绿。 */
    if (this.sky) this.sky.visible = false;
    if (this.ocean) this.ocean.visible = false;
    var self = this;
    requestAnimationFrame(function () {
      self.visible = true;
      self._resize();
      if (!self._homeSet) { self._homeSet = true; self.reset(true); }
      if (!self._raf) self._tick();
      setTimeout(function () { if (self.visible) self._resize(); }, 480);
    });
  };
  EarthThree.prototype.deactivate = function () {
    this.passive = true;
    this.visible = false;
    this.root.setAttribute("aria-hidden", "true");
    if (this._raf) { cancelAnimationFrame(this._raf); this._raf = 0; }
  };
  EarthThree.prototype.show = function () { this.activate(); };
  EarthThree.prototype.hide = function () { this.deactivate(); };

  /** 当前相机下的经纬度投影，返回相对 #stage 的 CSS 像素。 */
  EarthThree.prototype.project = function (lon, lat, height) {
    if (!this.camera || !this.host) return null;
    var y = worldY(sampleHeight(lon, lat)) + (height || 2.6);
    var v = new THREE.Vector3(lonToX(lon), y, latToZ(lat));
    v.project(this.camera);
    if (v.z > 1 || v.z < -1) return null;
    var w = this.host.clientWidth || window.innerWidth;
    var h = this.host.clientHeight || window.innerHeight;
    return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h, visible: v.x > -1.12 && v.x < 1.12 && v.y > -1.12 && v.y < 1.12 };
  };

  /** 相机距离，用于聚合半径与点径。 */
  EarthThree.prototype.getDistance = function () {
    return this.camera && this.controls ? this.camera.position.distanceTo(this.controls.target) : 1000;
  };

  EarthThree.prototype._homePose = function () {
    var aspect = Math.max(0.45, (this.host.clientWidth || window.innerWidth) / (this.host.clientHeight || window.innerHeight));
    var vf = 38 * Math.PI / 180;
    var hf = 2 * Math.atan(Math.tan(vf / 2) * aspect);
    var distW = MAP_W / (2 * Math.tan(hf / 2));
    var distH = MAP_H / (2 * Math.tan(vf / 2));
    var dist = Math.max(distW, distH) * (aspect < 0.8 ? 1.12 : 1.04);
    var pitch = 0.63;
    return {
      pos: new THREE.Vector3(0, Math.sin(pitch) * dist, Math.cos(pitch) * dist),
      target: new THREE.Vector3(0, 16, 0)
    };
  };

  EarthThree.prototype.reset = function (instant) {
    this.focusedProvince = null;
    if (this.now) this.now.hidden = true;
    var h = this._homePose();
    if (instant) {
      this.camera.position.copy(h.pos);
      this.controls.target.copy(h.target);
      this.controls.update();
      this._tween = null;
    } else {
      this.flyTo(h.pos, h.target, 1150);
    }
  };
  EarthThree.prototype.zoom = function (factor) {
    var dir = this.camera.position.clone().sub(this.controls.target);
    var len = clamp(dir.length() * factor, this.controls.minDistance, this.controls.maxDistance);
    dir.setLength(len);
    this.camera.position.copy(this.controls.target).add(dir);
    this.controls.update();
  };
  EarthThree.prototype.flyTo = function (pos, target, ms) {
    this._tween = {
      p0: this.camera.position.clone(), p1: pos.clone(),
      t0: this.controls.target.clone(), t1: target.clone(),
      start: performance.now(), dur: ms || 900
    };
    this.controls.enabled = false;
  };
  /** 让相机落到某个经纬度：用于表格/点位联动，不改动当前背景层。 */
  EarthThree.prototype.focus = function (lon, lat, ms) {
    if (!this.camera || !this.controls) return;
    var x = lonToX(lon), z = latToZ(lat);
    var y = worldY(sampleHeight(lon, lat));
    var dist = Math.max(360, Math.min(620, this.getDistance() * 0.55));
    var pitch = 0.52;
    var pos = new THREE.Vector3(x + dist * 0.22, y + dist * Math.sin(pitch), z + dist * Math.cos(pitch));
    this.flyTo(pos, new THREE.Vector3(x, y + 5, z), ms || 1000);
  };

  EarthThree.prototype._focusProvince = function (d) {
    var x = lonToX(d.lon), z = latToZ(d.lat);
    var y = worldY(sampleHeight(d.lon, d.lat));
    this.focusedProvince = d.name;
    var pos = new THREE.Vector3(x + 44, y + 210, z + 240);
    if (this.now) { this.now.hidden = false; this.now.textContent = cleanProvinceName(d.name) + " · " + d.count + " 项 · 返回全国"; }
    this.flyTo(pos, new THREE.Vector3(x, y + 8, z), 1050);
  };
  EarthThree.prototype._focusCity = function (d) {
    if (this.now) { this.now.hidden = false; this.now.textContent = (d.name || "地市") + " · " + (d.n || 0) + " 项 · 返回全国"; }
    var y = worldY(sampleHeight(d.lon, d.lat));
    this.flyTo(new THREE.Vector3(d.x + 35, y + 150, d.z + 175), new THREE.Vector3(d.x, y + 6, d.z), 900);
  };

  EarthThree.prototype._resize = function () {
    if (!this.renderer) return;
    var w = this.host.clientWidth || window.innerWidth;
    var h = Math.max(1, this.host.clientHeight || window.innerHeight);
    var aspect = w / h;
    var prevAspect = this._lastAspect || aspect;
    this._lastAspect = aspect;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this._fitBackdrop();
    this.renderer.setSize(w, h, false);
    /* setSize(..., false) 不会改内联尺寸；而初始化时默认 setSize 会写入当时的像素宽高，
       窗口缩小后这条内联样式仍保留旧尺寸，画布被拉伸/裁切，点位投影便与地图错开。
       统一交给 CSS 的 100% 宽高，保证缓冲与显示盒始终等于 host。 */
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    this.composer.setSize(w, h);
    if (this.smaa && this.smaa.setSize) this.smaa.setSize(w, h);
    if (!this.visible) return;
    if (!this._homeSet) { this._homeSet = true; this.reset(true); }
    else if (Math.abs(aspect - prevAspect) / prevAspect > 0.08) this.reset(true);
  };

  /** 让背景幕布按「铺满视口且保持画面比例」缩放。 */
  EarthThree.prototype._fitBackdrop = function () {
    var back = this.backdrop;
    if (!back || !this.camera) return;
    /* 素材 1900×1061；宽高比不合时按 cover 裁 —— 溢出部分被视锥切掉，不会变形。 */
    var imgW = 1900, imgH = 1061;
    var imgA = imgW / imgH;
    var tan = Math.tan((this.camera.fov * Math.PI / 180) / 2);
    var aspect = this.camera.aspect || 1;
    /* 幕布距离按「贴图像素 1:1」反算：视锥完整落在贴图内，一个纹素对一个像素。
       原来固定 3000，1440 宽的视口只取到 1900 贴图的 89%，等于把画面放大近两倍，
       再好的素材也会被采样糊掉。宽屏时装不下，仍退回 cover 放大。 */
    var fitH = Math.min(imgH, imgW / aspect);
    var D = clamp(fitH / (2 * tan), 900, 3000);
    var h = 2 * tan * D;
    var w = h * aspect;
    var bw = w / h > imgA ? w : h * imgA;
    var bh = w / h > imgA ? w / imgA : h;
    back.scale.set(bw, bh, 1);
    back.position.set(0, 0, -D);
  };

  EarthThree.prototype._tick = function () {
    if (!this.visible) { this._raf = 0; return; }
    this._raf = requestAnimationFrame(this._tick.bind(this));
    var now = performance.now();
    if (this._tween) {
      var tw = this._tween;
      var t = clamp((now - tw.start) / tw.dur, 0, 1);
      var e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      this.camera.position.lerpVectors(tw.p0, tw.p1, e);
      this.controls.target.lerpVectors(tw.t0, tw.t1, e);
      if (t >= 1) { this._tween = null; this.controls.enabled = true; }
    }
    this.controls.update();
    var target = this.controls.target;
    target.x = clamp(target.x, -520, 520);
    target.z = clamp(target.z, -380, 380);
    target.y = clamp(target.y, -10, 260);
    this.camera.position.x = clamp(this.camera.position.x, -1800, 1800);
    this.camera.position.z = clamp(this.camera.position.z, -1600, 4200);
    this.camera.position.y = Math.max(30, this.camera.position.y);
    var dist = this.camera.position.distanceTo(target);
    if (this.backdrop) {
      /* 幕布跟着相机走，但留一点点视差：平移/缩放时画会轻微挪动，不至于像贴死的壁纸。 */
      this.backdrop.position.x = -clamp(this.controls.target.x, -520, 520) * 0.10;
      this.backdrop.position.y = -(this.camera.position.y - this.controls.target.y) * 0.04;
    }
    if (this.sky && this.sky.visible) this.sky.position.copy(this.camera.position).multiplyScalar(0.8);
    if (this.ocean && this.ocean.visible) {
      this.ocean.position.x = this.camera.position.x * 0.2;
      this.ocean.position.z = this.camera.position.z * 0.2;
    }
    if (this.bokeh) this.bokeh.uniforms["focus"].value = dist;
    if (this.finalPass) this.finalPass.uniforms.uTime.value = now * 0.001;
    if (this._densityUniforms) this._densityUniforms.uTime.value = now * 0.001;
    this._updateMarkers(dist);
    this.composer.render();
  };

  EarthThree.prototype._updateMarkers = function (dist) {
    var labelsOn = this.showLabels && dist > 260;
    var w = this.host.clientWidth || window.innerWidth;
    var h = this.host.clientHeight || window.innerHeight;
    var placed = [];
    var self = this;
    if (this._labelEls) {
      this._labelEls.forEach(function (d) {
        if (!labelsOn) { d.el.style.display = "none"; return; }
        var v = new THREE.Vector3(lonToX(d.lon), worldY(sampleHeight(d.lon, d.lat)) + 4.2, latToZ(d.lat));
        v.project(self.camera);
        if (v.z > 1 || v.x < -1.08 || v.x > 1.08 || v.y < -1.08 || v.y > 1.08) { d.el.style.display = "none"; return; }
        var sx = (v.x * 0.5 + 0.5) * w, sy = (-v.y * 0.5 + 0.5) * h;
        var overlap = false;
        for (var i = 0; i < placed.length; i++) {
          if (Math.abs(placed[i][0] - sx) < 54 && Math.abs(placed[i][1] - sy) < 22) { overlap = true; break; }
        }
        if (overlap) { d.el.style.display = "none"; return; }
        placed.push([sx, sy]);
        d.el.style.display = "flex";
        d.el.style.transform = "translate(" + (sx - 30) + "px," + (sy - 12) + "px)";
      });
    }
    if (this._cityLabels) {
      this._cityLabels.forEach(function (d) {
        if (!self.focusedProvince || dist > 620 || d.d.province !== self.focusedProvince) { d.el.style.display = "none"; return; }
        var vv = new THREE.Vector3(d.d.x, d.d.y + 4.4, d.d.z);
        vv.project(self.camera);
        if (vv.z > 1 || vv.x < -1.06 || vv.x > 1.06 || vv.y < -1.06 || vv.y > 1.06) { d.el.style.display = "none"; return; }
        var cx = (vv.x * 0.5 + 0.5) * w, cy = (-vv.y * 0.5 + 0.5) * h;
        for (var j = 0; j < placed.length; j++) {
          if (Math.abs(placed[j][0] - cx) < 46 && Math.abs(placed[j][1] - cy) < 16) { d.el.style.display = "none"; return; }
        }
        placed.push([cx, cy]);
        d.el.style.display = "flex";
        d.el.style.transform = "translate(" + (cx - 18) + "px," + (cy - 9) + "px)";
      });
    }
    if (this.cityPoints) this.cityPoints.visible = false;
    Object.keys(this._projectPoints).forEach(function (k) {
      self._projectPoints[k].pts.visible = false;
    });
  };

  EarthThree.prototype._onDown = function (e) { this._down = { x: e.clientX, y: e.clientY, t: performance.now() }; if (this._tween) { this._tween = null; this.controls.enabled = true; } };
  EarthThree.prototype._onUp = function (e) {
    if (!this._down) return;
    var dx = e.clientX - this._down.x, dy = e.clientY - this._down.y;
    var moved = Math.sqrt(dx * dx + dy * dy) > 6;
    var dur = performance.now() - this._down.t;
    this._down = null;
    if (moved || dur > 650) return;
    this._pick(e.clientX, e.clientY, true);
  };
  EarthThree.prototype._onDouble = function (e) {
    var hit = this._pick(e.clientX, e.clientY, false);
    if (!hit && this.terrain) {
      var p = this._terrainPoint(e.clientX, e.clientY);
      if (p) this.flyTo(new THREE.Vector3(p.x, p.y + 170, p.z + 210), new THREE.Vector3(p.x, p.y + 4, p.z), 750);
    }
  };
  EarthThree.prototype._onMove = function (e) {
    if (this._down) return;
    var now = performance.now();
    if (now - this._hoverAt < 90) return;
    this._hoverAt = now;
    var hit = this._pick(e.clientX, e.clientY, false);
    if (!hit) {
      this._hideTip();
      if (this.renderer) this.renderer.domElement.style.cursor = "";
      return;
    }
    if (this.renderer) this.renderer.domElement.style.cursor = "pointer";
    var d = hit.kind === "project" ? (hit.item.p.category || "") + " · " + (hit.item.p.province || "") : (hit.kind === "city" ? "地市聚合 · " + hit.item.n + " 项" : (hit.kind === "province" ? "点击进入 · " + hit.item.count + " 项" : ""));
    this._showTip(e.clientX, e.clientY, hit.title, d);
  };

  EarthThree.prototype._provinceAtWorld = function (x, z) {
    var lon = (x + MAP_W / 2) / MAP_W * (EAST - WEST) + WEST;
    var lat = NORTH - (z + MAP_H / 2) / MAP_H * (NORTH - SOUTH);
    if (lon < WEST || lon > EAST || lat < SOUTH || lat > NORTH) return null;
    var list = this.provinceShapes || [];
    for (var n = 0; n < list.length; n++) {
      var ring = list[n].ring;
      if (!ring || ring.length < 4) continue;
      var inside = false;
      for (var i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        var xi = ring[i][0], yi = ring[i][1];
        var xj = ring[j][0], yj = ring[j][1];
        if (((yi > lat) !== (yj > lat)) && (lon < (xj - xi) * (lat - yi) / (yj - yi) + xi)) inside = !inside;
      }
      if (inside) return list[n];
    }
    return null;
  };

  EarthThree.prototype._pick = function (cx, cy, act) {
    if (this.passive) return null;
    var rect = this.renderer.domElement.getBoundingClientRect();
    var x = cx - rect.left, y = cy - rect.top;
    var w = rect.width, h = rect.height;
    var dist = this.camera.position.distanceTo(this.controls.target);
    if (dist < 620) {
      var best = null, bestD = 18;
      var v = new THREE.Vector3();
      var self = this;
      Object.keys(this._projectPoints).forEach(function (k) {
        if (!self.catOn[k]) return;
        var g = self._projectPoints[k];
        if (!g.pts.visible) return;
        g.items.forEach(function (it) {
          v.set(it.x, it.y, it.z).project(self.camera);
          if (v.z > 1) return;
          var sx = (v.x * 0.5 + 0.5) * w, sy = (-v.y * 0.5 + 0.5) * h;
          var dd = Math.hypot(sx - x, sy - y);
          if (dd < bestD) { bestD = dd; best = { kind: "project", item: it, title: it.p.name }; }
        });
      }, this);
      if (best) {
        if (act && this.detail && this.detail.open) this.detail.open(best.item.p, [], null);
        return best;
      }
    }
    if (this.cityPoints && this.cityPoints.visible && dist < 1100) {
      var bc = null, bd = 16, vv = new THREE.Vector3();
      this.cityData.forEach(function (d) {
        vv.set(d.x, d.y, d.z).project(this.camera);
        if (vv.z > 1) return;
        var sx = (vv.x * 0.5 + 0.5) * w, sy = (-vv.y * 0.5 + 0.5) * h;
        var dd = Math.hypot(sx - x, sy - y);
        if (dd < bd) { bd = dd; bc = { kind: "city", item: d, title: "地市聚合 · " + d.n + " 项" }; }
      });
      if (bc) { if (act) this._focusCity(bc.item); return bc; }
    }
    if (this.terrain) {
      var tp = this._terrainPoint(cx, cy);
      if (tp) {
        var prov = this._provinceAtWorld(tp.x, tp.z);
        if (prov) {
          if (act) this._focusProvince(prov);
          return { kind: "province", item: prov, title: prov.name };
        }
      }
    }
    return null;
  };
  EarthThree.prototype._terrainPoint = function (cx, cy) {
    if (!this.terrain) return null;
    var rect = this.renderer.domElement.getBoundingClientRect();
    var mouse = new THREE.Vector2(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
    var ray = new THREE.Raycaster();
    ray.setFromCamera(mouse, this.camera);
    var hit = ray.intersectObject(this.terrain, false);
    return hit && hit[0] ? hit[0].point : null;
  };
  EarthThree.prototype._showTip = function (cx, cy, title, sub) {
    if (!this.tip) return;
    this.tip.hidden = false;
    this.tip.querySelector("b").textContent = title || "";
    this.tip.querySelector("span").textContent = sub || "";
    var r = this.root.getBoundingClientRect();
    var tw = this.tip.offsetWidth || 170;
    var x = cx - r.left + 16;
    if (x + tw > r.width - 16) x = cx - r.left - tw - 14;
    this.tip.style.left = x + "px";
    this.tip.style.top = Math.max(8, cy - r.top - 44) + "px";
  };
  EarthThree.prototype._hideTip = function () { if (this.tip) this.tip.hidden = true; };

  function boot() {
    try {
      if (!window.THREE) throw new Error("Three.js 未加载");
      window.__earth = new EarthThree();
      window.__earth.passive = true;
      window.__earth.init();
    } catch (err) {
      console.error(err);
      var loading = el("earth-loading");
      if (loading) loading.innerHTML = "<span>三维地形初始化失败：" + (err && err.message ? err.message : err) + "</span>";
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
