/* ============================================================
   遗脉星河 · 3D 山河引路者
   角色为馆藏插画的圆形贴图，晶体为本地 glTF 2.0。
   全部离线：GLB 以 base64 内联，不发起网络请求。
   ============================================================ */
(function (global) {
  "use strict";

  var HOST_ID = "guide-avatar";
  var CANVAS_ID = "guide-canvas";
  var W = 112, H = 126;

  function b64ToBuffer(b64) {
    var bin = global.atob(b64), len = bin.length, bytes = new Uint8Array(len);
    for (var i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }

  function circleTexture(src) {
    var size = 512, c = document.createElement("canvas");
    c.width = c.height = size;
    var g = c.getContext("2d");
    g.clearRect(0, 0, size, size);
    g.save();
    g.beginPath();
    g.arc(size / 2, size / 2, size / 2 - 2, 0, Math.PI * 2);
    g.closePath();
    g.clip();
    g.drawImage(src, 0, 0, size, size);
    g.restore();
    var tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    return tex;
  }

  /* 用 DataTexture 生成柔光，避免 2D canvas 贴图在 file:// 下污染 WebGL */
  function glowTexture() {
    var s = 128, data = new Uint8Array(s * s * 4);
    for (var y = 0; y < s; y++) {
      for (var x = 0; x < s; x++) {
        var dx = (x + .5) / s - .5, dy = (y + .5) / s - .5;
        var d = Math.min(1, Math.sqrt(dx * dx + dy * dy) * 2);
        var a = Math.pow(1 - d, 2.1);
        var i = (y * s + x) * 4;
        data[i] = 244; data[i + 1] = 220; data[i + 2] = 166;
        data[i + 3] = Math.round(a * 205);
      }
    }
    var tex = new THREE.DataTexture(data, s, s, THREE.RGBAFormat);
    tex.needsUpdate = true;
    return tex;
  }

  function init() {
    var host = document.getElementById(HOST_ID);
    var canvas = document.getElementById(CANVAS_ID);
    if (!host || !canvas || !global.THREE) return;

    var reduce = global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches;

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true, powerPreference: "low-power" });
    } catch (e) {
      host.classList.add("no-webgl");
      return;
    }
    renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 2));
    renderer.setSize(W, H, false);
    renderer.setClearColor(0x000000, 0);
    renderer.outputEncoding = THREE.sRGBEncoding;

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(30, W / H, 0.1, 40);
    camera.position.set(0, 0.34, 7.1);
    camera.lookAt(0, 0.18, 0);

    scene.add(new THREE.AmbientLight(0xfff3dc, 0.9));
    var key = new THREE.DirectionalLight(0xffe9c2, 1.5);
    key.position.set(-2.4, 3.2, 4.2);
    scene.add(key);
    var rim = new THREE.DirectionalLight(0x9fd6cc, 0.85);
    rim.position.set(3.2, -0.4, -2.4);
    scene.add(rim);

    var root = new THREE.Group();
    scene.add(root);

    var aura = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture(), transparent: true, depthWrite: false, opacity: 0.28,
      blending: THREE.AdditiveBlending
    }));
    aura.scale.set(4.3, 4.3, 1);
    aura.position.set(0, 0.32, -1.2);
    root.add(aura);


    /* 人物立绘由 DOM 图片承载（file:// 下绘入 WebGL 会污染画布），
       Three.js 只画环绕的光环、飘带、晶体与粒子。 */
    host.classList.add("is-portrait-ready");
    var portrait = host.querySelector(".guide-fallback");

    var ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.23, 0.008, 8, 120),
      new THREE.MeshBasicMaterial({ color: 0xe3c98f, transparent: true, opacity: 0.62 })
    );
    ring.position.set(0, 0.56, 0.025);
    root.add(ring);
    var ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(1.31, 0.003, 6, 120),
      new THREE.MeshBasicMaterial({ color: 0xa9d3c8, transparent: true, opacity: 0.28 })
    );
    ring2.position.set(0, 0.56, 0.018);
    root.add(ring2);

    /* 飘带 */
    function ribbon(points, color, opacity, radius) {
      var curve = new THREE.CatmullRomCurve3(points.map(function (p) {
        return new THREE.Vector3(p[0], p[1], p[2]);
      }));
      var geo = new THREE.TubeGeometry(curve, 64, radius || 0.011, 5, false);
      var mat = new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: opacity });
      var mesh = new THREE.Mesh(geo, mat);
      root.add(mesh);
      return mesh;
    }
    var ribbonA = ribbon([
      [-1.45, 1.0, 0.12], [-1.7, 0.2, 0.3], [-1.25, -0.72, 0.36],
      [-0.45, -1.05, 0.42], [0.42, -1.18, 0.46], [1.35, -0.92, 0.4]
    ], 0xcfe9df, 0.34);
    var ribbonB = ribbon([
      [1.5, 1.16, 0.1], [1.75, 0.32, 0.26], [1.42, -0.55, 0.32],
      [0.66, -0.96, 0.4], [-0.15, -1.2, 0.44], [-1.1, -1.04, 0.36]
    ], 0xdcc08b, 0.28);

    /* 金色晶体：本地 glTF 2.0 */
    var crystal = new THREE.Group();
    crystal.position.set(0.12, -1.03, 0.72);
    crystal.scale.setScalar(0.62);
    root.add(crystal);

    if (global.SPIRIT_CRYSTAL_B64 && THREE.GLTFLoader) {
      try {
        new THREE.GLTFLoader().parse(b64ToBuffer(global.SPIRIT_CRYSTAL_B64), "", function (gltf) {
          gltf.scene.traverse(function (o) {
            if (o.isMesh && o.material) {
              o.material = new THREE.MeshStandardMaterial({
                color: 0xf4cf72, emissive: 0x8a5a12, emissiveIntensity: 0.72,
                metalness: 0.55, roughness: 0.26, flatShading: true
              });
            }
          });
          crystal.add(gltf.scene);
        }, function () { fallbackCrystal(); });
      } catch (e) { fallbackCrystal(); }
    } else {
      fallbackCrystal();
    }

    function fallbackCrystal() {
      var geo = new THREE.OctahedronGeometry(0.42, 0);
      var mat = new THREE.MeshStandardMaterial({
        color: 0xf4cf72, emissive: 0x8a5a12, emissiveIntensity: 0.8,
        metalness: 0.5, roughness: 0.25, flatShading: true
      });
      crystal.add(new THREE.Mesh(geo, mat));
    }

    var sparkGeo = new THREE.BufferGeometry();
    var count = 46, arr = new Float32Array(count * 3);
    for (var i = 0; i < count; i++) {
      var ang = Math.random() * Math.PI * 2, rad = 1.25 + Math.random() * 0.85;
      arr[i * 3] = Math.cos(ang) * rad;
      arr[i * 3 + 1] = 0.56 + Math.sin(ang) * rad * 0.9;
      arr[i * 3 + 2] = 0.1 + Math.random() * 0.7;
    }
    sparkGeo.setAttribute("position", new THREE.BufferAttribute(arr, 3));
    var sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({
      color: 0xf0d59c, size: 0.035, transparent: true, opacity: 0.7,
      depthWrite: false, blending: THREE.AdditiveBlending
    }));
    root.add(sparks);

    var state = { bob: 0, tilt: 0, spin: 0, scale: 1 };
    var t0 = (global.performance || Date).now();

    /* 只在"真的看得见"时才渲染这个 3D 小光球。
       实测：默认舞台下 #map-guide 是 visibility:hidden，但旧代码照样 60fps 重绘，
       等于每帧都让合成器提交一次（Layerize/Commit），白白吃掉主线程。
       - onScreen 由 IntersectionObserver 维护（滚出视口就停）
       - 样式可见性每 10 帧复查一次（模式切换时最多迟 160ms 生效） */
    var gate = { onScreen: true, shown: true, tick: 0, raf: 0 };

    function stillVisible() {
      if (!gate.onScreen) return false;
      if (global.document && global.document.hidden) return false;
      var cs = global.getComputedStyle ? global.getComputedStyle(host) : null;
      if (!cs) return true;
      if (cs.display === "none" || cs.visibility === "hidden") return false;
      return parseFloat(cs.opacity || "1") > 0.01;
    }

    function loop() {
      gate.raf = global.requestAnimationFrame(loop);
      if (gate.tick++ % 10 === 0) gate.shown = stillVisible();
      if (!gate.shown) return;
      var t = ((global.performance || Date).now() - t0) / 1000;
      var bob = Math.sin(t * 0.95) * 0.055;
      var tilt = Math.sin(t * 0.57) * 0.045;
      root.position.y = bob + state.bob;
      root.rotation.y = tilt + state.tilt;
      root.rotation.z = Math.sin(t * 0.4) * 0.012;
      root.scale.setScalar(state.scale);
      ring.rotation.z = t * 0.18;
      ring2.rotation.z = -t * 0.13;
      crystal.rotation.y = t * 0.85 + state.spin;
      crystal.position.y = -1.03 + Math.sin(t * 1.4) * 0.035;
      sparks.rotation.z = t * 0.045;
      renderer.render(scene, camera);
    }
    loop();

    if (typeof global.IntersectionObserver === "function") {
      new global.IntersectionObserver(function (entries) {
        var e = entries[entries.length - 1];
        gate.onScreen = !!(e && e.isIntersecting);
        gate.shown = stillVisible();
      }, { threshold: 0 }).observe(host);
    }

    if (global.gsap && !reduce) {
      global.gsap.to(state, { spin: Math.PI * 2, duration: 26, repeat: -1, ease: "none" });
    }

    /* ---- 交互：只剩悬停时轻轻抬一下 ----
       筛选栏改成常驻右栏后，小像不再承担「点开面板」的职责；
       留着点击与 aria-expanded 只会让人以为还有可点的东西。 */
    host.addEventListener("mouseenter", function () {
      if (global.gsap && !reduce) {
        global.gsap.to(state, { scale: 1.06, bob: 0.08, duration: 0.35, ease: "power2.out" });
      }
    });
    host.addEventListener("mouseleave", function () {
      if (global.gsap && !reduce) {
        global.gsap.to(state, { scale: 1, bob: 0, duration: 0.45, ease: "power2.out" });
      }
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})(window);
