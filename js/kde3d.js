/* 三维核密度图：嵌入主舞台作为背景图层。 */
(function () {
  "use strict";

  var view = document.getElementById("kde3d-view");
  if (!view) return;
  var stageEl = document.getElementById("kde3d-stage");
  var canvas = document.getElementById("kde3d-canvas");
  var panel = document.getElementById("kde3d-panel");
  var chipWrap = document.getElementById("kde3d-chips");
  var ramp = document.getElementById("kde3d-ramp");
  var fallback = document.getElementById("kde3d-fallback");
  var tabs = Array.prototype.slice.call(view.querySelectorAll("[data-kde-dim]"));
  var paletteBtns = Array.prototype.slice.call(view.querySelectorAll(".kde3d-palette[data-kde-palette]"));
  var data = window.__KDE3D;
  var THREE = window.THREE;


  var BASE_H = 0.08;
  var MAX_H = 3.9;
  var HEIGHT_GAMMA = 2.05;
  var BOX_FILL = 0.64;
  var ELEVATION = 29 * Math.PI / 180;
  var PHI = Math.PI / 2 - ELEVATION;
  var THETA = 0;
  var TARGET_Y = 1.1;
  var GLOW_MIN = 0.84;
  var MAP_W = 12;
  var PALETTE_LOOK = {
    aurora: {
      colorGamma: 0.80, edge: 0x9bb8a3, sun: 0xfff4df, hemiSky: 0xd9e9e6, hemiGround: 0x1a140f, rim: 0x7fc9b4,
      stops: [[0, "#082b30"], [0.12, "#0d4b45"], [0.30, "#1f7a55"], [0.48, "#3f9550"], [0.60, "#7fb23f"], [0.72, "#c7c33c"], [0.84, "#f2d536"], [0.94, "#f9e455"], [1, "#fff6b0"]]
    },
    gold: {
      colorGamma: 0.72, edge: 0xd0a86d, sun: 0xffedc9, hemiSky: 0xe9dcc5, hemiGround: 0x1a1008, rim: 0xcc9b5a,
      stops: [[0, "#23170e"], [0.15, "#3f2a14"], [0.32, "#6b481e"], [0.50, "#946a2e"], [0.68, "#bd8d45"], [0.82, "#dfb86a"], [0.93, "#f3d89a"], [1, "#fff1c7"]]
    },
    moon: {
      colorGamma: 0.80, edge: 0xd7c3c9, sun: 0xfff2e6, hemiSky: 0xe2dce5, hemiGround: 0x151016, rim: 0xd9a0bd,
      stops: [[0, "#302d2f"], [0.15, "#5a5451"], [0.32, "#93897d"], [0.50, "#c4b9a8"], [0.66, "#e5dac7"], [0.78, "#f5ecd9"], [0.86, "#f8e6e0"], [0.92, "#f2b7d0"], [0.97, "#e35a9e"], [1, "#ff4fa3"]]
    }
  };
  var DEFAULT_PALETTE = "aurora";

  var state = {
    initialized: false, ready: false, failed: false, active: false, initPending: false,
    onScreen: true, raf: 0, needsRender: true, userAdjusted: false,
    dim: "category", selected: -1,
    palette: PALETTE_LOOK[view.getAttribute("data-kde-palette")] ? view.getAttribute("data-kde-palette") : DEFAULT_PALETTE
  };

  var renderer, scene, camera, controls, mesh, glowGeom, baseMaterial, lights;
  var KX, KY, SCALE, MAP_D, CW, CD;
  var CELLS = 0, landCount = 0, landCells = null, xArr, zArr, totalRel = null;
  var groups = [], metas = [], groupsByDim = { category: [], batch: [] }, batchByKey = {};
  var groupRelCache = [];
  var paletteDefs = {};

  function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }

  function base64Bytes(str) {
    if (!str || typeof str !== "string") throw new Error("三维核密度数据缺失");
    var raw = window.atob(str);
    var bytes = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return bytes;
  }

  function hexToRgb(hex) {
    var v = parseInt(hex.slice(1), 16);
    return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
  }

  function buildPaletteDefs() {
    paletteDefs = {};
    Object.keys(PALETTE_LOOK).forEach(function (key) {
      var look = PALETTE_LOOK[key];
      var stops = look.stops.map(function (s) { return [s[0], hexToRgb(s[1])]; });
      var lut = new Float32Array(128 * 3);
      var srgb = new Float32Array(128 * 3);
      var tmp = new THREE.Color();
      for (var i = 0; i < 128; i++) {
        var t = i / 127;
        var k = 0;
        while (k < stops.length - 2 && t > stops[k + 1][0]) k++;
        var a = stops[k], b = stops[k + 1];
        var span = Math.max(1e-6, b[0] - a[0]);
        var f = Math.max(0, Math.min(1, (t - a[0]) / span));
        var r = (a[1][0] + (b[1][0] - a[1][0]) * f) / 255;
        var g = (a[1][1] + (b[1][1] - a[1][1]) * f) / 255;
        var bl = (a[1][2] + (b[1][2] - a[1][2]) * f) / 255;
        tmp.setRGB(r, g, bl);
        srgb[i * 3] = r; srgb[i * 3 + 1] = g; srgb[i * 3 + 2] = bl;
        tmp.convertSRGBToLinear();
        lut[i * 3] = tmp.r; lut[i * 3 + 1] = tmp.g; lut[i * 3 + 2] = tmp.b;
      }
      paletteDefs[key] = {
        colorGamma: look.colorGamma, edge: look.edge, sun: look.sun,
        hemiSky: look.hemiSky, hemiGround: look.hemiGround, rim: look.rim,
        lut: lut, srgb: srgb
      };
    });
  }

  function buildGroupMeta() {
    groups = data.groups || [];
    if (!groups.length) throw new Error("三维核密度分组缺失");
    metas = [];
    groupRelCache = new Array(groups.length);
    groupsByDim = { category: [], batch: [] };
    batchByKey = {};
    for (var i = 0; i < groups.length; i++) {
      var g = groups[i];
      if (g.kind === "category") groupsByDim.category.push(i);
      else if (g.kind === "batch") { groupsByDim.batch.push(i); batchByKey[g.key] = i; }
      else continue;
      metas[i] = { name: g.name || "", short: g.short || g.name || "" };
    }
    if (!groupsByDim.category.length || !groupsByDim.batch.length) throw new Error("三维核密度分组不完整");
  }

  function loadGroupRel(gi) {
    if (groupRelCache[gi]) return groupRelCache[gi];
    var g = groups[gi];
    if (!g) throw new Error("三维核密度分组不存在");
    var bytes = base64Bytes(g.data);
    if (bytes.length !== CELLS * 2) throw new Error("三维核密度分组网格尺寸无效");
    var dv = new DataView(bytes.buffer);
    var arr = new Float32Array(landCount);
    for (var i = 0; i < landCount; i++) {
      var q = landCells[i];
      var v = dv.getUint16(q * 2, true);
      arr[i] = v > 0 ? (v - 1) / 65534 : 0;
    }
    groupRelCache[gi] = arr;
    return arr;
  }

  function activeGroupList() {
    return state.dim === "batch" ? groupsByDim.batch : groupsByDim.category;
  }

  function buildBaseTexture() {
    var heritage = window.__HERITAGE_DATA;
    var prov = heritage && heritage["data/geo/province.json"];
    var feats = prov && prov.features;
    if (!feats || !feats.length) return null;
    var W = 2048;
    var H = Math.round(W * MAP_D / MAP_W);
    var c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    var ctx = c.getContext("2d");
    if (!ctx) return null;
    var x0 = data.west, x1 = data.east, y0 = data.south, y1 = data.north;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.fillStyle = "rgba(255,255,255,0.052)";
    ctx.strokeStyle = "rgba(255,255,255,0.20)";
    ctx.lineWidth = 1.1;
    function drawPolygon(rings) {
      if (!rings || !rings.length) return;
      ctx.beginPath();
      for (var r = 0; r < rings.length; r++) {
        var ring = rings[r];
        if (!ring || ring.length < 3) continue;
        for (var i = 0; i < ring.length; i++) {
          var pt = ring[i];
          var x = (pt[0] - x0) / (x1 - x0) * W;
          var y = (y1 - pt[1]) / (y1 - y0) * H;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.closePath();
      }
      ctx.fill("evenodd");
      ctx.stroke();
    }
    for (var n = 0; n < feats.length; n++) {
      var geom = feats[n] && feats[n].geometry;
      if (!geom || !geom.coordinates) continue;
      if (geom.type === "Polygon") {
        drawPolygon(geom.coordinates);
      } else if (geom.type === "MultiPolygon") {
        for (var p = 0; p < geom.coordinates.length; p++) drawPolygon(geom.coordinates[p]);
      }
    }
    var tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    tex.needsUpdate = true;
    return tex;
  }

  function buildGlowTexture() {
    var s = 128;
    var c = document.createElement("canvas");
    c.width = c.height = s;
    var ctx = c.getContext("2d");
    if (!ctx) return null;
    var g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, "rgba(255,255,255,0.95)");
    g.addColorStop(0.16, "rgba(255,255,255,0.62)");
    g.addColorStop(0.42, "rgba(255,255,255,0.18)");
    g.addColorStop(0.78, "rgba(255,255,255,0.03)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    var tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function panelInset() {
    if (!panel || !stageEl) return 0;
    var sr = stageEl.getBoundingClientRect();
    if (!sr.width || sr.width <= 900) return 0;
    var pr = panel.getBoundingClientRect();
    if (!pr.width) return 0;
    return Math.max(0, pr.right - sr.left);
  }

  function applyViewShift(w, h) {
    var inset = panelInset();
    if (!camera) return;
    if (inset > 0) {
      var shift = Math.min(inset * 0.5, w * 0.16);
      camera.setViewOffset(w, h, -shift, 0, w, h);
    } else {
      camera.clearViewOffset();
    }
  }

  function fitDistance(aspect) {
    var vTan = Math.tan(camera.fov * Math.PI / 360);
    var contentH = MAP_D * Math.sin(ELEVATION) + (BASE_H + MAX_H + 0.35) * Math.cos(ELEVATION);
    var dH = contentH / (2 * vTan);
    var dW = (MAP_W + 0.4) / (2 * vTan * Math.max(0.35, aspect));
    return Math.max(dH, dW);
  }

  function fitView(keepAngle) {
    if (!camera || !controls) return;
    var w = stageEl.clientWidth, h = stageEl.clientHeight;
    if (!w || !h) return;
    var aspect = w / h;
    camera.aspect = aspect;
    applyViewShift(w, h);
    var d = fitDistance(aspect);
    controls.maxDistance = Math.max(44, d * 1.5);
    var sph = new THREE.Spherical();
    if (keepAngle) {
      sph.setFromVector3(camera.position.clone().sub(controls.target));
    } else {
      sph.phi = PHI;
      sph.theta = THETA;
    }
    sph.radius = d;
    camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(sph));
    controls.update();
    state.needsRender = true;
  }

  function onResize() {
    if (!renderer || !camera || !controls) return;
    var w = stageEl.clientWidth, h = stageEl.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    applyViewShift(w, h);
    if (!state.userAdjusted) fitView(true);
    else { controls.update(); state.needsRender = true; }
  }

  function resetView() {
    if (!controls || !camera) return;
    state.userAdjusted = false;
    fitView(false);
  }

  function updateRamp() {
    if (!ramp) return;
    var def = paletteDefs[state.palette];
    if (!def) return;
    var stops = [];
    for (var s = 0; s < 9; s++) {
      var rel = s / 8;
      var idx = Math.round(Math.pow(rel, def.colorGamma) * 127);
      var r = def.srgb[idx * 3], g = def.srgb[idx * 3 + 1], b = def.srgb[idx * 3 + 2];
      stops.push("rgb(" + Math.round(r * 255) + ", " + Math.round(g * 255) + ", " + Math.round(b * 255) + ")");
    }
    ramp.style.background = "linear-gradient(90deg, " + stops.join(", ") + ")";
  }

  function syncTabs() {
    for (var i = 0; i < tabs.length; i++) {
      var on = tabs[i].getAttribute("data-kde-dim") === state.dim;
      tabs[i].classList.toggle("is-on", on);
      tabs[i].setAttribute("aria-selected", on ? "true" : "false");
    }
  }

  function applyLook() {
    var def = paletteDefs[state.palette];
    if (!def) return;
    if (baseMaterial) baseMaterial.color.setHex(def.edge).convertSRGBToLinear();
    if (lights) {
      lights.sun.color.setHex(def.sun).convertSRGBToLinear();
      lights.hemi.color.setHex(def.hemiSky).convertSRGBToLinear();
      lights.hemi.groundColor.setHex(def.hemiGround).convertSRGBToLinear();
      lights.rim.color.setHex(def.rim).convertSRGBToLinear();
    }
  }

  function syncPaletteButtons() {
    for (var i = 0; i < paletteBtns.length; i++) {
      var on = paletteBtns[i].getAttribute("data-kde-palette") === state.palette;
      paletteBtns[i].classList.toggle("is-on", on);
      paletteBtns[i].setAttribute("aria-pressed", on ? "true" : "false");
    }
  }

  function setPalette(name) {
    if (!PALETTE_LOOK[name]) return;
    state.palette = name;
    view.setAttribute("data-kde-palette", name);
    syncPaletteButtons();
    if (!state.ready || !mesh) return;
    applyLook();
    applySelection();
  }

  function syncChips() {
    if (!chipWrap) return;
    var btns = chipWrap.querySelectorAll(".kde3d-chip");
    for (var i = 0; i < btns.length; i++) {
      var val = btns[i].getAttribute("data-kde-group");
      var on = state.selected < 0 ? val === "all" : val === String(state.selected);
      btns[i].classList.toggle("is-on", on);
      btns[i].setAttribute("aria-pressed", on ? "true" : "false");
    }
  }

  function makeChip(label, value, title, isAll) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "kde3d-chip" + (isAll ? " kde3d-chip-all" : "");
    btn.setAttribute("data-kde-group", String(value));
    btn.setAttribute("aria-pressed", "false");
    btn.title = title || label;
    var span = document.createElement("span");
    span.textContent = label;
    btn.appendChild(span);
    return btn;
  }

  function buildChips() {
    if (!chipWrap) return;
    chipWrap.textContent = "";
    var list = activeGroupList();
    chipWrap.appendChild(makeChip("全部", "all", "全部" + (state.dim === "batch" ? "批次" : "类别"), true));
    for (var i = 0; i < list.length; i++) {
      var gi = list[i];
      var g = groups[gi];
      chipWrap.appendChild(makeChip(g.short || g.name || "分组", gi, g.name || g.short || "", false));
    }
    syncChips();
  }

  function applySelection() {
    if (!mesh || !paletteDefs[state.palette]) return;
    var def = paletteDefs[state.palette];
    var rels = state.selected < 0 ? totalRel : loadGroupRel(state.selected);
    var lut = def.lut;
    var gamma = def.colorGamma;
    var mArr = mesh.instanceMatrix.array;
    var cArr = mesh.instanceColor.array;
    var gPos = glowGeom.attributes.position.array;
    var gCol = glowGeom.attributes.color.array;
    var count = 0;
    for (var i = 0; i < landCount; i++) {
      var rel = rels[i];
      if (!(rel > 0)) rel = 0; else if (rel > 1) rel = 1;
      var h = BASE_H + MAX_H * Math.pow(rel, HEIGHT_GAMMA);
      var o = i * 16;
      mArr[o + 5] = h;
      mArr[o + 13] = h * 0.5;
      var t = Math.pow(rel, gamma);
      var idx = t >= 1 ? 127 : Math.round(t * 127);
      var r = lut[idx * 3], g = lut[idx * 3 + 1], b = lut[idx * 3 + 2];
      cArr[i * 3] = r; cArr[i * 3 + 1] = g; cArr[i * 3 + 2] = b;
      if (rel >= GLOW_MIN) {
        gPos[count * 3] = xArr[i];
        gPos[count * 3 + 1] = h + 0.04;
        gPos[count * 3 + 2] = zArr[i];
        gCol[count * 3] = r; gCol[count * 3 + 1] = g; gCol[count * 3 + 2] = b;
        count++;
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    glowGeom.setDrawRange(0, count);
    glowGeom.attributes.position.needsUpdate = true;
    glowGeom.attributes.color.needsUpdate = true;
    if (renderer) renderer.shadowMap.needsUpdate = true;
    state.needsRender = true;
    updateRamp();
  }

  function setDim(dim) {
    if (dim !== "category" && dim !== "batch") return;
    if (dim === state.dim) return;
    if (!state.ready) return;
    state.dim = dim;
    state.selected = -1;
    syncTabs();
    buildChips();
    applySelection();
  }

  function setSelected(gi) {
    if (!state.ready) return;
    state.selected = gi;
    syncChips();
    applySelection();
  }

  function fail(message) {
    state.ready = false;
    state.failed = true;
    state.active = false;
    view.classList.remove("is-ready");
    view.classList.add("is-fallback");
    if (fallback) {
      fallback.hidden = false;
      fallback.textContent = message;
    }
    stopLoop();
  }

  function renderFrame() {
    state.raf = 0;
    if (!state.ready || !state.active || !state.onScreen || document.hidden) return;
    var moved = controls.update();
    if (moved || state.needsRender) {
      renderer.render(scene, camera);
      state.needsRender = false;
    }
    state.raf = window.requestAnimationFrame(renderFrame);
  }

  function startLoop() {
    if (!state.ready || !state.active || !state.onScreen || document.hidden || state.raf) return;
    state.raf = window.requestAnimationFrame(renderFrame);
  }

  function stopLoop() {
    if (state.raf) window.cancelAnimationFrame(state.raf);
    state.raf = 0;
  }

  function refreshLoop() {
    if (state.ready && state.active && state.onScreen && !document.hidden) startLoop();
    else stopLoop();
  }

  function init() {
    if (!THREE) throw new Error("Three.js 未加载");
    if (!data) throw new Error("三维核密度网格未加载");
    if (!THREE.OrbitControls) throw new Error("OrbitControls 未加载");
    var cols = data.cols | 0, rows = data.rows | 0;
    if (!cols || !rows) throw new Error("三维核密度网格尺寸无效");
    CELLS = cols * rows;
    if (!data.total) throw new Error("三维核密度总量网格缺失");

    KX = 111.32 * Math.cos(35 * Math.PI / 180);
    KY = 110.57;
    if (!(data.east > data.west) || !(data.north > data.south)) throw new Error("三维核密度范围无效");
    SCALE = MAP_W / ((data.east - data.west) * KX);
    MAP_D = (data.north - data.south) * KY * SCALE;
    CW = ((data.east - data.west) / cols) * KX * SCALE;
    CD = ((data.north - data.south) / rows) * KY * SCALE;

    var bytes = base64Bytes(data.total.data);
    if (bytes.length !== CELLS * 2) throw new Error("三维核密度网格字节数无效");
    var dv = new DataView(bytes.buffer);
    var rawRel = new Float32Array(CELLS);
    var land = [];
    for (var q = 0; q < CELLS; q++) {
      var v = dv.getUint16(q * 2, true);
      if (v > 0) {
        rawRel[land.length] = (v - 1) / 65534;
        land.push(q);
      }
    }
    landCount = land.length;
    if (!landCount) throw new Error("三维核密度网格为空");
    totalRel = rawRel.subarray(0, landCount);
    landCells = new Int32Array(landCount);
    xArr = new Float32Array(landCount);
    zArr = new Float32Array(landCount);
    for (var li = 0; li < landCount; li++) {
      var qq = land[li];
      landCells[li] = qq;
      var col = qq % cols;
      var row = (qq / cols) | 0;
      xArr[li] = ((col + 0.5) - cols / 2) * CW;
      zArr[li] = -((row + 0.5) - rows / 2) * CD;
    }

    buildGroupMeta();
    buildPaletteDefs();
    for (var gi = 0; gi < groups.length; gi++) {
      if (groups[gi].kind === "category" || groups[gi].kind === "batch") loadGroupRel(gi);
    }

    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(30, 1, 0.1, 140);
    camera.position.set(0, 10, 18);

    var hemi = new THREE.HemisphereLight(0xd9e9e6, 0x1a140f, 1.16);
    hemi.color.convertSRGBToLinear();
    hemi.groundColor.convertSRGBToLinear();
    hemi.position.set(0, 12, 0);
    scene.add(hemi);
    var sun = new THREE.DirectionalLight(0xfff4df, 1.22);
    sun.color.convertSRGBToLinear();
    sun.position.set(8, 12.5, 7);
    sun.target.position.set(0, 0.9, 0);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -11;
    sun.shadow.camera.right = 11;
    sun.shadow.camera.top = 11;
    sun.shadow.camera.bottom = -11;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 42;
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.018;
    scene.add(sun);
    scene.add(sun.target);
    var rim = new THREE.DirectionalLight(0x7fc9b4, 0.56);
    rim.color.convertSRGBToLinear();
    rim.position.set(-8, 4, 7);
    scene.add(rim);
    lights = { hemi: hemi, sun: sun, rim: rim };

    var baseTex = buildBaseTexture();
    if (baseTex) {
      baseMaterial = new THREE.MeshBasicMaterial({
        map: baseTex, transparent: true, depthWrite: false, opacity: 1,
        color: new THREE.Color(0x9bb8a3).convertSRGBToLinear()
      });
      var basePlane = new THREE.Mesh(new THREE.PlaneGeometry(MAP_W, MAP_D), baseMaterial);
      basePlane.rotation.x = -Math.PI / 2;
      basePlane.position.y = -0.012;
      basePlane.renderOrder = 0;
      scene.add(basePlane);
    }

    var shadowMat = new THREE.ShadowMaterial({ opacity: 0.34, transparent: true, depthWrite: false });
    var shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(MAP_W * 2.4, MAP_D * 2.4), shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -0.006;
    shadowPlane.receiveShadow = true;
    shadowPlane.renderOrder = 1;
    scene.add(shadowPlane);

    var boxGeo = new THREE.BoxGeometry(1, 1, 1);
    var boxMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    mesh = new THREE.InstancedMesh(boxGeo, boxMat, landCount);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    var mArr = mesh.instanceMatrix.array;
    var boxW = CW * BOX_FILL, boxD = CD * BOX_FILL;
    for (var mi = 0; mi < landCount; mi++) {
      var mo = mi * 16;
      mArr[mo] = boxW;
      mArr[mo + 5] = 1;
      mArr[mo + 10] = boxD;
      mArr[mo + 12] = xArr[mi];
      mArr[mo + 13] = 0.5;
      mArr[mo + 14] = zArr[mi];
      mArr[mo + 15] = 1;
    }
    mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    if (mesh.instanceColor) mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceMatrix.needsUpdate = true;
    scene.add(mesh);

    glowGeom = new THREE.BufferGeometry();
    glowGeom.setAttribute("position", new THREE.BufferAttribute(new Float32Array(landCount * 3), 3));
    glowGeom.setAttribute("color", new THREE.BufferAttribute(new Float32Array(landCount * 3), 3));
    glowGeom.setDrawRange(0, 0);
    var glowMaterial = new THREE.PointsMaterial({
      size: 0.36, map: buildGlowTexture(), transparent: true, opacity: 0.5,
      depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending,
      vertexColors: true, sizeAttenuation: true
    });
    var glow = new THREE.Points(glowGeom, glowMaterial);
    glow.frustumCulled = false;
    glow.renderOrder = 3;
    scene.add(glow);

    controls = new THREE.OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.rotateSpeed = 0.55;
    controls.zoomSpeed = 0.7;
    controls.minDistance = 6.5;
    controls.maxDistance = 44;
    controls.minPolarAngle = 0.36;
    controls.maxPolarAngle = 1.48;
    controls.target.set(0, TARGET_Y, 0);
    controls.autoRotate = false;
    controls.addEventListener("start", function () { state.userAdjusted = true; });

    view.addEventListener("click", function (ev) {
      var palBtn = ev.target && ev.target.closest ? ev.target.closest(".kde3d-palette[data-kde-palette]") : null;
      if (palBtn && view.contains(palBtn)) { setPalette(palBtn.getAttribute("data-kde-palette")); return; }
      var tab = ev.target && ev.target.closest ? ev.target.closest("[data-kde-dim]") : null;
      if (tab) { setDim(tab.getAttribute("data-kde-dim")); return; }
      var chip = ev.target && ev.target.closest ? ev.target.closest(".kde3d-chip") : null;
      if (chip && chipWrap && chipWrap.contains(chip)) {
        var val = chip.getAttribute("data-kde-group");
        setSelected(val === "all" ? -1 : parseInt(val, 10));
      }
    });
    canvas.addEventListener("dblclick", function () {
      if (state.ready) resetView();
    });

    canvas.addEventListener("webglcontextlost", function (ev) {
      ev.preventDefault();
      fail("WebGL 绘图上下文已丢失，请刷新页面重试。");
    });

    buildChips();
    syncTabs();
    applyLook();
    syncPaletteButtons();
    applySelection();
    state.ready = true;
    view.classList.add("is-ready");
    view.classList.remove("is-fallback");
    if (fallback) fallback.hidden = true;

    if (window.ResizeObserver) {
      new ResizeObserver(onResize).observe(stageEl);
    } else {
      window.addEventListener("resize", onResize);
    }
    document.addEventListener("visibilitychange", refreshLoop);

    onResize();
    resetView();
    state.needsRender = true;
  }

  function ensureInit() {
    if (state.initialized || state.failed) return;
    state.initialized = true;
    try {
      init();
    } catch (err) {
      if (window.console && console.error) console.error("[kde3d]", err);
      fail("三维核密度图初始化失败，请确认浏览器支持 WebGL 后刷新页面重试。");
    }
  }

  function activate() {
    if (state.active) { refreshLoop(); return; }
    state.active = true;
    state.onScreen = true;
    state.needsRender = true;
    view.hidden = false;
    if (state.failed) { stopLoop(); return; }
    if (!state.initialized && !state.initPending) {
      state.initPending = true;
      window.setTimeout(function () {
        state.initPending = false;
        if (!state.active) return;
        ensureInit();
        if (state.ready) {
          onResize();
          state.needsRender = true;
        }
        refreshLoop();
      }, 30);
    } else if (state.initialized) {
      onResize();
      refreshLoop();
    }
  }

  function deactivate() {
    state.active = false;
    view.hidden = true;
    stopLoop();
  }

  function isKde(ev) {
    return !!(ev && ev.detail && ev.detail.bg === "kde");
  }

  document.addEventListener("atlas:backgroundchange", function (ev) {
    if (isKde(ev)) activate(); else deactivate();
  });

  if (window.IntersectionObserver) {
    var io = new IntersectionObserver(function (entries) {
      for (var i = 0; i < entries.length; i++) {
        if (entries[i].target === stageEl) {
          state.onScreen = entries[i].isIntersecting;
          refreshLoop();
        }
      }
    }, { threshold: 0.0 });
    io.observe(stageEl);
  } else {
    state.onScreen = true;
    window.addEventListener("scroll", function () {
      var r = stageEl.getBoundingClientRect();
      state.onScreen = r.bottom > 0 && r.top < (window.innerHeight || 0);
      refreshLoop();
    }, { passive: true });
  }

  var initial = document.querySelector('.bgswitch-btn[data-bg="kde"]');
  if (initial && initial.classList.contains("is-on")) activate();
})();
