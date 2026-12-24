/* ============================================================
   遗脉星河 · 非遗地理志
   ------------------------------------------------------------
   四个专题全部由当前项目数据实时计算：
   01 海拔 / 02 气候 / 03 空间聚集 / 04 一项非遗的地理档案。
   这里的筛选状态属于 Explore.state，与地图的 mapState 完全分开。
   ============================================================ */
(function (global) {
  "use strict";

  var ICON = "assets/icons/map/";
  var PFT_NAMES = { forest: "森林", shrub: "灌丛", grass: "草地", crop: "农田", other: "其他" };
  var BATCH = { "1": "第一批", "2": "第二批", "3": "第三批", "4": "第四批", "5": "第五批" };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function fmtInt(n) {
    if (n == null || !Number.isFinite(Number(n))) return "—";
    return Number(n).toLocaleString("en-US");
  }
  function fmtSigned(n) {
    if (n == null || !Number.isFinite(Number(n))) return "—";
    var s = Number(n).toLocaleString("en-US", { maximumFractionDigits: 1 });
    return s.indexOf("-") === 0 ? "−" + s.slice(1) : s;
  }
  function pct(a, b) { return b ? (a / b * 100) : 0; }
  function median(arr) {
    if (!arr.length) return null;
    var a = arr.slice().sort(function (x, y) { return x - y; });
    var m = Math.floor(a.length / 2);
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  }
  function shortName(s, n) {
    s = String(s || "");
    return s.length > (n || 11) ? s.slice(0, n || 11) + "…" : s;
  }
  function catColor(c) { return (c && c.color) || "#a94e3f"; }

  class Gazetteer {
    constructor(explore) {
      this.ex = explore;
      this.root = document.getElementById("gz-themes");
      this._spaceChart = null;
      this._actions = {};
      this._resizeBound = false;
    }

    init() {
      if (!this.root) return;
      var self = this;
      /* 专题章节只跟随筛选条件（海拔/气候/植被/类别/地区），
         不跟随搜索框里的文字——否则每敲一个字都要重建这 2800px 的版面，
         既卡顿，也会让搜索框上方的高度忽大忽小、把页面顶得乱跳。 */
      this.ex.onChange = function (core) { self.render(core); };
      this.render(this.ex.matchedCore || this.ex.matched);
      /* 首屏概览的四组数字也数一遍 */
      var hero = document.querySelector(".hero-stats");
      if (hero) this._countIn(hero);
    }

    /* ---------------- 数字跳动 ----------------
       进视口时把 [data-count] 从 0 数到目标值，方便一眼看出量级；
       带 data-prefix / data-suffix 可保留单位与说明文字。 */
    _observeNumbers() {
      var self = this;
      if (this._io) { try { this._io.disconnect(); } catch (e) {} this._io = null; }
      var host = this.root;
      if (!host) return;
      if (!global.IntersectionObserver) { this._fillNumbers(host); return; }
      var io = new global.IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          io.unobserve(en.target);
          en.target.classList.add("is-in");
          self._countIn(en.target);
        });
      }, { threshold: 0.12, rootMargin: "0px 0px -10% 0px" });
      var blocks = host.querySelectorAll(".gz-theme");
      Array.prototype.forEach.call(blocks, function (s) { io.observe(s); });
      var index = document.getElementById("gz-index");
      if (index) io.observe(index);
      this._io = io;
    }

    _fillNumbers(scope) {
      if (!scope || !scope.querySelectorAll) return;
      Array.prototype.forEach.call(scope.querySelectorAll("[data-count]"), function (el) {
        el.textContent = (el.getAttribute("data-prefix") || "") +
          fmtInt(el.getAttribute("data-count")) + (el.getAttribute("data-suffix") || "");
      });
    }

    _countIn(scope) {
      var self = this;
      if (!scope || !scope.querySelectorAll) return;
      var reduce = global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduce) { this._fillNumbers(scope); return; }
      Array.prototype.forEach.call(scope.querySelectorAll("[data-count]"), function (el) {
        self._countOne(el);
      });
    }

    _countOne(el) {
      var target = Number(el.getAttribute("data-count"));
      if (!Number.isFinite(target)) return;
      var prefix = el.getAttribute("data-prefix") || "";
      var suffix = el.getAttribute("data-suffix") || "";
      var dur = target > 2000 ? 1400 : target > 200 ? 1050 : 700;
      var t0 = 0;
      if (el._raf) global.cancelAnimationFrame(el._raf);
      function frame(now) {
        if (!t0) t0 = now;
        var p = Math.min(1, (now - t0) / dur);
        var e = 1 - Math.pow(1 - p, 3);
        el.textContent = prefix + fmtInt(Math.round(target * e)) + suffix;
        if (p < 1) el._raf = global.requestAnimationFrame(frame);
        else el._raf = 0;
      }
      el._raf = global.requestAnimationFrame(frame);
    }

    /* ---------------- 数据 ---------------- */
    _pool(matched) {
      return (matched || []).filter(function (it) { return it && it.e; });
    }

    _topByCount(list, keyFn) {
      var map = {};
      list.forEach(function (it) { var k = keyFn(it); if (k) map[k] = (map[k] || 0) + 1; });
      var best = null;
      Object.keys(map).forEach(function (k) { if (!best || map[k] > best.n) best = { key: k, n: map[k] }; });
      return best;
    }

    render(matched) {
      if (!this.root) return;
      if (this._spaceChart) { try { this._spaceChart.dispose(); } catch (e) {} this._spaceChart = null; }
      this._actions = {};
      var all = this.ex.items || [];
      var pool = this._pool(matched);
      if (!pool.length) {
        this.root.innerHTML = '<div class="gz-empty"><b>当前条件下没有带环境记录的项目</b><p>试着放宽海拔、气温或降水区间，或清空地理志筛选。</p><button type="button" class="gz-cta" data-cta="reset">清空地理志筛选</button></div>';
        this._bind();
        return;
      }
      this._renderEntrances(pool);
      var html = [
        this._themeElevation(pool, matched),
        this._themeClimate(pool),
        this._themeSpace(pool)
      ].join("");
      this.root.innerHTML = html;
      this._bind();
      this._mountSpaceMap(pool);
      this._observeNumbers();
    }

    /* ---------------- 四章入口 ---------------- */
    _renderEntrances(pool) {
      var host = document.getElementById("gz-entrance-list");
      if (!host) return;
      var elev = pool.filter(function (it) { return it.e.elev != null; }).length;
      var climate = pool.filter(function (it) { return it.e.tavg != null && it.e.prec != null; }).length;
      var space = pool.filter(function (it) { return it.e.kde != null && it.e.kde >= 3; }).length;
      var total = (this.ex.items || []).length;
      var note = document.getElementById("hero-total");
      if (note) { note.textContent = fmtInt(total); note.setAttribute("data-count", String(total)); }
      var items = [
        {
          n: "01", en: "ALTITUDE", title: "海拔 · 高度", href: "#chapter-elev",
          text: "从 −5 m 的珠江三角洲到 5,579 m 的帕米尔高原，看项目怎样沿高度分层。",
          metric: fmtInt(elev) + " 条有海拔记录", glyph: 1
        },
        {
          n: "02", en: "CLIMATE", title: "气候 · 水土", href: "#chapter-climate",
          text: "把年均气温与年降水放在一张图上，读材料、节令与聚落的生存背景。",
          metric: fmtInt(climate) + " 条有气候记录", glyph: 2
        },
        {
          n: "03", en: "CLUSTERS", title: "空间 · 聚集", href: "#chapter-space",
          text: "KDE 热点叠在地形上：为什么项目总在河谷、平原与交通线附近连成带。",
          metric: fmtInt(space) + " 条位于等级 3–4", glyph: 3
        }
      ];
      host.innerHTML = items.map(function (it) {
        return '<a class="gz-entry' + (it.dark ? " is-dark" : "") + '" href="' + it.href + '" data-num="' + it.n + '">' +
          '<span class="gz-entry-top"><span class="gz-entry-num">' + it.n + '</span><span class="gz-entry-en">' + it.en + '</span></span>' +
          '<span class="gz-entry-glyph" aria-hidden="true">' + this._entryGlyph(it.glyph) + "</span>" +
          "<h4>" + it.title + "</h4><p>" + it.text + "</p>" +
          '<span class="gz-entry-metric"><b data-count="' + it.metric.split(" ")[0].replace(/[^0-9]/g, "") + '">' + it.metric.split(" ")[0] + "</b> " + it.metric.split(" ").slice(1).join(" ") + "</span>" +
          '<span class="gz-entry-arrow" aria-hidden="true">↓</span></a>';
      }, this).join("");
    }

    _entryGlyph(n) {
      if (n === 1) return '<svg viewBox="0 0 48 48"><path d="M3 38 14 20l7 11 7-18 17 25Z"/><path d="M10 38c3-5 6-8 10-10M27 38c3-4 6-6 9-8"/><path d="M3 43h42"/></svg>';
      if (n === 2) return '<svg viewBox="0 0 48 48"><circle cx="30" cy="17" r="7"/><path d="M30 3v5M30 26v4M16 17h5M39 17h5M20 7l3 3M37 24l3 3M40 7l-3 3M23 24l-3 3"/><path d="M10 32c0-3.3 2.7-6 6-6s6 2.7 6 6H10ZM22 38c0-2.8 2.2-5 5-5s5 2.2 5 5H22Z"/><path d="M14 38v4M28 43v3M36 30v3M18 27v3M33 39v2"/></svg>';
      if (n === 3) return '<svg viewBox="0 0 48 48"><circle cx="12" cy="28" r="4"/><circle cx="26" cy="15" r="4"/><circle cx="38" cy="30" r="4"/><circle cx="22" cy="37" r="3"/><path d="M15.5 25.5 22.5 18M29 17.5l5.5 9.5M17 30l2.5 4.5M30 33l5-1.5"/><path d="M3 43c8-4 13-2 20-5s13-2 22 2"/></svg>';
      return '<svg viewBox="0 0 48 48"><path d="M9 5h23l8 8v30H9Z"/><path d="M32 5v9h8"/><path d="M15 20h18M15 26h18M15 32h12"/><path d="M15 39h7"/></svg>';
    }

    /* ---------------- 01 海拔 ---------------- */
    _themeElevation(pool, matched) {
      var withElev = pool.filter(function (it) { return it.e.elev != null; });
      if (!withElev.length) return this._emptyTheme("01", "循着海拔，寻找非遗", "当前筛选下没有可用的海拔记录。");
      var sorted = withElev.slice().sort(function (a, b) { return b.e.elev - a.e.elev; });
      var hi = sorted[0], lo = sorted[sorted.length - 1];
      var mid = median(withElev.map(function (it) { return it.e.elev; }));
      var bands = [
        { label: "≤ 0 m", test: function (v) { return v <= 0; } },
        { label: "0–200", test: function (v) { return v > 0 && v <= 200; } },
        { label: "200–500", test: function (v) { return v > 200 && v <= 500; } },
        { label: "500–1k", test: function (v) { return v > 500 && v <= 1000; } },
        { label: "1k–2k", test: function (v) { return v > 1000 && v <= 2000; } },
        { label: "2k–3k", test: function (v) { return v > 2000 && v <= 3000; } },
        { label: "> 3k", test: function (v) { return v > 3000; } }
      ];
      bands.forEach(function (b) { b.n = withElev.filter(function (it) { return b.test(it.e.elev); }).length; });
      var maxBand = Math.max.apply(null, bands.map(function (b) { return b.n; })) || 1;
      var rows = bands.map(function (b) {
        var w = Math.max(1.5, b.n / maxBand * 100);
        var peak = b.label === "> 3k" ? " is-peak" : "";
        return '<div class="gz-ladder-row' + peak + '"><span class="gz-ladder-label">' + b.label +
          '</span><span class="gz-ladder-bar"><i style="width:' + w.toFixed(1) + '%"></i></span><span class="gz-ladder-num" data-count="' + b.n + '">' +
          fmtInt(b.n) + "</span></div>";
      }).join("");
      var over3k = withElev.filter(function (it) { return it.e.elev > 3000; }).length;
      this._actions["elev-high"] = { elev: [3000, 7000], label: "地图已筛选海拔 3,000 m 以上的项目" };
      this._actions["elev-low"] = { elev: [-200, 200], label: "地图已筛选海拔 200 m 以下的项目" };

      return '<article class="gz-theme" id="chapter-elev" data-num="01">' +
        '<div class="gz-theme-head">' +
          '<div class="gz-theme-kicker"><i></i>CHAPTER 01 · ALTITUDE</div>' +
          '<h3 class="gz-theme-title">循着海拔，寻找非遗</h3>' +
          '<div class="gz-finding">最高的是 <b>' + esc(hi.r.name) + "</b>（" + esc(hi.r.province || "—") + "，" + fmtInt(hi.e.elev) + " m），最低的是 <b>" + esc(lo.r.name) + "</b>（" + esc(lo.r.province || "—") + "，" + fmtInt(lo.e.elev) + " m）。<span>中位海拔 " + fmtInt(mid) + " m · " + fmtInt(withElev.length) + " 条有海拔记录</span></div>" +
          '<div class="gz-theme-actions"><button type="button" class="gz-cta" data-cta="elev-high">' + this._arrow() + '在地图中看 3,000 m 以上</button><button type="button" class="gz-cta" data-cta="elev-low">看 200 m 以下</button></div>' +
        '</div>' +
        '<div class="gz-theme-main">' +
          '<div class="gz-visual"><div class="gz-visual-head"><b>海拔分布</b><span data-count="' + withElev.length + '" data-prefix="N = ">N = ' + fmtInt(withElev.length) + "</span></div>" +
            '<div class="gz-ladder">' + rows + "</div>" +
            '<div class="gz-ladder-scale"><span>0</span><span>' + fmtInt(maxBand) + " 项</span></div>" +
            '<p class="gz-visual-note">按保护单位代表点海拔分带；3,000 m 以上 ' + fmtInt(over3k) + " 项，占 " + pct(over3k, withElev.length).toFixed(1) + "%。</p></div>" +
          '<div class="gz-projects">' + this._projectCard(hi, "海拔 " + fmtInt(hi.e.elev) + " m") + this._projectCard(lo, "海拔 " + fmtInt(lo.e.elev) + " m") + "</div>" +
        "</div></article>";
    }

    /* ---------------- 02 气候 ---------------- */
    _themeClimate(pool) {
      var withC = pool.filter(function (it) { return it.e.tavg != null && it.e.prec != null; });
      if (!withC.length) return this._emptyTheme("02", "气候与文化的交汇", "当前筛选下没有同时具备气温与降水记录的项目。");
      var wet = withC.slice().sort(function (a, b) { return b.e.prec - a.e.prec; })[0];
      var dry = withC.slice().sort(function (a, b) { return a.e.prec - b.e.prec; })[0];
      var warm = withC.slice().sort(function (a, b) { return b.e.tavg - a.e.tavg; })[0];
      var cold = withC.slice().sort(function (a, b) { return a.e.tavg - b.e.tavg; })[0];
      var n = withC.length;
      var step = Math.max(1, Math.ceil(n / 260));
      var dots = [];
      for (var i = 0; i < n; i += step) {
        var it = withC[i];
        var x = 64 + (it.e.tavg + 20) / 50 * 366;
        var y = 222 - it.e.prec / 3000 * 204;
        dots.push('<circle class="dot" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="1.6" fill="#8a6a45"></circle>');
      }
      function mark(it, color) {
        var x = 64 + (it.e.tavg + 20) / 50 * 366;
        var y = 222 - it.e.prec / 3000 * 204;
        return { x: x, y: y, color: color };
      }
      var mw = mark(wet, "#a94e3f"), md = mark(dry, "#2f6c62");
      var svg = '<svg class="gz-climate" viewBox="0 0 460 260" role="img" aria-label="年均气温与年降水量散点图">' +
        [0, 1000, 2000, 3000].map(function (v) {
          var y = 222 - v / 3000 * 204;
          var lab = v === 3000 ? "3,000 mm" : fmtInt(v);
          return '<line class="grid" x1="64" y1="' + y + '" x2="430" y2="' + y + '"></line><text x="8" y="' + (y + 3) + '" text-anchor="start">' + lab + "</text>";
        }).join("") +
        [-20, -10, 0, 10, 20, 30].map(function (v) {
          var x = 64 + (v + 20) / 50 * 366;
          return '<line class="grid" x1="' + x + '" y1="18" x2="' + x + '" y2="222"></line><text x="' + x + '" y="240" text-anchor="middle">' + v + "</text>";
        }).join("") +
        '<line class="axis" x1="64" y1="222" x2="430" y2="222"></line><line class="axis" x1="64" y1="18" x2="64" y2="222"></line>' +
        dots.join("") +
        '<circle class="dot-hi" cx="' + mw.x + '" cy="' + mw.y + '" r="4.2"></circle>' +
        '<circle class="dot-hi" cx="' + md.x + '" cy="' + md.y + '" r="4.2" style="stroke:#2f6c62"></circle>' +
        '<text class="label" x="' + Math.min(420, mw.x + 7) + '" y="' + Math.max(14, mw.y - 6) + '">' + esc(shortName(wet.r.name, 9)) + "</text>" +
        '<text class="label" x="' + Math.min(420, md.x + 7) + '" y="' + Math.max(14, md.y - 6) + '">' + esc(shortName(dry.r.name, 9)) + "</text>" +
        '<text x="430" y="254" text-anchor="end" class="label">年均气温 ℃ →</text>' +
        "</svg>";
      this._actions["climate-wet"] = { precip: [Math.max(0, wet.e.prec - 300), 3000], label: "地图已筛选年降水 " + fmtInt(Math.max(0, wet.e.prec - 300)) + " mm 以上" };
      this._actions["climate-dry"] = { precip: [0, Math.min(3000, dry.e.prec + 300)], label: "地图已筛选年降水 " + fmtInt(Math.min(3000, dry.e.prec + 300)) + " mm 以下" };

      return '<article class="gz-theme is-reverse" id="chapter-climate" data-num="02">' +
        '<div class="gz-theme-head">' +
          '<div class="gz-theme-kicker"><i></i>CHAPTER 02 · CLIMATE</div>' +
          '<h3 class="gz-theme-title">气候写下的材料与节令</h3>' +
          '<div class="gz-finding">最湿的是 <b>' + esc(wet.r.name) + "</b>（年降水 " + fmtInt(wet.e.prec) + " mm，年均温 " + fmtSigned(wet.e.tavg) + " ℃）；最干的是 <b>" + esc(dry.r.name) + "</b>（" + fmtInt(dry.e.prec) + " mm）。<span>" + fmtInt(n) + " 条同时有气温与降水记录 · 最高温 " + fmtSigned(warm.e.tavg) + " ℃ · 最低温 " + fmtSigned(cold.e.tavg) + " ℃</span></div>" +
          '<div class="gz-theme-actions"><button type="button" class="gz-cta" data-cta="climate-wet">' + this._arrow() + '在地图中看多雨区</button><button type="button" class="gz-cta" data-cta="climate-dry">看少雨区</button></div>' +
        '</div>' +
        '<div class="gz-theme-main">' +
          '<div class="gz-visual"><div class="gz-visual-head"><b>气温 × 降水</b><span>1981–2010 年均值</span></div>' + svg +
            '<p class="gz-visual-note">每个点是一个项目，颜色只区分极端案例；散点抽样显示 ' + fmtInt(Math.ceil(n / step)) + " / " + fmtInt(n) + " 条，避免过密。</p></div>" +
          '<div class="gz-projects">' + this._projectCard(wet, "降水 " + fmtInt(wet.e.prec) + " mm · " + fmtSigned(wet.e.tavg) + " ℃") + this._projectCard(dry, "降水 " + fmtInt(dry.e.prec) + " mm · " + fmtSigned(dry.e.tavg) + " ℃") + "</div>" +
        "</div></article>";
    }

    /* ---------------- 03 空间 ---------------- */
    _themeSpace(pool) {
      var withKde = pool.filter(function (it) { return it.e.kde != null && it.e.kde > 0; });
      var high = withKde.filter(function (it) { return it.e.kde >= 3; });
      var topProv = this._topByCount(high, function (it) { return it.r.province; });
      var topCat = this._topByCount(high, function (it) { return it.cat; });
      var cat = topCat ? this.ex.catByKey[topCat.key] : null;
      if (topCat) {
        this._actions["space-cat"] = { cats: [topCat.key], label: "地图已高亮高密度区最常见的「" + (cat ? cat.name : "类别") + "」" };
      }
      this._actions["terrain"] = { bg: "terrain", label: "已切换地形背景 · 高密度点仍保留在地图上" };
      var topProjects = high.slice().sort(function (a, b) { return b.e.kde - a.e.kde; }).slice(0, 2);
      if (!topProjects.length) topProjects = pool.slice(0, 2);
      var finding;
      if (high.length) {
        finding = "在 " + fmtInt(withKde.length) + " 条有 KDE 记录的项目中，<b>" + fmtInt(high.length) + "</b> 条落在等级 3–4 的高密度区" +
          (topProv ? "；<b>" + esc(topProv.key) + "</b> 最多（" + fmtInt(topProv.n) + " 条）" : "") + "。<span>KDE 只描述点位聚集，不代表项目数量或文化重要性。</span>";
      } else {
        finding = "当前筛选下没有等级 3–4 的 KDE 热点。<span>可放宽环境条件后再看。</span>";
      }
      return '<article class="gz-theme is-space" id="chapter-space" data-num="03">' +
        '<div class="gz-theme-head">' +
          '<div class="gz-theme-kicker"><i></i>CHAPTER 03 · SPATIAL CLUSTERS</div>' +
          '<h3 class="gz-theme-title">山川之间的文化印记</h3>' +
          '<div class="gz-finding">' + finding + '</div>' +
          '<div class="gz-theme-actions"><button type="button" class="gz-cta" data-cta="terrain">' + this._arrow() + '在地形背景中查看</button>' +
          (topCat ? '<button type="button" class="gz-cta" data-cta="space-cat">聚焦' + esc(cat ? cat.name : "主要类别") + '</button>' : "") +
          '</div>' +
        '</div>' +
        '<div class="gz-theme-main">' +
          '<div class="gz-visual"><div class="gz-visual-head"><b>KDE 热点 · 等级 3–4</b><span data-count="' + high.length + '" data-suffix=" 项">' + fmtInt(high.length) + " 项</span></div>" +
            '<div class="gz-space-map" id="gz-space-map"></div>' +
            '<p class="gz-visual-note">高斯核 120 km、10 km 网格；点色越暖表示密度等级越高。底图为行政区划，不修改边界。</p></div>' +
          '<div class="gz-projects">' + topProjects.map(function (it) {
            return this._projectCard(it, "KDE 等级 " + (it.e.kde || "—") + " · " + (it.r.province || "—"));
          }, this).join("") + "</div>" +
        "</div></article>";
    }

    _projectCard(it, metric) {
      if (!it) return "";
      var c = this.ex.catByKey[it.cat];
      return '<button type="button" class="gz-project" data-project="' + esc(it.id) + '">' +
        '<img src="' + ICON + esc(it.cat || "literature") + '.webp?v=4" alt="" loading="lazy" decoding="async">' +
        '<span class="gz-project-body"><span class="gz-project-name">' + esc(it.r.name) + '</span>' +
        '<span class="gz-project-meta">' + esc(c ? c.name : (it.r.category || "—")) + " · " + esc(it.r.province || "—") + "</span>" +
        '<span class="gz-project-metric">' + esc(metric) + "</span></span></button>";
    }

    _emptyTheme(num, title, text) {
      var id = { "01": "chapter-elev", "02": "chapter-climate", "03": "chapter-space" }[num] || "";
      return '<article class="gz-theme" data-num="' + num + '"' + (id ? ' id="' + id + '"' : "") + ">" +
        '<div class="gz-theme-head"><div class="gz-theme-kicker"><i></i>CHAPTER ' + num + "</div>" +
        '<h3 class="gz-theme-title">' + esc(title) + "</h3>" +
        '<p class="gz-theme-intro">' + esc(text) + "</p></div>" +
        '<div class="gz-theme-main"></div></article>';
    }

    _arrow() {
      return '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h9M8.5 4.5 12 8l-3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"></path></svg>';
    }

    /* ---------------- 交互 ---------------- */
    _bind() {
      var self = this;
      if (!this.root || this.root._gzBound) return;
      this.root._gzBound = true;
      this.root.addEventListener("click", function (e) {
        var proj = e.target.closest("[data-project]");
        if (proj) {
          e.preventDefault();
          self.ex.selectRecord(proj.dataset.project, true);
          return;
        }
        var cta = e.target.closest("[data-cta]");
        if (!cta) return;
        e.preventDefault();
        var act = cta.dataset.cta;
        if (act === "reset") { self.ex.resetAtlas(); return; }
        var patch = self._actions[act];
        if (!patch) return;
        if (patch.focus) { self.ex.focusOnItem(patch.focus); return; }
        self.ex.applyMapFilter(patch);
      });
    }

    /* ---------------- KDE 地图 ---------------- */
    _mountSpaceMap(pool) {
      var el = document.getElementById("gz-space-map");
      if (!el) return;
      var high = pool.filter(function (it) { return it.e.kde != null && it.e.kde >= 3 && it.coord; });
      if (!global.echarts || !high.length) {
        el.innerHTML = '<p class="gz-visual-note" style="padding:20px 0">' + (high.length ? "地图组件未载入。" : "当前筛选下没有等级 3–4 的热点。") + "</p>";
        return;
      }
      if (high.length > 1500) high = high.slice(0, 1500);
      var self = this;
      window.setTimeout(function () {
        if (!document.body.contains(el)) return;
        try {
          var chart = global.echarts.init(el, null, { renderer: "canvas" });
          var data = high.map(function (it) {
            var lv = Number(it.e.kde) || 3;
            return {
              name: it.r.name,
              value: [it.lon, it.lat, lv],
              itemStyle: { color: lv >= 4 ? "#a94e3f" : "#b98a4e" }
            };
          });
          chart.setOption({
            backgroundColor: "transparent",
            animation: false,
            tooltip: {
              trigger: "item",
              backgroundColor: "rgba(252,246,234,.97)",
              borderColor: "rgba(120,98,66,.4)",
              textStyle: { color: "#3b3125", fontSize: 11 },
              formatter: function (p) {
                var v = p.value || [];
                return "<b>" + esc(p.name) + "</b><br>KDE 等级 " + v[2] + " · " + fmtSigned(v[0]) + "°E, " + fmtSigned(v[1]) + "°N";
              }
            },
            geo: {
              map: "heritage-china",
              roam: false,
              silent: true,
              layoutCenter: ["50%", "52%"],
              layoutSize: "134%",
              itemStyle: { areaColor: "rgba(126,108,78,.10)", borderColor: "rgba(96,78,50,.42)", borderWidth: 0.7 },
              emphasis: { disabled: true }
            },
            series: [{
              type: "scatter",
              coordinateSystem: "geo",
              data: data,
              symbolSize: function (val) { return 4.2 + Number(val[2] || 3) * 1.6; },
              itemStyle: { opacity: 0.86, borderColor: "rgba(255,250,240,.62)", borderWidth: 0.5 },
              emphasis: { scale: 1.4 }
            }]
          });
          self._spaceChart = chart;
          /* 窗口或断点变化后让热点图跟着容器重算，否则窄屏下画布会溢出 */
          if (!self._resizeBound) {
            self._resizeBound = true;
            var rt = 0;
            global.addEventListener("resize", function () {
              global.clearTimeout(rt);
              rt = global.setTimeout(function () {
                if (self._spaceChart) { try { self._spaceChart.resize(); } catch (e) {} }
              }, 180);
            });
          }
        } catch (err) {
          el.innerHTML = '<p class="gz-visual-note" style="padding:20px 0">热点地图暂时无法绘制：' + esc(err.message) + "</p>";
        }
      }, 30);
    }
  }

  global.Gazetteer = Gazetteer;

  function boot() {
    var ex = global.__explore;
    if (!ex || !ex.items || !ex.items.length) {
      window.setTimeout(boot, 80);
      return;
    }
    if (global.__gazetteer) return;
    var g = new Gazetteer(ex);
    global.__gazetteer = g;
    g.init();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})(window);
