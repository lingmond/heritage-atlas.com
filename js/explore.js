/* ============================================================
   遗脉星河 · 统一点位 / 环境筛选 / 数据探索
   ------------------------------------------------------------
   地图上的点位不再由 ECharts 的散点系列绘制，而是统一投影到
   #points-layer 这一层 canvas：全国按网格聚合、下钻后逐点展开，
   十类用「颜色 + 形状」双重编码，批次视角只换颜色。
   下方探索表与地图共享同一份筛选状态，双向联动。
   ============================================================ */
(function (global) {
  "use strict";

  var PAGE_SIZE = 40;
  var PFT_KEYS = ["forest", "shrub", "grass", "crop", "other"];
  var PFT_NAMES = { forest: "森林", shrub: "灌丛", grass: "草地", crop: "农田", other: "其他" };
  var SHAPE_OF = {
    literature: "circle", music: "ring", dance: "triangle", drama: "triangleDownO",
    quyi: "square", sports: "diamond", finearts: "pentagon", craft: "hexagonO",
    medicine: "octagon", folklore: "shieldO"
  };
  var DEFAULTS = { elev: [-200, 7000], temp: [-20, 30], precip: [0, 3000] };
  var RANGE_CFG = [
    { key: "elev", min: -200, max: 7000, unit: "m" },
    { key: "temp", min: -20, max: 30, unit: "℃" },
    { key: "precip", min: 0, max: 3000, unit: "mm" }
  ];
  var COLUMNS = [
    { key: "name", label: "项目", width: "20%" },
    { key: "category", label: "类别", width: "10%" },
    { key: "region", label: "地区", width: "16%" },
    { key: "unit", label: "保护单位", width: "22%" },
    { key: "elev", label: "海拔", width: "8%" },
    { key: "pft", label: "植被", width: "8%" },
    { key: "tavg", label: "气温", width: "8%" },
    { key: "prec", label: "降水", width: "8%" }
  ];

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function num(v) { var n = Number(v); return Number.isFinite(n) ? n : null; }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function fmtInt(n) { return Number(n || 0).toLocaleString("en-US"); }
  function fmtNum(n, digits) {
    if (n == null || !Number.isFinite(Number(n))) return "—";
    return Number(n).toLocaleString("en-US", { maximumFractionDigits: digits == null ? 0 : digits });
  }
  function fmtSigned(n) {
    if (n == null) return "—";
    var s = fmtNum(n, 1);
    return s.indexOf("-") === 0 ? "−" + s.slice(1) : s;
  }
  function hexA(hex, a) {
    var n = parseInt(String(hex).replace("#", ""), 16);
    if (!Number.isFinite(n)) return "rgba(201,164,92," + a + ")";
    return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
  }
  function batchKey(v) {
    if (v == null) return "";
    var m = String(v).match(/[1-5]/);
    return m ? m[0] : String(v);
  }

  class Explore {
    constructor(opts) {
      opts = opts || {};
      this.data = opts.data || {};
      this.records = (this.data.projects && this.data.projects.records) || [];
      this.map = opts.map || null;
      this.detail = opts.detail || null;
      this.env = opts.env || null;
      this.themeSwitch = opts.themeSwitch || null;
      this.categories = opts.categories || [];
      this.batches = opts.batches || [];
      this.catByKey = {};
      this.categories.forEach(function (c) { this.catByKey[c.key] = c; }, this);
      this.batchById = {};
      this.batches.forEach(function (b) { this.batchById[String(b.batch)] = b; }, this);

      this.stage = document.getElementById("stage");
      this.canvas = document.getElementById("points-layer");
      this.tip = document.getElementById("map-tip");
      this.earth = null;
      this.ctx = null;
      this.items = [];
      this.byItem = new Map();
      this.matched = [];
      this.matchedMap = [];
      this.sorted = [];
      this.onChange = null;
      this.onSelect = null;
      this._icons = {};
      this._iconReady = false;
      this.pages = 1;
      this._hits = [];
      this._raf = 0;
      this._last = 0;
      this._dirty = true;
      this._W = 0;
      this._H = 0;
      this._dpr = 1;
      this._proj = null;
      this._colgroup = null;
      this._down = null;
      this._selectedPage = 1;
      this._toastT = 0;
      this._roamAt = 0;
      this._frameT = 0;
      /* 两套独立状态：
         state    —— 下方「非遗地理志」的专题筛选（类别/省份/搜索/海拔/植被/气温/降水）
         mapState —— 只作用于地图的环境筛选与图例高亮
         二者共享底层数据，但互不写入对方。 */
      this.state = {
        cats: new Set(),
        elev: DEFAULTS.elev.slice(), pft: new Set(PFT_KEYS),
        temp: DEFAULTS.temp.slice(), precip: DEFAULTS.precip.slice(),
        prov: "", q: "", view: "elev",
        sort: { key: "elev", dir: "desc" },
        page: 1, selectedId: null, bg: "admin"
      };
      this.mapState = {
        legendMode: "category", legendSet: null,
        elev: DEFAULTS.elev.slice(), pft: new Set(PFT_KEYS),
        temp: DEFAULTS.temp.slice(), precip: DEFAULTS.precip.slice()
      };
    }

    init() {
      if (!this.stage || !this.canvas || !this.records.length) return;
      this.ctx = this.canvas.getContext("2d");
      if (!this.ctx) return;
      this._buildItems();
      this._cacheDom();
      this._buildChips();
      this._buildAtlasChips();
      this._buildSelects();
      this._renderHead();
      this._bindUI();
      this._bindMap();
      this._indexEnv();
      this._loadIcons();
      this._applyMap();
      this._apply(false);
      this._resizeCanvas();
      this._observeMapSize();
      this._loop();
      global.__explore = this;

      var self = this;
      /* 卡片关掉就等于「不再选中」：地图上那枚标记跟着收起，
         不然会留下一枚没有出处的图钉。 */
      if (this.detail) {
        this.detail.onClose = function () {
          if (!self.state.selectedId) return;
          self.state.selectedId = null;
          if (self.tbody) {
            var activeRows = self.tbody.querySelectorAll("tr.is-active");
            for (var ri = 0; ri < activeRows.length; ri++) activeRows[ri].classList.remove("is-active");
          }
          self._renderActive();
          self._dirty = true;
        };
      }
      if (this.env && typeof this.env.ensure === "function") {
        this.env.ensure().then(function () {
          self._indexEnv();
          self._applyMap();
          self._apply(true);
          self._renderConclusions();
        }).catch(function (err) {
          console.warn("[explore] 环境数据未就绪", err);
          self._renderConclusions();
        });
      } else {
        this._renderConclusions();
      }
    }

    /* ---------------- 数据 ---------------- */
    _buildItems() {
      var self = this;
      this.items = this.records.map(function (r) {
        var loc = r.location || {};
        var lon = num(loc.lon);
        var lat = num(loc.lat);
        var it = {
          r: r, id: String(r.id), lon: lon, lat: lat,
          coord: lon != null && lat != null && Math.abs(lon) <= 180 && Math.abs(lat) <= 90,
          cat: r.categoryKey || "", batch: batchKey(r.batch),
          prov: r.province || "", e: null, _on: true
        };
        self.byItem.set(it.id, it);
        return it;
      });
    }

    _indexEnv() {
      var src = this.env && this.env.envById;
      this.items.forEach(function (it) {
        it.e = (src && src.get) ? (src.get(it.r.id) || null) : null;
        // 环境数据里若有五类之外的植被标记，归入「其他」，避免默认筛选把它们漏掉
        if (it.e && it.e.pft_group && !PFT_NAMES[it.e.pft_group]) it.e.pft_group = "other";
      });
    }

    _loadIcons() {
      var self = this;
      this.categories.forEach(function (c) {
        var img = new Image();
        img.decoding = "async";
        img.onload = function () { self._iconReady = true; self._dirty = true; };
        img.onerror = function () { self._icons[c.key] = null; };
        img.src = "assets/icons/map/" + c.key + ".webp?v=4";
        self._icons[c.key] = img;
      });
    }

    /* 地理志：类别 / 省份 / 搜索 / 专题环境区间
       ignoreQuery=true 时只按筛选条件匹配（不看搜索框），
       用于驱动页面上方的专题章节，避免打字时整块重排。 */
    _matchAtlas(it, ignoreQuery) {
      var s = this.state;
      if (s.cats.size && !s.cats.has(it.cat)) return false;
      if (s.prov && it.prov !== s.prov) return false;
      if (s.q && !ignoreQuery) {
        var hay = [it.r.name, it.r.province, it.r.prefecture, it.r.protectionUnit, it.r.category, it.r.declareArea]
          .join(" ").toLowerCase();
        if (hay.indexOf(s.q) < 0) return false;
      }
      return this._inEnv(it, s);
    }

    /* 地图：图例高亮 + 地图环境区间；不读 category 下拉/省份/搜索 */
    _matchMap(it) {
      var s = this.mapState;
      if (s.legendSet && s.legendSet.size) {
        var key = s.legendMode === "batch" ? it.batch : it.cat;
        if (!s.legendSet.has(key)) return false;
      }
      return this._inEnv(it, s);
    }

    _envFilterActive(s) {
      return s.elev[0] > DEFAULTS.elev[0] || s.elev[1] < DEFAULTS.elev[1] ||
        s.pft.size < PFT_KEYS.length ||
        s.temp[0] > DEFAULTS.temp[0] || s.temp[1] < DEFAULTS.temp[1] ||
        s.precip[0] > DEFAULTS.precip[0] || s.precip[1] < DEFAULTS.precip[1];
    }

    _envComplete(e) {
      return !!(e && e.elev != null && e.pft_group != null && e.tavg != null && e.prec != null);
    }

    _inEnv(it, s) {
      var e = it.e;
      if (!this._envFilterActive(s)) return true;
      /* 一旦开始环境筛选，只保留四类环境字段齐全的项目；
        未记录字段不再按「空值通过」，避免筛选结果里混入缺数据的卡片。 */
      if (!this._envComplete(e)) return false;
      if (e.elev < s.elev[0] || e.elev > s.elev[1]) return false;
      if (!s.pft.has(e.pft_group)) return false;
      if (e.tavg < s.temp[0] || e.tavg > s.temp[1]) return false;
      if (e.prec < s.precip[0] || e.prec > s.precip[1]) return false;
      return true;
    }

    /* 页面上方专题章节只跟筛选条件走：集合没变就不重建 DOM */
    _coreChanged(core) {
      var prev = this._core;
      this._core = core;
      if (!prev || prev.length !== core.length) return true;
      for (var i = 0; i < core.length; i++) {
        if (prev[i] !== core[i]) return true;
      }
      return false;
    }

    _applyMap() {
      var self = this;
      var matched = [];
      this.items.forEach(function (it) {
        it._onMap = self._matchMap(it);
        if (it._onMap) matched.push(it);
      });
      this.matchedMap = matched;
      this._renderMapCounts();
      this._dirty = true;
    }

    _apply(keepPage) {
      var self = this;
      var matched = [];
      /* 只按筛选条件（不含搜索词）命中一遍，供上方专题章节使用。
         sig 是这一组的轻量指纹：搜索框打字不会改变它，
         于是专题章节不会在每次按键后重建（那是页面跳动与卡顿的根源）。 */
      var core = [];
      this.items.forEach(function (it) {
        it._on = self._matchAtlas(it);
        if (it._on) matched.push(it);
        if (self._matchAtlas(it, true)) core.push(it);
      });
      this.matched = matched;
      this.matchedCore = core;
      if (!keepPage) this.state.page = 1;
      this._renderTable();
      this._renderActive();
      this._dirty = true;
      if (this.onChange && this._coreChanged(core)) this.onChange(core);
    }

    /* ---------------- DOM ---------------- */
    _cacheDom() {
      this.bgSwitch = document.getElementById("bgswitch");
      this.bgBtns = $$(".bgswitch-btn", this.bgSwitch || document);
      this.filtersToggle = document.getElementById("filters-toggle");
      this.filterPanel = document.getElementById("filters");
      this.filterReset = document.getElementById("filters-reset");
      this.fSummary = document.getElementById("f-summary");
      this.gzToggle = document.getElementById("gz-filter-toggle");
      this.gzAdvanced = document.getElementById("gz-advanced");
      this.gzCountEl = document.getElementById("gz-filter-count");
      this.gzReset = document.getElementById("gz-reset");
      this.catSel = document.getElementById("ex-cat");
      this.provSel = document.getElementById("ex-prov");
      this.search = document.getElementById("ex-q");
      this.clearBtn = document.getElementById("ex-clear");
      this.countEl = document.getElementById("ex-count");
      this.fCountEl = document.getElementById("f-count");
      this.activeEl = document.getElementById("ex-active");
      this.thead = document.getElementById("ex-thead");
      this.tbody = document.getElementById("ex-tbody");
      this.emptyEl = document.getElementById("ex-empty");
      this.pager = document.getElementById("ex-pager");
      this.table = this.tbody ? this.tbody.closest("table") : null;
      this.tabs = $$(".ex-tab");
      this.notesEls = [document.getElementById("ex-notes")];
      this.legendCounts = this._computeLegendCounts();
    }

    _computeLegendCounts() {
      var byCat = {}, byBatch = {}, total = this.records.length;
      this.categories.forEach(function (c) { byCat[c.key] = 0; });
      this.batches.forEach(function (b) { byBatch[b.batch] = 0; });
      this.records.forEach(function (r) {
        if (r.categoryKey && byCat[r.categoryKey] != null) byCat[r.categoryKey]++;
        var b = batchKey(r.batch);
        if (byBatch[b] != null) byBatch[b]++;
      });
      return { byCat: byCat, byBatch: byBatch, total: total };
    }

    _buildChipSet(boxId, target, after) {
      var box = document.getElementById(boxId);
      if (!box) return;
      var self = this;
      box.textContent = "";
      PFT_KEYS.forEach(function (key) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "f-chip is-on";
        b.dataset.pft = key;
        b.setAttribute("aria-pressed", "true");
        b.textContent = PFT_NAMES[key];
        b.addEventListener("click", function () {
          if (target.pft.has(key)) target.pft.delete(key);
          else target.pft.add(key);
          self._syncChipSet(boxId, target);
          after();
        });
        box.appendChild(b);
      });
    }

    _syncChipSet(boxId, target) {
      $$(".f-chip", document.getElementById(boxId) || document).forEach(function (b) {
        var on = target.pft.has(b.dataset.pft);
        b.classList.toggle("is-on", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });
    }

    _buildChips() {
      var self = this;
      this._buildChipSet("f-veg-chips", this.mapState, function () { self._syncChips(); self._applyMap(); });
      var allBtn = document.getElementById("f-veg-all");
      if (allBtn) allBtn.addEventListener("click", function () {
        var allOn = self.mapState.pft.size === PFT_KEYS.length;
        self.mapState.pft = allOn ? new Set() : new Set(PFT_KEYS);
        self._syncChips();
        self._applyMap();
      });
      this._syncChips();
    }

    _syncChips() {
      this._syncChipSet("f-veg-chips", this.mapState);
      var allBtn = document.getElementById("f-veg-all");
      if (allBtn) {
        var allOn = this.mapState.pft.size === PFT_KEYS.length;
        allBtn.setAttribute("aria-pressed", allOn ? "true" : "false");
        allBtn.title = allOn ? "取消全部植被" : "选择全部植被";
      }
    }

    _buildAtlasChips() {
      var self = this;
      this._buildChipSet("gz-veg-chips", this.state, function () { self._apply(false); });
      this._syncAtlasChips();
    }

    _syncAtlasChips() {
      this._syncChipSet("gz-veg-chips", this.state);
    }

    _buildSelects() {
      var self = this;
      if (this.catSel) {
        this.categories.forEach(function (c) {
          var o = document.createElement("option");
          o.value = c.key;
          o.textContent = c.name;
          self.catSel.appendChild(o);
        });
      }
      if (this.provSel) {
        var seen = {}, provs = [];
        this.records.forEach(function (r) {
          if (r.province && !seen[r.province]) { seen[r.province] = 1; provs.push(r.province); }
        });
        provs.sort(function (a, b) { return a.localeCompare(b, "zh-Hans-CN"); });
        provs.forEach(function (p) {
          var o = document.createElement("option");
          o.value = p; o.textContent = p; self.provSel.appendChild(o);
        });
      }
    }

    _renderHead() {
      if (!this.thead) return;
      var self = this;
      this.thead.textContent = "";
      var tr = document.createElement("tr");
      COLUMNS.forEach(function (c) {
        var th = document.createElement("th");
        th.dataset.sort = c.key;
        th.className = "is-sortable";
        th.scope = "col";
        th.textContent = c.label;
        th.appendChild(document.createElement("i"));
        th.addEventListener("click", function () { self._sortBy(c.key); });
        tr.appendChild(th);
      });
      this.thead.appendChild(tr);
      if (this.table && !this._colgroup) {
        var cg = document.createElement("colgroup");
        COLUMNS.forEach(function (c) {
          var col = document.createElement("col");
          col.style.width = c.width;
          cg.appendChild(col);
        });
        this.table.insertBefore(cg, this.table.firstChild);
        this._colgroup = cg;
      }
      this._paintSortHead();
    }

    _paintSortHead() {
      if (!this.thead) return;
      var sort = this.state.sort;
      $$("th", this.thead).forEach(function (th) {
        var on = th.dataset.sort === sort.key;
        th.classList.toggle("is-sorted", on);
        var i = th.querySelector("i");
        if (i) i.textContent = on ? (sort.dir === "asc" ? "↑" : "↓") : "";
      });
    }

    _sortBy(key) {
      var s = this.state.sort;
      var textKeys = { name: 1, category: 1, region: 1, unit: 1, pft: 1 };
      if (s.key === key) s.dir = s.dir === "asc" ? "desc" : "asc";
      else s.dir = textKeys[key] ? "asc" : "desc";
      s.key = key;
      this.state.page = 1;
      this._paintSortHead();
      this._renderTable();
      this._renderActive();
      this._dirty = true;
    }

    _sortValue(it, key) {
      var e = it.e || {};
      switch (key) {
        case "name": return it.r.name || "";
        case "category": return (this.catByKey[it.cat] && this.catByKey[it.cat].name) || it.r.category || "";
        case "region": return (it.r.province || "") + (it.r.prefecture || "");
        case "unit": return it.r.protectionUnit || "";
        case "elev": return e.elev;
        case "pft": return e.pft_group ? (PFT_NAMES[e.pft_group] || e.pft_group) : "";
        case "tavg": return e.tavg;
        case "prec": return e.prec;
        default: return "";
      }
    }

    _renderTable() {
      if (!this.tbody) return;
      var self = this;
      var sort = this.state.sort;
      var arr = this.matched.slice();
      arr.sort(function (a, b) {
        var av = self._sortValue(a, sort.key);
        var bv = self._sortValue(b, sort.key);
        var an = av == null || av === "";
        var bn = bv == null || bv === "";
        if (an && bn) return 0;
        if (an) return 1;
        if (bn) return -1;
        var cmp;
        if (typeof av === "string" || typeof bv === "string") cmp = String(av).localeCompare(String(bv), "zh-Hans-CN");
        else cmp = Number(av) - Number(bv);
        return sort.dir === "asc" ? cmp : -cmp;
      });
      this.sorted = arr;
      this.pages = Math.max(1, Math.ceil(arr.length / PAGE_SIZE));
      this.state.page = clamp(this.state.page || 1, 1, this.pages);
      var start = (this.state.page - 1) * PAGE_SIZE;
      var rows = arr.slice(start, start + PAGE_SIZE);
      var frag = document.createDocumentFragment();
      rows.forEach(function (it) { frag.appendChild(self._rowEl(it)); });
      this.tbody.textContent = "";
      this.tbody.appendChild(frag);
      if (this.emptyEl) this.emptyEl.hidden = arr.length > 0;
      this._renderPager();
      this._renderCounts();
    }

    _catMark(cat) {
      var key = (cat && cat.key) || "literature";
      return '<img class="ex-mark" src="assets/icons/map/' + esc(key) + '.webp?v=4" width="14" height="14" alt="" loading="lazy" decoding="async">';
    }

    _rowEl(it) {
      var tr = document.createElement("tr");
      tr.dataset.id = it.id;
      if (this.state.selectedId === it.id) tr.className = "is-active";
      var e = it.e || {};
      var cat = this.catByKey[it.cat];
      var region = it.r.province || "—";
      if (it.r.prefecture && it.r.prefecture !== it.r.province) region += " · " + it.r.prefecture;
      tr.innerHTML = [
        '<td><span class="ex-name" title="' + esc(it.r.name) + '">' + esc(it.r.name) + "</span></td>",
        '<td><span class="ex-cat">' + this._catMark(cat) + "<span>" + esc(cat ? cat.name : (it.r.category || "—")) + "</span></span></td>",
        '<td title="' + esc(region) + '">' + esc(region) + "</td>",
        '<td title="' + esc(it.r.protectionUnit || "") + '">' + esc(it.r.protectionUnit || "—") + "</td>",
        '<td class="ex-num">' + (e.elev != null ? fmtNum(e.elev, 0) + " m" : '<span class="ex-muted">—</span>') + "</td>",
        "<td>" + (e.pft_group ? esc(PFT_NAMES[e.pft_group] || e.pft_group) : '<span class="ex-muted">—</span>') + "</td>",
        '<td class="ex-num">' + (e.tavg != null ? fmtSigned(e.tavg) + " ℃" : '<span class="ex-muted">—</span>') + "</td>",
        '<td class="ex-num">' + (e.prec != null ? fmtNum(e.prec, 0) + " mm" : '<span class="ex-muted">—</span>') + "</td>"
      ].join("");
      return tr;
    }

    _envConds(s) {
      var out = [];
      if (s.elev[0] > DEFAULTS.elev[0] || s.elev[1] < DEFAULTS.elev[1]) {
        out.push("海拔 " + fmtInt(s.elev[0]) + "–" + fmtInt(s.elev[1]) + " m");
      }
      if (s.temp[0] > DEFAULTS.temp[0] || s.temp[1] < DEFAULTS.temp[1]) {
        out.push("气温 " + fmtSigned(s.temp[0]) + "–" + fmtSigned(s.temp[1]) + " ℃");
      }
      if (s.precip[0] > DEFAULTS.precip[0] || s.precip[1] < DEFAULTS.precip[1]) {
        out.push("降水 " + fmtInt(s.precip[0]) + "–" + fmtInt(s.precip[1]) + " mm");
      }
      if (s.pft.size < PFT_KEYS.length) {
        var pn = [];
        PFT_KEYS.forEach(function (k) { if (s.pft.has(k)) pn.push(PFT_NAMES[k]); });
        out.push("植被 " + pn.join("/"));
      }
      return out;
    }

    _renderMapCounts() {
      var s = this.mapState;
      var conds = this._envConds(s);
      var head = conds.length ? conds.join(" · ") : "全部环境";
      if (this.fSummary) this.fSummary.textContent = head + " · " + fmtInt(this.matchedMap.length) + " 项";
      if (this.fCountEl) {
        this.fCountEl.innerHTML = "地图显示 <b>" + fmtInt(this.matchedMap.length) + "</b> / " + fmtInt(this.records.length) + " 项";
      }
    }

    _renderCounts() {
      var shown = this.matched.length;
      if (this.countEl) this.countEl.textContent = "共 " + fmtInt(shown) + " 项 · " + this.pages + " 页";
      if (this.gzCountEl) {
        var n = this._envConds(this.state).length;
        this.gzCountEl.textContent = n ? n + " 项条件" : "全部";
      }
    }

    _renderPager() {
      if (!this.pager) return;
      var page = this.state.page, pages = this.pages;
      if (pages <= 1) { this.pager.innerHTML = ""; return; }
      var out = [];
      out.push('<button type="button" class="ex-page" data-page="' + (page - 1) + '"' + (page <= 1 ? " disabled" : "") + ">‹</button>");
      var from = Math.max(1, page - 3), to = Math.min(pages, page + 3);
      if (from > 1) {
        out.push('<button type="button" class="ex-page" data-page="1">1</button>');
        if (from > 2) out.push('<span class="ex-page-gap">…</span>');
      }
      for (var i = from; i <= to; i++) {
        out.push('<button type="button" class="ex-page' + (i === page ? " is-on" : "") + '" data-page="' + i + '">' + i + "</button>");
      }
      if (to < pages) {
        if (to < pages - 1) out.push('<span class="ex-page-gap">…</span>');
        out.push('<button type="button" class="ex-page" data-page="' + pages + '">' + pages + "</button>");
      }
      out.push('<button type="button" class="ex-page" data-page="' + (page + 1) + '"' + (page >= pages ? " disabled" : "") + ">›</button>");
      this.pager.innerHTML = out.join("");
    }

    _renderActive() {
      if (!this.activeEl) return;
      var s = this.state, pills = [];
      if (s.selectedId) {
        var rec = this.map && this.map.byId ? this.map.byId.get(s.selectedId) : null;
        if (rec) pills.push('<span class="ex-pill is-selected">地图选中 · ' + esc(rec.name) + " · 第 " + this._selectedPage + " 页</span>");
      }
      if (s.cats.size) {
        var names = [];
        this.categories.forEach(function (c) { if (s.cats.has(c.key)) names.push(c.name); });
        pills.push('<span class="ex-pill">类别：' + esc(names.join(" / ")) + "</span>");
      }
      if (s.prov) pills.push('<span class="ex-pill">地区：' + esc(s.prov) + "</span>");
      if (s.q) pills.push('<span class="ex-pill">搜索：' + esc(s.q) + "</span>");
      if (s.elev[0] > DEFAULTS.elev[0] || s.elev[1] < DEFAULTS.elev[1]) pills.push('<span class="ex-pill">海拔 ' + fmtInt(s.elev[0]) + "–" + fmtInt(s.elev[1]) + " m</span>");
      if (s.temp[0] > DEFAULTS.temp[0] || s.temp[1] < DEFAULTS.temp[1]) pills.push('<span class="ex-pill">气温 ' + fmtSigned(s.temp[0]) + "–" + fmtSigned(s.temp[1]) + " ℃</span>");
      if (s.precip[0] > DEFAULTS.precip[0] || s.precip[1] < DEFAULTS.precip[1]) pills.push('<span class="ex-pill">降水 ' + fmtInt(s.precip[0]) + "–" + fmtInt(s.precip[1]) + " mm</span>");
      if (s.pft.size < PFT_KEYS.length) {
        var pn = [];
        PFT_KEYS.forEach(function (k) { if (s.pft.has(k)) pn.push(PFT_NAMES[k]); });
        pills.push('<span class="ex-pill">植被：' + esc(pn.join(" / ")) + "</span>");
      }
      this.activeEl.innerHTML = pills.join("");
      this.activeEl.hidden = pills.length === 0;
    }

    /* ---------------- 交互 ---------------- */
    _bindUI() {
      var self = this;
      if (this.bgSwitch) {
        this.bgSwitch.addEventListener("click", function (e) {
          var b = e.target.closest(".bgswitch-btn");
          if (b) self.setBackground(b.dataset.bg);
        });
      }
      var setFiltersOpen = function (open) {
        open = !!open;
        document.body.classList.toggle("filters-open", open);
        if (self.filterPanel) {
          self.filterPanel.classList.toggle("is-collapsed", !open);
          self.filterPanel.setAttribute("aria-expanded", open ? "true" : "false");
        }
        if (self.filtersToggle) {
          self.filtersToggle.classList.toggle("is-on", open);
          self.filtersToggle.setAttribute("aria-expanded", open ? "true" : "false");
        }
      };
      this.setFiltersOpen = setFiltersOpen;
      if (this.filtersToggle) {
        this.filtersToggle.addEventListener("click", function (e) {
          e.preventDefault();
          e.stopPropagation();
          setFiltersOpen(!document.body.classList.contains("filters-open"));
        });
      }
      /* 右下角小像的展开由 js/spirit.js 统一处理，避免两个 click 处理器互相开合 */
      var filtersClose = document.getElementById("filters-close");
      if (filtersClose) filtersClose.addEventListener("click", function () { setFiltersOpen(false); });
      var filtersScrim = document.getElementById("filters-scrim");
      if (filtersScrim) filtersScrim.addEventListener("click", function () { setFiltersOpen(false); });
      if (this.filterReset) this.filterReset.addEventListener("click", function () { self.resetFilters(); });
      /* 面板不再有「展开更多」：三条尺度、数值、植被、计数、脚注全都在同一列里常显，
         内容超过面板高度时整列自己滚（.filters-body 的 overflow-y），卡片本身不动。
         所以这里不再需要开合按钮的绑定。 */
      RANGE_CFG.forEach(function (cfg) {
        var minEl = document.getElementById("f-" + cfg.key + "-min");
        var maxEl = document.getElementById("f-" + cfg.key + "-max");
        if (!minEl || !maxEl) return;
        function changed() {
          var lo = Number(minEl.value), hi = Number(maxEl.value);
          if (lo > hi) {
            if (document.activeElement === minEl) { lo = hi; minEl.value = String(lo); }
            else { hi = lo; maxEl.value = String(hi); }
          }
          self.mapState[cfg.key] = [lo, hi];
          self._paintDual(cfg, lo, hi);
          self._applyMap();
        }
        minEl.addEventListener("input", changed);
        maxEl.addEventListener("input", changed);
        self._paintDual(cfg, self.mapState[cfg.key][0], self.mapState[cfg.key][1]);
        var numMin = document.getElementById("f-" + cfg.key + "-num-min");
        var numMax = document.getElementById("f-" + cfg.key + "-num-max");
        if (numMin && numMax) {
          var applyNums = function () {
            var lo = Number(numMin.value), hi = Number(numMax.value);
            if (!Number.isFinite(lo)) lo = cfg.min;
            if (!Number.isFinite(hi)) hi = cfg.max;
            lo = clamp(lo, cfg.min, cfg.max);
            hi = clamp(hi, cfg.min, cfg.max);
            if (lo > hi) { if (document.activeElement === numMin) lo = hi; else hi = lo; }
            numMin.value = String(lo);
            numMax.value = String(hi);
            minEl.value = String(lo);
            maxEl.value = String(hi);
            self.mapState[cfg.key] = [lo, hi];
            self._paintDual(cfg, lo, hi);
            self._applyMap();
          };
          numMin.addEventListener("change", applyNums);
          numMax.addEventListener("change", applyNums);
          numMin.addEventListener("keydown", function (e) { if (e.key === "Enter") applyNums(); });
          numMax.addEventListener("keydown", function (e) { if (e.key === "Enter") applyNums(); });
        }
      });
      if (this.search) {
        var timer = 0;
        this.search.addEventListener("input", function () {
          clearTimeout(timer);
          timer = setTimeout(function () {
            self.state.q = self.search.value.trim().toLowerCase();
            self._apply(false);
          }, 110);
        });
      }
      if (this.catSel) {
        this.catSel.addEventListener("change", function () {
          self.state.cats.clear();
          if (self.catSel.value) self.state.cats.add(self.catSel.value);
          self._apply(false);
        });
      }
      if (this.provSel) {
        this.provSel.addEventListener("change", function () {
          self.state.prov = self.provSel.value;
          self._apply(false);
        });
      }
      if (this.clearBtn) this.clearBtn.addEventListener("click", function () { self.clearAll(); });
      this.tabs.forEach(function (tab) {
        tab.addEventListener("click", function () { self.setView(tab.dataset.explore); });
      });
      if (this.tbody) {
        this.tbody.addEventListener("click", function (e) {
          var tr = e.target.closest("tr[data-id]");
          if (tr) {
            e.stopPropagation();
            self.selectRecord(tr.dataset.id, true);
          }
        });
      }
      if (this.pager) {
        this.pager.addEventListener("click", function (e) {
          var b = e.target.closest(".ex-page");
          if (!b || b.disabled) return;
          var p = Number(b.dataset.page);
          if (!Number.isFinite(p)) return;
          self.state.page = clamp(p, 1, self.pages);
          self._renderTable();
          self._renderActive();
          self._dirty = true;
        });
      }
      // 点位画布 pointer-events:none，事件统一挂在 #stage 上：
      // 这样地图拖拽/缩放不被挡住，同时仍能命中点位；地图自身的 click 会先问 hitAt 再决定是否下钻。
      if (this.stage) {
        var onUI = function (t) {
          return !!(t && t.closest && t.closest("button,a,input,select,label,.topbar,.viewpanel,.bgswitch,.filters,.map-guide,.legend,.controls,.pcard,.cluster,.explore,.explore-notes,.kde3d-view"));
        };
        this.stage.addEventListener("pointerdown", function (e) {
          self._popWasOpen = !!(self._pop && !self._pop.hidden);
          self._popKeyAtDown = self._popKey;
          if (!(e.target.closest && e.target.closest(".ex-cluster-pop"))) self._hideClusterList();
          if (onUI(e.target)) { self._down = null; return; }
          self._down = { x: e.clientX, y: e.clientY };
        });
        this.stage.addEventListener("pointermove", function (e) {
          if (onUI(e.target)) { self._hideTip(); return; }
          self._onMove(e);
        });
        this.stage.addEventListener("pointerleave", function () { self._hideTip(); });
        this.stage.addEventListener("pointerup", function (e) {
          if (onUI(e.target)) { self._down = null; return; }
          var d = self._down;
          self._down = null;
          if (d && (Math.abs(e.clientX - d.x) > 6 || Math.abs(e.clientY - d.y) > 6)) return;
          var hit = self._hitAt(e.clientX, e.clientY);
          if (!hit) return;
          /* 图标即项目：点下去直接打开这一处的代表项目，不做任何缩放。
             缩放只交给滚轮、点省市、点 +/− —— 否则「点一个图标，画面先飞走、
             卡片还没看清」这个交互会让人失去方向感。 */
          /* 一枚图标背后可能是一个项目，也可能是一处好几个项目：
             单个直接开详情；多个先列出这一处，点名字再进 —— 不替访客
             决定「看中间那一项」。 */
          if (hit.cluster && hit.n > 1) {
            /* 同一处多项目：卡片开着时再点这枚图标，直接收卡、清高亮；
               名单开着时再点同一枚，收名单。两种都能连点。 */
            var cur = self.detail && self.detail.current;
            var selId = self.state.selectedId;
            var hasSel = false;
            if (selId != null) {
              for (var gi = 0; gi < hit.items.length; gi++) {
                if (String(hit.items[gi].id) === String(selId)) { hasSel = true; break; }
              }
            }
            if (cur && selId != null && String(cur.id) === String(selId) && hasSel) {
              self._hideTip();
              self._hideClusterList();
              self.detail.closeAll();
              self._dirty = true;
              return;
            }
            var groupKey = hit.items.map(function (x) { return String(x.id); }).sort().join("|");
            if (self._popWasOpen && self._popKeyAtDown && self._popKeyAtDown === groupKey) {
              self._hideClusterList();
              return;
            }
            self._openClusterList(hit);
          } else if (hit.cluster) {
            self._clickPoint(hit.items[0], hit.x, hit.y);
          } else {
            self._clickPoint(hit.item, hit.x, hit.y);
          }
        });
        // 簇点浮层：Esc / 页面滚动 / 换图层时收起
        document.addEventListener("keydown", function (ev) {
          if (ev.key === "Escape" || ev.key === "Esc") self._hideClusterList();
        });
        window.addEventListener("scroll", function () { self._hideClusterList(); }, { passive: true });
        /* 浮层自身可滚动：滚轮落在名单上时不要收起它，交给浏览器滚名单；
           滚轮在浮层之外才按原行为收起。 */
        this.stage.addEventListener("wheel", function (ev) {
          if (ev.target && ev.target.closest && ev.target.closest(".ex-cluster-pop")) return;
          self._hideClusterList();
        }, { passive: true });
        /* 滚轮：只要指针停在图上（包括浮在地图上方的背景切换条、图例、控件），
           滚轮就交给地图缩放，不再带着页面往下翻 —— 之前手指落在切换条上时
           事件没进画布，滚轮一路滚到 body，就成了「想缩小、页面却翻下去」。
           只有缩放已经到头（或落在筛选栏、详情卡、档案层、链接这类要滚的东西上）
           才把滚轮还给页面，所以想读下面的内容仍然滚得过去。 */
        this.stage.addEventListener("wheel", function (ev) {
          if (ev.defaultPrevented || ev.ctrlKey || ev.metaKey || !ev.deltaY) return;
          var t = ev.target;
          if (t && t.closest && t.closest(".filters,.filters-body,.pcard,.cluster,.archive,.topbar,a,input,select,textarea,label,.ex-cluster-pop,.kde3d-view")) return;
          var dir = ev.deltaY > 0 ? 1 : -1;
          if (self.state.bg === "admin") {
            var m = self.map;
            if (!m || !m.zoomBy) return;
            /* 落在 ECharts 画布上的滚轮由它自己缩放（还会以指针为中心），这里不抢 */
            if (t && t.closest && t.closest("#map")) return;
            var z = m.zoom || 1;
            if (dir > 0 ? z <= 0.86 : z >= 11.9) return;
            ev.preventDefault();
            ev.stopPropagation();
            m.zoomBy(dir > 0 ? 0.9 : 1.1);
          } else {
            var ea = self.earth;
            if (!ea || !ea.controls || !ea.visible) return;
            var d = ea.getDistance();
            if (dir > 0 ? d >= ea.controls.maxDistance - 8 : d <= ea.controls.minDistance + 8) return;
            ev.preventDefault();
            ev.stopPropagation();
            ea.zoom(dir > 0 ? 1.12 : 0.9);
          }
          self._dirty = true;
        }, { capture: true, passive: false });
      }
      /* 地理志的第二套筛选：与地图完全独立 */
      if (this.gzToggle) {
        this.gzToggle.addEventListener("click", function () {
          if (!self.gzAdvanced) return;
          var open = self.gzAdvanced.hidden;
          self.gzAdvanced.hidden = !open;
          self.gzToggle.classList.toggle("is-on", open);
          self.gzToggle.setAttribute("aria-expanded", open ? "true" : "false");
        });
      }
      if (this.gzReset) this.gzReset.addEventListener("click", function () { self.resetAtlas(); });
      RANGE_CFG.forEach(function (cfg) {
        var lo = document.getElementById("gz-" + cfg.key + "-min");
        var hi = document.getElementById("gz-" + cfg.key + "-max");
        if (!lo || !hi) return;
        var applyRange = function () {
          var a = Number(lo.value), b = Number(hi.value);
          if (!Number.isFinite(a)) a = cfg.min;
          if (!Number.isFinite(b)) b = cfg.max;
          a = clamp(a, cfg.min, cfg.max);
          b = clamp(b, cfg.min, cfg.max);
          if (a > b) { if (document.activeElement === lo) a = b; else b = a; }
          lo.value = String(Math.round(a));
          hi.value = String(Math.round(b));
          self.state[cfg.key] = [a, b];
          self._apply(false);
        };
        lo.addEventListener("change", applyRange);
        hi.addEventListener("change", applyRange);
        lo.addEventListener("keydown", function (e) { if (e.key === "Enter") applyRange(); });
        hi.addEventListener("keydown", function (e) { if (e.key === "Enter") applyRange(); });
      });
      window.addEventListener("resize", function () { self._scheduleCanvasResize(); });
      window.addEventListener("scroll", function () { self._dirty = true; }, { passive: true });
    }

    _scheduleCanvasResize() {
      if (this._resizeFrame) return;
      var self = this;
      this._resizeFrame = global.requestAnimationFrame(function () {
        self._resizeFrame = 0;
        self._resizeCanvas();
        self._dirty = true;
      });
    }

    _observeMapSize() {
      if (!this.stage || typeof global.ResizeObserver !== "function") return;
      var self = this;
      this._mapResizeObserver = new global.ResizeObserver(function () {
        self._scheduleCanvasResize();
      });
      this._mapResizeObserver.observe(this.stage);
    }

    _paintDual(cfg, lo, hi) {
      var box = document.querySelector('.dual[data-dual="' + cfg.key + '"]');
      if (box) {
        var fill = box.querySelector(".dual-track i");
        if (fill) {
          var a = clamp((lo - cfg.min) / (cfg.max - cfg.min), 0, 1) * 100;
          var b = clamp((hi - cfg.min) / (cfg.max - cfg.min), 0, 1) * 100;
          fill.style.left = a + "%";
          fill.style.width = Math.max(0, b - a) + "%";
        }
      }
      var out = document.getElementById("f-" + cfg.key + "-out");
      if (out) {
        if (cfg.key === "temp") out.textContent = fmtSigned(lo) + " – " + fmtSigned(hi) + " ℃";
        else if (cfg.key === "precip") out.textContent = fmtInt(lo) + " – " + fmtInt(hi) + " mm";
        else out.textContent = fmtInt(lo) + " – " + fmtInt(hi) + " m";
      }
      var nmin = document.getElementById("f-" + cfg.key + "-num-min");
      var nmax = document.getElementById("f-" + cfg.key + "-num-max");
      if (nmin && document.activeElement !== nmin) nmin.value = String(Math.round(lo));
      if (nmax && document.activeElement !== nmax) nmax.value = String(Math.round(hi));
    }

    /* 只重置地图筛选，不触碰下方地理志 */
    resetFilters() {
      var self = this;
      RANGE_CFG.forEach(function (cfg) {
        self.mapState[cfg.key] = DEFAULTS[cfg.key].slice();
        var minEl = document.getElementById("f-" + cfg.key + "-min");
        var maxEl = document.getElementById("f-" + cfg.key + "-max");
        if (minEl) minEl.value = String(cfg.min);
        if (maxEl) maxEl.value = String(cfg.max);
        self._paintDual(cfg, cfg.min, cfg.max);
      });
      this.mapState.pft = new Set(PFT_KEYS);
      this._syncChips();
      this._applyMap();
    }

    /* 只重置地理志筛选，不触碰地图 */
    resetAtlas() {
      var self = this;
      RANGE_CFG.forEach(function (cfg) {
        self.state[cfg.key] = DEFAULTS[cfg.key].slice();
        var lo = document.getElementById("gz-" + cfg.key + "-min");
        var hi = document.getElementById("gz-" + cfg.key + "-max");
        if (lo) lo.value = String(cfg.min);
        if (hi) hi.value = String(cfg.max);
      });
      this.state.pft = new Set(PFT_KEYS);
      this.state.cats.clear();
      this.state.prov = "";
      this.state.q = "";
      this.state.selectedId = null;
      if (this.catSel) this.catSel.value = "";
      if (this.provSel) this.provSel.value = "";
      if (this.search) this.search.value = "";
      this._syncAtlasChips();
      if (this.themeSwitch) {
        if (this.themeSwitch.activeFilters) this.themeSwitch.activeFilters.clear();
        this.themeSwitch.renderLegend(this.legendCounts);
      }
      this.setView("elev");
    }

    clearAll() {
      this.resetAtlas();
    }

    setView(view) {
      if (!view) return;
      this.state.view = view;
      if (view === "elev") this.state.sort = { key: "elev", dir: "desc" };
      else if (view === "veg") this.state.sort = { key: "pft", dir: "asc" };
      else this.state.sort = { key: "tavg", dir: "desc" };
      this.tabs.forEach(function (t) {
        var on = t.dataset.explore === view;
        t.classList.toggle("is-active", on);
        t.setAttribute("aria-selected", on ? "true" : "false");
      });
      this._paintSortHead();
      this._apply(false);
    }

    setLegendMode(mode, set) {
      if (!this.mapState) return;
      this.mapState.legendMode = mode === "batch" ? "batch" : "category";
      this.mapState.legendSet = set && set.size ? new Set(set) : null;
      this._paintLegendRibbon();
      this._applyMap();
    }

    /* 收起状态只剩一条图例带：批次视角换成五枚印签，别继续显示十类器物 */
    _paintLegendRibbon() {
      var host = document.querySelector(".legend-ribbon");
      if (!host) return;
      if (!this._ribbonHTML) this._ribbonHTML = host.innerHTML;
      var legend = host.closest(".legend");
      if (legend) legend.classList.toggle("is-batch", this.mapState.legendMode === "batch");
      if (this.mapState.legendMode !== "batch") {
        host.innerHTML = this._ribbonHTML;
        return;
      }
      var chars = { "1": "壹", "2": "贰", "3": "叁", "4": "肆", "5": "伍" };
      host.innerHTML = (this.batches || []).map(function (b) {
        return '<span class="lg-seal" style="color:' + b.color + '" title="' + b.name + '">' + (chars[String(b.batch)] || "·") + "</span>";
      }).join("");
    }

    /* 给下方专题的「在地图中探索」用：只改地图条件 */
    applyMapFilter(patch) {
      patch = patch || {};
      var self = this;
      ["elev", "temp", "precip"].forEach(function (k) {
        if (Array.isArray(patch[k])) {
          self.mapState[k] = [Number(patch[k][0]), Number(patch[k][1])];
        }
      });
      if (Array.isArray(patch.pft)) self.mapState.pft = new Set(patch.pft);
      if (patch.cats && patch.cats.length) {
        self.mapState.legendMode = "category";
        self.mapState.legendSet = new Set(patch.cats);
      }
      if (patch.bg) this.setBackground(patch.bg);
      RANGE_CFG.forEach(function (cfg) {
        self._paintDual(cfg, self.mapState[cfg.key][0], self.mapState[cfg.key][1]);
        var minEl = document.getElementById("f-" + cfg.key + "-min");
        var maxEl = document.getElementById("f-" + cfg.key + "-max");
        if (minEl) minEl.value = String(self.mapState[cfg.key][0]);
        if (maxEl) maxEl.value = String(self.mapState[cfg.key][1]);
      });
      this._syncChips();
      this._applyMap();
      this._scrollStage();
      this._toast(patch.label || "地图已应用专题条件");
    }

    previewRecord(id) {
      if (!id) return;
      this.state.selectedId = String(id);
      this._renderActive();
      this._dirty = true;
      if (this.onSelect) this.onSelect(this.state.selectedId);
    }

    focusOnItem(id) {
      var rec = this.map && this.map.byId ? this.map.byId.get(String(id)) : null;
      if (!rec) return;
      this.state.selectedId = String(id);
      this._selectedPage = this._revealRow(String(id));
      this._renderActive();
      /* 先把卡片摆出来，再取景：取景要看卡片实际压住了哪一块，
         否则标记会落到卡片底下。 */
      this._openDetail(rec);
      this._panFocusToClearArea(this._focusRecord(rec));
      if (this.onSelect) this.onSelect(String(id));
    }

    /* ---------------- 背景 ---------------- */
    setBackground(key) {
      if (!key) return;
      if (key !== "admin" && key !== "kde" && !global.__earth) return;
      this._hideClusterList();
      this.state.bg = key;
      document.body.classList.toggle("is-light-scene", key !== "admin" && key !== "kde");
      this.earth = global.__earth || this.earth;
      this.bgBtns.forEach(function (b) {
        var on = b.dataset.bg === key;
        b.classList.toggle("is-on", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });
      if (key === "admin" || key === "kde") {
        if (this.earth && this.earth.deactivate) this.earth.deactivate();
        if (this.stage) this.stage.classList.remove("is-env");
      } else {
        if (this.earth) {
          if (this.earth.setLayer) this.earth.setLayer(key);
          if (this.earth.activate) this.earth.activate();
        }
        if (this.stage) this.stage.classList.add("is-env");
      }
      if (this.stage) this.stage.classList.toggle("is-kde", key === "kde");
      this._hits = [];
      this._hideTip();
      this._dirty = true;
      document.dispatchEvent(new CustomEvent("atlas:backgroundchange", { detail: { bg: key } }));
    }

    /* ---------------- 表格选择 / 地图联动 ---------------- */
    selectRecord(id, focusMap) {
      var rec = this.map && this.map.byId ? this.map.byId.get(id) : null;
      if (!rec) return;
      this.state.selectedId = id;
      this._selectedPage = this._revealRow(id);
      this._renderActive();
      if (this.onSelect) this.onSelect(id);
      this._openDetail(rec);
      if (focusMap) this._panFocusToClearArea(this._focusRecord(rec));
      this._dirty = true;
    }

    _revealRow(id) {
      var idx = -1;
      for (var i = 0; i < this.sorted.length; i++) {
        if (this.sorted[i].id === id) { idx = i; break; }
      }
      if (idx < 0) return this.state.page;
      this.state.page = Math.floor(idx / PAGE_SIZE) + 1;
      this._renderTable();
      var row = this.tbody && this.tbody.querySelector('tr[data-id="' + String(id).replace(/"/g, '\\"') + '"]');
      if (row) {
        row.classList.add("is-active");
        $$("tr", this.tbody).forEach(function (r) { if (r !== row) r.classList.remove("is-active"); });
      }
      return this.state.page;
    }

    _focusRecord(rec) {
      var p = this.map && this.map.ptById ? this.map.ptById.get(rec.id) : null;
      var lon = p ? p.lon : (rec.location && num(rec.location.lon));
      var lat = p ? p.lat : (rec.location && num(rec.location.lat));
      if (lon == null || lat == null) return null;
      var self = this;
      this._scrollStage();
      if (this.state.bg === "admin") {
        /* 一次 setOption 直接落到目标视角。
           以前是 reset() 先回全国、380ms 后再 locate()，等于在滚动 + 开详情卡片的同一时刻
           多渲染一整遍全国底图、再动画到目标视角 —— 弱机上这段就是明显的掉帧。 */
        if (this.map.focusAt) this.map.focusAt(lon, lat, 5.4);
        else this.map.locate(lon, lat, 5.4);
        this._dirty = true;
      } else if (this.earth && this.earth.focus) {
        this.earth.focus(lon, lat, 1000);
        this._dirty = true;
      }
      return { lon: lon, lat: lat };
    }

    /* 详情卡固定贴在舞台一侧（右/左，窄屏在底部）。选中项如果被居中，
       多半正落在卡片底下；这里把它的坐标挪到剩下的那块空地中间，
       卡片才真的像「贴在地图旁边的一页」。 */
    _panFocusToClearArea(at) {
      if (!at) return;
      var self = this;
      var token = ++this._frameT;
      /* 卡片是这一帧才插进 DOM 的，量它得过一帧 */
      global.requestAnimationFrame(function () {
        if (token !== self._frameT) return;
        self._panPointIntoClearArea(at.lon, at.lat);
      });
    }

    _panPointIntoClearArea(lon, lat) {
      var chart = this.map && this.map.chart;
      if (!chart || !chart.convertToPixel || !chart.convertFromPixel) return;
      /* 用户刚自己拖过/缩过地图就别抢镜头 */
      if (this._roamAt && performance.now() - this._roamAt < 450) return;
      var W = chart.getWidth(), H = chart.getHeight();
      if (!(W > 40 && H > 40)) return;
      var cur = chart.convertToPixel({ geoIndex: 0 }, [lon, lat]);
      if (!cur || !isFinite(cur[0]) || !isFinite(cur[1])) return;
      var t = this._focusTarget(W, H);
      var dx = t.x - cur[0], dy = t.y - cur[1];
      if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return;
      /* 把「目标像素」当前对应的经纬度设成新的中心：
         地图整体反着挪 dx/dy，选中点就落到 t 上。 */
      var q = chart.convertFromPixel({ geoIndex: 0 }, [W / 2 - dx, H / 2 - dy]);
      if (!q || !isFinite(q[0]) || !isFinite(q[1])) return;
      chart.setOption({ geo: { center: q } });
      this._dirty = true;
    }

    /* 选中点该落在哪：默认略高于画面中心，卡片在右就往左让，在底部就往上让 */
    _focusTarget(W, H) {
      var def = { x: W * 0.5, y: H * 0.46 };
      var card = this.detail && this.detail.card;
      var chart = this.map && this.map.chart;
      if (!card || !chart || !chart.getDom) return def;
      var box = chart.getDom().getBoundingClientRect();
      var cr = card.getBoundingClientRect();
      if (!(box.width > 40) || !(cr.width > 40)) return def;
      if (cr.width >= W * 0.55) {
        /* 窄屏：卡片横铺在底部，标记放在它上方的空档 */
        var top = Math.max(0, cr.top - box.top);
        return { x: W * 0.5, y: Math.max(92, Math.min(top - 84, H * 0.44)) };
      }
      var left = cr.left - box.left, right = cr.right - box.left;
      if (left > W * 0.5) return { x: Math.max(150, left * 0.5), y: H * 0.46 };
      return { x: Math.min(W - 150, (right + W) / 2), y: H * 0.46 };
    }

    _clickPoint(it, x, y) {
      /* 连点切换：详情卡正打开着这枚标记时，再点同一枚就收起卡片、
         取消选中，让地图点位恢复常态；点其它标记仍直接切换。 */
      if (this.detail && this.detail.current && String(this.detail.current.id) === String(it.id) &&
          String(this.state.selectedId) === String(it.id)) {
        this._hideTip();
        this._hideClusterList();
        this.detail.closeAll();
        this._dirty = true;
        return;
      }
      this.state.selectedId = it.id;
      this._selectedPage = this._revealRow(it.id);
      this._renderActive();
      if (this.onSelect) this.onSelect(it.id);
      this._hideTip();
      this._openDetail(it.r, x, y);
      this._toast("表格已定位到第 " + this._selectedPage + " 页 · " + it.r.name);
      this._dirty = true;
    }

    _openDetail(rec, anchorX, anchorY) {
      if (!this.detail) return;
      var self = this;
      var group = [rec];
      var p = this.map && this.map.ptById ? this.map.ptById.get(rec.id) : null;
      if (p && this.map.groups) {
        var ids = this.map.groups.get(p.key) || [];
        var g = ids.map(function (i) { return self.map.byId.get(self.map.pts[i].id); }).filter(Boolean);
        if (g.length) group = g;
      }
      this.detail.open(rec, group, null);
      if (this.detail.card) {
        this.detail.card.classList.toggle("is-left", anchorX != null && this._W > 0 && anchorX > this._W * 0.55);
        this.detail.card.classList.toggle("is-top", anchorY != null && this._W < 721 && anchorY > this._H * 0.5);
      }
    }

    _scrollStage() {
      if (!this.stage) return;
      var y = this.stage.getBoundingClientRect().top + window.pageYOffset;
      /* 从表格点回地图常常要跨 4000–5000px：平滑滚动等于让浏览器把整段正文
         连同舞台一起合成一遍，弱机上肉眼可见地卡；这种长距离直接落位，
         近距离（筛选条件微调之类）才用平滑滚动，保留手感。 */
      var dist = Math.abs(window.pageYOffset - y);
      var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: y, behavior: reduce || dist > 1400 ? "auto" : "smooth" });
      this._dirty = true;
    }

    _toast(msg) {
      var el = document.getElementById("toast");
      if (!el) return;
      el.textContent = msg;
      el.classList.add("is-on");
      clearTimeout(this._toastT);
      this._toastT = window.setTimeout(function () { el.classList.remove("is-on"); }, 2400);
    }

    _bindMap() {
      var self = this;
      var chart = this.map && this.map.chart;
      if (chart && chart.on) {
        chart.on("georoam", function () { self._roamAt = performance.now(); self._dirty = true; self._hits = []; });
      }
    }

    /* ---------------- canvas 投影 ---------------- */
    _resizeCanvas() {
      if (!this.canvas || !this.stage) return;
      /* 投影坐标统一以舞台左上角为原点，因此 Canvas 也必须覆盖整个舞台。
         缩成地图宽度会保留舞台原点，却裁掉响应式收窄地图后的坐标。 */
      var r = this.stage.getBoundingClientRect();
      var w = Math.max(1, Math.round(r.width));
      var h = Math.max(1, Math.round(r.height));
      var dpr = Math.min(global.devicePixelRatio || 1, 2);
      if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
        this.canvas.width = Math.round(w * dpr);
        this.canvas.height = Math.round(h * dpr);
      }
      this.canvas.style.width = w + "px";
      this.canvas.style.height = h + "px";
      this._W = w;
      this._H = h;
      this._dpr = dpr;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    _loop() {
      var self = this;
      /* 舞台整块滚出视口后就不必再画点阵了：投影仍是按 #stage 的绝对位置算的，
         画出来的东西一像素都看不见，却要每帧扫一遍全部条目 + 重绘整张 canvas。 */
      if (!this._gate) {
        this._gate = { onScreen: true };
        if (typeof global.IntersectionObserver === "function" && this.stage) {
          new global.IntersectionObserver(function (entries) {
            var e = entries[entries.length - 1];
            var on = !!(e && e.isIntersecting);
            self._gate.onScreen = on;
            /* 同时给舞台挂上 is-offstage：CSS 里据此暂停星云/引导/滚动提示的装饰动画。
               这些动画即使滚出屏幕也逐帧驱动合成器提交，是下方正文空闲时的固定开销。 */
            if (self.stage && self.stage.classList) self.stage.classList.toggle("is-offstage", !on);
          }, { threshold: 0 }).observe(this.stage);
        }
      }
      function frame(ts) {
        self._raf = global.requestAnimationFrame(frame);
        if (document.hidden) return;
        if (!self._gate.onScreen) return;
        // 加载遮罩与片头视频盖住舞台时不画点阵：看不见，别抢主线程。
        if (!document.body.classList.contains("is-ready")) return;
        if (self.state.bg === "kde") return;
        /* 帧节奏自适应：弱机上 rAF 连续跟不上时把点阵降到约 12fps，
           把合成器提交减半，优先保住滚动与输入；只降不升，避免来回抖动。 */
        if (self._rafPrev) {
          var step = ts - self._rafPrev;
          if (step > 0) {
            self._slow = step > 40 ? Math.min((self._slow || 0) + 1, 60) : Math.max((self._slow || 0) - 3, 0);
            if (self._slow >= 30) self._slowGap = true;
          }
        }
        self._rafPrev = ts;
        var gap = self._slowGap ? 80 : (self.state.bg === "admin" ? 50 : 34);
        if (ts - self._last < gap) return;
        self._last = ts;
        self._draw();
      }
      this._raf = global.requestAnimationFrame(frame);
    }

    /* 聚合半径按缩放分级：屏幕上的点位密度大致恒定，放大才逐级展开，
       不会出现「一放大就满屏图标、彼此叠住」。返回值是像素网格边长，
       0 表示不聚合（逐点画）。 */
    _radius() {
      if (this.state.bg === "admin") {
        var lvl = this.map && this.map.level;
        if (!lvl || lvl === "nation") {
          var z = (this.map && this.map.zoom) || 1;
          /* 格子只决定「隔多远放下一枚」，不再跟图标尺寸绑死：
             图标统一 28px（见 _draw 里的 size），格子比图标大半倍以上。
             格子随缩放逐级变细，最后一档返回 0（不聚合），
             所有项目按真实坐标单独画出来。 */
          if (z < 1.35) return 44;
          if (z < 2.0) return 46;
          if (z < 2.9) return 38;
          if (z < 4.2) return 32;
          if (z < 5.5) return 27;
          if (z < 7.2) return 22;
          return 0;
        }
        return 0;
      }
      var d = this.earth && this.earth.getDistance ? this.earth.getDistance() : 9999;
      var narrow = this._W > 0 && this._W < 620;
      if (d > 950) return 40;
      if (d > 480) return 16;
      return 0;
    }

    _pointR() {
      if (this.state.bg !== "admin") return this._W > 0 && this._W < 620 ? 6.4 : 8.4;
      var z = (this.map && this.map.zoom) || 1;
      return clamp(8.4 + (z - 2) * 0.34, 8.4, 10.8);
    }

    _project(lon, lat, out) {
      var p = this._proj;
      if (!p) { out.visible = false; return out; }
      var x, y;
      if (p.kind === "admin") {
        x = p.offX + p.baseX + (lon - 80) * p.sx;
        y = p.offY + p.baseY + (lat - 20) * p.sy;
      } else {
        var q = p.earth.project(lon, lat, 2.5);
        if (!q || !q.visible) { out.visible = false; return out; }
        x = p.offX + q.x;
        y = p.offY + q.y;
      }
      out.x = x;
      out.y = y;
      out.visible = x > -30 && x < this._W + 30 && y > -30 && y < this._H + 30;
      return out;
    }

    _draw() {
      if (!this.ctx || !this.stage) return;
      var sr = this.stage.getBoundingClientRect();
      if (sr.width < 2 || sr.height < 2) return;
      if (sr.bottom < -20 || sr.top > window.innerHeight + 20) return;
      this._resizeCanvas();
      var W = this._W, H = this._H;
      var ctx = this.ctx;
      ctx.clearRect(0, 0, W, H);

      if (this.state.bg === "admin") {
        var chart = this.map && this.map.chart;
        if (!chart || !chart.convertToPixel) return;
        var dom = chart.getDom();
        var mr = dom.getBoundingClientRect();
        var a = chart.convertToPixel({ geoIndex: 0 }, [80, 20]);
        var b = chart.convertToPixel({ geoIndex: 0 }, [120, 20]);
        var c = chart.convertToPixel({ geoIndex: 0 }, [80, 50]);
        if (!a || !b || !c) return;
        var sx = (b[0] - a[0]) / 40;
        var sy = (c[1] - a[1]) / 30;
        if (!Number.isFinite(sx) || !Number.isFinite(sy) || Math.abs(sx) < 0.01) return;
        this._proj = { kind: "admin", offX: mr.left - sr.left, offY: mr.top - sr.top, baseX: a[0], baseY: a[1], sx: sx, sy: sy };
      } else {
        var earth = this.earth || global.__earth;
        var host = document.getElementById("earth-stage");
        if (!earth || !earth.project || !host) return;
        var hr = host.getBoundingClientRect();
        this._proj = { kind: "earth", earth: earth, offX: hr.left - sr.left, offY: hr.top - sr.top };
      }

      this._hits = [];
      this._hoverDraw = null;
      this._occ = new Map();
      if (this.matchedMap.length < this.items.length) this._drawFaded();

      /* 先把可见点投影完，再决定是否需要轻量避让：
         只有屏上标记不多时才移动，避免全国尺度整体位移。 */
      var pts = [];
      for (var i = 0; i < this.matchedMap.length; i++) {
        var it = this.matchedMap[i];
        if (!it.coord) continue;
        var q = this._project(it.lon, it.lat, this._pp || (this._pp = { x: 0, y: 0, visible: false }));
        if (!q.visible) continue;
        /* 记住屏幕坐标：聚合时要用它挑「离图标最近的那一项」当代表，
           不必再投影一遍（每帧就是 3,610 次重复计算）。 */
        it._sx = q.x; it._sy = q.y;
        pts.push({ it: it, x: q.x, y: q.y });
      }
      this._placeOn = pts.length < 950;

      var radius = this._radius();
      var isBatch = this.mapState && this.mapState.legendMode === "batch";
      if (isBatch) this._drawStarfield(pts, radius);
      else this._drawSpread(pts, radius);
      /* 悬停的那一枚最后画：上浮、微放大、压在其它图标之上，不会被后画的盖住 */
      this._flushHover();
      /* 鼠标刚离开的那一朵还要落回去：从悬停姿态补几帧缓动，不然是硬切 */
      this._flushCool();
      /* 选中项最后画：脉冲光环 + 放大的图标 + 名称标签，压在全部符号之上 */
      this._drawFocusPin();
    }

    /* 类别视角：所有项目都按真实坐标画，密度靠「让位」而不是「聚合」。
       gap 是这一档缩放允许的最小间距：大地图 spacing 大、图标也大，缩近后
       spacing 收紧、图标跟着变小，所以画出来的项目一档比一档多；
       缩到足够近（gap 为 0）就不做任何让位，3,610 个项目一个个画出来。
       每个点位都是真实坐标，不会挪到格心去，放大过程中不会整片漂移。 */
    _drawSpread(pts, gap) {
      var self = this;
      var narrow = this._W > 0 && this._W < 620;
      var size = narrow ? 18 : 20;
      this._placeOn = false;

      /* 格子先按缩放档取基准值；如果一屏的图标数超过上限，就把格子放大到刚好
         不超过上限为止（对半逼近，不一步跳很远）。这样任何缩放比例下屏上都是
         200 多枚图标 —— 不会稀稀拉拉，也不会糊成一堵墙；
         一直放大到屏上的项目本来就少于上限，就逐个全部画出来。 */
      /* 上限随缩放抬升：全国一屏 240 枚左右，拉到省市能到 420 枚；
         继续放大到屏上项目本来就少于此数时，就一个不落地全画出来。 */
      var zoomNow = (this.map && this.map.zoom) || 1;
      var CAP = narrow ? 150 : Math.round(clamp(240 + (zoomNow - 1.05) * 46, 240, 430));
      var base = gap > 0 ? gap : 1;
      var cache = new Map();
      function bucketAt(r) {
        var hit = cache.get(r);
        if (hit) return hit;
        var m = new Map();
        for (var i = 0; i < pts.length; i++) {
          var p = pts[i];
          var gx = Math.floor(p.x / r), gy = Math.floor(p.y / r);
          var key = gx + ":" + gy;
          var c = m.get(key);
          if (!c) { c = { n: 0, sx: 0, sy: 0, gx: gx, gy: gy, x0: p.x, y0: p.y, cats: new Map(), items: [] }; m.set(key, c); }
          c.n++; c.sx += p.x; c.sy += p.y; c.items.push(p.it);
          var cg = c.cats.get(p.it.cat);
          if (cg) { cg.n++; cg.items.push(p.it); }
          else c.cats.set(p.it.cat, { n: 1, items: [p.it] });
        }
        cache.set(r, m);
        return m;
      }
      var radius = base;
      var buckets = bucketAt(radius);
      if (buckets.size > CAP) {
        var lo = base, hi = base;
        for (var g = 0; g < 14 && bucketAt(hi).size > CAP; g++) { lo = hi; hi *= 1.35; }
        for (var t = 0; t < 10; t++) {
          var mid = (lo + hi) / 2;
          var bm = bucketAt(mid);
          if (bm.size > CAP) lo = mid;
          else { hi = mid; buckets = bm; }
        }
        radius = hi;
      }
      this._density = { radius: radius, symbols: buckets.size, cells: buckets.size };
      buckets.forEach(function (cell) {
        if (cell.n === 1) { self._drawSingle(cell.items[0], cell.x0, cell.y0, size); return; }
        /* 代表点就是这一格里项目的重心 —— 项目在哪儿扎堆，图标就落在哪儿，
           不再把点往格子中心拉，所以不会排成横平竖直的方阵。
           每格再叠一点固定抖动（同一格永远同一位置），避免重心恰好重合时呆板。 */
        var mx = cell.sx / cell.n, my = cell.sy / cell.n;
        var ox = mx + (self._rnd(cell.gx, cell.gy, 3) - 0.5) * 6;
        var oy = my + (self._rnd(cell.gx, cell.gy, 4) - 0.5) * 6;
        var best = null;
        cell.cats.forEach(function (v, kk) { if (!best || v.n > best.n) best = { key: kk, n: v.n, items: v.items }; });
        self._drawCellIcon(best.key, ox, oy, size, best.items, cell);
      });
    }

    /* 批次视角：星尘。星星本身很小，聚合到格子里反而更像银河，
       所以这一路仍然按格子归组，一格里每种批次撒一小簇星。 */
    _drawStarfield(pts, radius) {
      var self = this;
      if (radius <= 0) radius = 26;
      /* 一朵云比一粒星尘占地方，但一格里只画一朵，格子就不用放宽。
         手机屏上同一档半径只放得下八九列，云会显得又大又稀，所以整档收一收。 */
      var narrow = this._W > 0 && this._W < 620;
      if (narrow) radius = Math.max(24, radius * 0.64);
      var size = narrow ? 18 : 23;
      var buckets = new Map();
      for (var k = 0; k < pts.length; k++) {
        var pp = pts[k];
        var gx = Math.floor(pp.x / radius), gy = Math.floor(pp.y / radius);
        var key = gx + ":" + gy;
        var cell = buckets.get(key);
        if (!cell) { cell = { n: 0, sx: 0, sy: 0, gx: gx, gy: gy, by: new Map() }; buckets.set(key, cell); }
        cell.n++; cell.sx += pp.x; cell.sy += pp.y;
        var gk = pp.it.batch;
        var g = cell.by.get(gk);
        if (g) { g.n++; g.items.push(pp.it); }
        else cell.by.set(gk, { n: 1, items: [pp.it] });
      }
      this._placeOn = false;
      var total = 0;
      buckets.forEach(function (cell) {
        var cx = (cell.gx + 0.5) * radius, cy = (cell.gy + 0.5) * radius;
        var mx = cell.sx / cell.n, my = cell.sy / cell.n;
        /* 加一点抖动，不然一朵朵排在格心，像铺了一层纽扣。
           幅度按格子算但封顶 9px：格子宽到 44px 时抖半格会把海边的云推到岸线外。 */
        var amp = Math.min(radius * 0.42, 9);
        var jx = (self._rnd(cell.gx, cell.gy, 7) - 0.5) * amp;
        var jy = (self._rnd(cell.gx, cell.gy, 9) - 0.5) * amp;
        var ox = cx + (mx - cx) * 0.5 + jx;
        var oy = cy + (my - cy) * 0.5 + jy;
        var cols = [];
        cell.by.forEach(function (v) { cols.push(v); });
        cols.sort(function (a, b) { return b.n - a.n; });
        /* 一格只画一朵云：按格内最多的那个批次上色。
           几个批次叠着画会糊成一团花，点开名单本来也能看全。 */
        var all = [];
        for (var ci = 0; ci < cols.length; ci++) all = all.concat(cols[ci].items);
        var sz = size * (0.92 + self._rnd(cell.gx, cell.gy, 11) * 0.16);
        self._drawCellIcon(cols[0].items[0].cat, ox, oy, sz, all, cell);
        total++;
      });
      this._density = { radius: radius, symbols: total, cells: buckets.size };
    }

    /* 每格一个稳定的伪随机数（同一格每次都是同一个值，重绘不抖） */
    _rnd(a, b, c) {
      var v = (a * 73856093) ^ (b * 19349663) ^ (c * 83492791);
      v = (v ^ (v >>> 13)) * 1274126177;
      return ((v ^ (v >>> 16)) >>> 0) / 4294967296;
    }

    /* 聚合模式下单个点位的尺寸：跟格宽走，保证不超过半格 */
    _singleSize(radius) {
      if (!radius) return this._pointR() * 2.65;
      return clamp(radius * 0.46, 13, 30);
    }

    _drawFaded() {
      var ctx = this.ctx;
      var narrow = this._W > 0 && this._W < 620;
      var ratio = this.items.length ? this.matchedMap.length / this.items.length : 0;
      /* 未命中的项目只留作空间背景：中性小点，避免几千个彩色形状叠成一团 */
      ctx.save();
      ctx.globalAlpha = ratio < 0.45 ? 0.15 : 0.10;
      ctx.fillStyle = this.state.bg === "admin" ? "rgba(154,178,190,.9)" : "rgba(58,52,40,.85)";
      var r = ratio < 0.45 ? (narrow ? 0.9 : 1.35) : (narrow ? 1.2 : 1.7);
      var envOn = this._envFilterActive(this.mapState);
      for (var i = 0; i < this.items.length; i++) {
        var it = this.items[i];
        if (it._onMap || !it.coord) continue;
        if (envOn && !this._envComplete(it.e)) continue;
        var q = this._project(it.lon, it.lat, this._pp || (this._pp = { x: 0, y: 0, visible: false }));
        if (!q.visible) continue;
        ctx.beginPath();
        ctx.arc(q.x, q.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _color(it) {
      if (this.mapState.legendMode === "batch") {
        var b = this.batchById[it.batch];
        return (b && b.color) || "#c9a45c";
      }
      var c = this.catByKey[it.cat];
      return (c && c.color) || "#c9a45c";
    }

    /* 轻量碰撞避让：只在屏上标记不多时启动，位移不超过一个图标的 1.5 倍 */
    _place(x, y, size) {
      if (!this._placeOn || !this._occ) return { x: x, y: y };
      var pad = size / 2 + 4;
      var maxX = (this._W || 1440) - pad, maxY = (this._H || 900) - pad;
      x = Math.max(pad, Math.min(maxX, x));
      y = Math.max(pad, Math.min(maxY, y));
      var step = Math.max(17, size * 0.82);
      var cell = step;
      var ox0 = x, oy0 = y, maxMove = Math.max(30, size * 0.9);
      for (var attempt = 0; attempt < 8; attempt++) {
        var cx = Math.floor(x / cell), cy = Math.floor(y / cell), blocked = false;
        for (var dx = -1; dx <= 1 && !blocked; dx++) {
          for (var dy = -1; dy <= 1 && !blocked; dy++) {
            var arr = this._occ.get((cx + dx) + ":" + (cy + dy));
            if (!arr) continue;
            for (var i = 0; i < arr.length; i++) {
              var ox = x - arr[i].x, oy = y - arr[i].y;
              if (ox * ox + oy * oy < step * step) { blocked = true; break; }
            }
          }
        }
        if (!blocked) {
          var key = cx + ":" + cy;
          var bucket = this._occ.get(key);
          if (!bucket) { bucket = []; this._occ.set(key, bucket); }
          bucket.push({ x: x, y: y });
          return { x: x, y: y };
        }
        var ang = attempt * 2.399963 + 0.7;
        var nx = Math.max(pad, Math.min(maxX, x + Math.cos(ang) * step * 0.34));
        var ny = Math.max(pad, Math.min(maxY, y + Math.sin(ang) * step * 0.34));
        if (Math.hypot(nx - ox0, ny - oy0) > maxMove) return { x: ox0, y: oy0 };
        x = nx; y = ny;
      }
      return { x: ox0, y: oy0 };
    }

    /* 类图标做成「贴纸浮雕」：一次预渲染，逐帧只付一次 drawImage。
       ① 沿透明轮廓的柔和投影（不是矩形框）② 外侧暗边 ③ 暖白细描边
       ④ 图标本体 ⑤ 左上内侧高光 + 右下极淡暗面 ⑥ 选中态金色双层轮廓。
       底色深（星图）以暖白描边为主；底色浅（四档环境图）以深色轮廓为主——
       两种地形下图标都不会糊进背景。不套圆形底座，图标本体尺寸不变。 */
    _iconSprite(cat, tone, sel) {
      this._sprCache = this._sprCache || new Map();
      var key = cat + "|" + tone + (sel ? "|s" : "");
      var hit = this._sprCache.get(key);
      if (hit) return hit;
      var img = this._icons[cat];
      if (!img || !img.complete || !img.naturalWidth) return null;
      var S = 160, PAD = 24, INNER = 112;
      var cv = document.createElement("canvas");
      cv.width = cv.height = S;
      var g = cv.getContext("2d");

      /* 图标本体的剪影：所有描边与投影都从它派生 */
      function tint(color, blur) {
        var c = document.createElement("canvas");
        c.width = c.height = S;
        var x = c.getContext("2d");
        if (blur) x.filter = "blur(" + blur + "px)";
        x.drawImage(img, PAD, PAD, INNER, INNER);
        x.globalCompositeOperation = "source-in";
        x.fillStyle = color;
        x.fillRect(0, 0, S, S);
        return c;
      }
      /* 8 向平移叠出一圈等宽的边 */
      function rim(color, radius, alpha, yOff) {
        var t = tint(color);
        g.globalAlpha = alpha;
        for (var i = 0; i < 8; i++) {
          var a = i * Math.PI / 4;
          g.drawImage(t, Math.cos(a) * radius, (yOff || 0) + Math.sin(a) * radius);
        }
        g.globalAlpha = 1;
      }
      /* ① 投影：模糊剪影向下偏移，形状跟着图标走。
         贴纸按 160px 预渲染、实际画到 26–30px，所以半径/模糊都要按 ≈5.5 倍放，
         屏幕上才是 1–2px 的边。 */
      var sh = tint("rgba(14,12,8,.95)", 9);
      g.globalAlpha = tone === "dark" ? 0.5 : 0.5;
      g.drawImage(sh, 0, 11);
      g.globalAlpha = 1;
      /* ② 外暗边：浅底上把图标从纸色里「抠」出来 */
      rim(tone === "dark" ? "rgba(16,20,16,.85)" : "rgba(42,32,18,.92)", 6, tone === "dark" ? 0.4 : 0.8, 1);
      /* ③ 暖白描边：深底上的主要轮廓，浅底上只留一道细亮边 */
      rim("#fff6e4", 3.4, tone === "dark" ? 0.95 : 0.55, 0);
      /* 选中：金色双层轮廓，贴着形状走，不是圆环 */
      if (sel) {
        rim("#e9c983", 13, 0.45, 1);
        rim("#f0d79c", 8.5, 0.95, 1);
      }
      /* ④ 本体 */
      g.drawImage(img, PAD, PAD, INNER, INNER);
      /* ⑤ 只落在图标像素上的受光与暗面 */
      g.save();
      g.beginPath();
      g.rect(PAD, PAD, INNER, INNER);
      g.clip();
      g.globalCompositeOperation = "source-atop";
      var hi = g.createLinearGradient(PAD, PAD, PAD + INNER * 0.9, PAD + INNER * 0.9);
      hi.addColorStop(0, "rgba(255,252,240," + (tone === "dark" ? ".34" : ".26") + ")");
      hi.addColorStop(0.42, "rgba(255,252,240,.06)");
      hi.addColorStop(1, "rgba(60,44,22,0)");
      g.fillStyle = hi;
      g.fillRect(PAD, PAD, INNER, INNER);
      var shd = g.createLinearGradient(PAD + INNER, PAD + INNER, PAD + INNER * 0.35, PAD + INNER * 0.35);
      shd.addColorStop(0, "rgba(38,28,14,.16)");
      shd.addColorStop(0.6, "rgba(38,28,14,0)");
      g.fillStyle = shd;
      g.fillRect(PAD, PAD, INNER, INNER);
      g.restore();
      g.globalCompositeOperation = "source-over";
      var spr = { cv: cv, S: S, INNER: INNER };
      this._sprCache.set(key, spr);
      return spr;
    }

    _drawSticker(cat, x, y, size, sel) {
      var tone = this.state.bg === "admin" ? "dark" : "light";
      var spr = this._iconSprite(cat, tone, !!sel);
      if (!spr) {
        this._shape(SHAPE_OF[cat] || "circle", x, y, size * 0.34, this._color({ cat: cat }), 1);
        return;
      }
      var d = size * (spr.S / spr.INNER);
      this.ctx.drawImage(spr.cv, x - d / 2, y - d / 2, d, d);
    }

    /* 选中项的地图标记：脉冲光环 + 放大的类图标 + 名称标签。
       全国视野下图标只有 20px、还和邻居挤在一起，从表格跳过来根本认不出是哪一枚；
       这一枚画在所有符号之上，下面那张卡片就贴在它旁边。 */
    _drawFocusPin() {
      var id = this.state.selectedId;
      if (!id || !this.byItem) return;
      var it = this.byItem.get(String(id));
      if (!it || !it.coord) return;
      var q = this._project(it.lon, it.lat, this._pp || (this._pp = { x: 0, y: 0, visible: false }));
      if (!q.visible) return;
      var ctx = this.ctx, x = q.x, y = q.y, W = this._W || 0;
      var gold = "233,201,131";
      var now = (global.performance && global.performance.now) ? global.performance.now() : Date.now();
      var ph = (now % 2000) / 2000;

      ctx.save();
      /* 底光：先把这一枚从周围暗下去的图标里托起来 */
      var glow = ctx.createRadialGradient(x, y, 2, x, y, 48);
      glow.addColorStop(0, "rgba(" + gold + ",.34)");
      glow.addColorStop(0.42, "rgba(" + gold + ",.13)");
      glow.addColorStop(1, "rgba(" + gold + ",0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, 48, 0, Math.PI * 2);
      ctx.fill();
      /* 两圈错开半拍的扩散环，二十帧一循环，静态截图也看得出「这里」 */
      for (var k = 0; k < 2; k++) {
        var t = (ph + k * 0.5) % 1;
        ctx.beginPath();
        ctx.arc(x, y, 19 + 31 * t, 0, Math.PI * 2);
        ctx.lineWidth = 1.7 - t * 1.1;
        ctx.strokeStyle = "rgba(" + gold + "," + (0.6 * (1 - t)).toFixed(3) + ")";
        ctx.stroke();
      }
      ctx.restore();

      var size = W && W < 620 ? 30 : 34;
      this._drawSticker(it.cat, x, y, size, true);
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, size * 0.8, 0, Math.PI * 2);
      ctx.lineWidth = 1.1;
      ctx.strokeStyle = "rgba(240,215,156,.6)";
      ctx.stroke();
      ctx.restore();

      var name = (it.r && it.r.name) || "";
      if (!name || !W) return;
      ctx.save();
      ctx.font = '500 13px "Noto Serif SC","Songti SC","STSong",serif';
      var maxW = Math.min(320, W - 24);
      if (ctx.measureText(name).width > maxW - 22) {
        while (name.length > 4 && ctx.measureText(name + "…").width > maxW - 22) name = name.slice(0, -1);
        name += "…";
      }
      var tw = ctx.measureText(name).width;
      var padX = 11, hh = 27, w = tw + padX * 2;
      var lx = clamp(x - w / 2, 10, W - w - 10);
      var above = y - size * 0.8 - 12 - hh > 8;
      var ly = above ? y - size * 0.8 - 12 - hh : y + size * 0.8 + 12;

      /* 引线：标签始终指着这一枚图标 */
      ctx.strokeStyle = "rgba(233,201,131,.45)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, above ? y - size * 0.8 - 1 : y + size * 0.8 + 1);
      ctx.lineTo(x, above ? ly + hh : ly);
      ctx.stroke();

      this._roundRect(lx, ly, w, hh, 3);
      ctx.fillStyle = "rgba(7,13,20,.92)";
      ctx.fill();
      ctx.strokeStyle = "rgba(233,201,131,.38)";
      ctx.stroke();

      ctx.fillStyle = "#f2e8d5";
      ctx.textBaseline = "middle";
      ctx.fillText(name, lx + padX, ly + hh / 2 + 0.5);
      ctx.restore();
    }

    /* 悬停的那一枚：上浮 4px、放大到 1.09，影子略加浓，画在所有符号之上 */
    _flushHover() {
      var h = this._hoverDraw;
      this._hoverDraw = null;
      if (!h) return;
      if (h.kind === "batch") { this._flushHoverCloud(h); return; }
      var tone = this.state.bg === "admin" ? "dark" : "light";
      var spr = this._iconSprite(h.cat, tone, false);
      if (!spr) return;
      var size = h.size * 1.14;
      var d = size * (spr.S / spr.INNER);
      var ctx = this.ctx;
      ctx.save();
      ctx.globalAlpha = 0.3;
      ctx.drawImage(this._shadow(), h.x - size * 0.64, h.y + 3 - size * 0.52, size * 1.28, size * 1.28);
      ctx.globalAlpha = 1;
      ctx.drawImage(spr.cv, h.x - d / 2, h.y - 5 - d / 2, d, d);
      ctx.restore();
    }

    /* 悬停的云纹贴纸：上浮 5px、放大 12%，影子留在原地并加浓（阴影跟着云形） */
    _flushHoverCloud(h) {
      var tone = this.state.bg === "admin" ? "dark" : "light";
      var ctx = this.ctx;
      var d0 = h.size * 1.12;
      var d = d0 * 1.12;
      var spr = this._cloudSprite(h.batch, tone, !!h.sel, false);
      if (!spr) return;
      /* 记下这一朵的几何，鼠标离开时据此补一段回落动画 */
      this._lastCloud = { kind: "batch", batch: h.batch, x: h.x, y: h.y, size: h.size, sel: !!h.sel };
      ctx.save();
      ctx.globalAlpha = tone === "dark" ? 0.36 : 0.42;
      ctx.drawImage(this._cloudShadowSprite(),
        h.x - d0 * 0.70, h.y + 5 - d0 * 0.64, d0 * 1.40, d0 * 1.40);
      ctx.globalAlpha = 1;
      ctx.drawImage(spr.cv, h.x - d / 2, h.y - 5 - d / 2, d, d);
      ctx.restore();
    }

    /* 悬停回落的缓动：0→1 之间把上浮量、放大量、影子浓度按 easeOut 收回去，
       只跑 190ms，之后彻底停手，静止态由正常的 _draw 负责。 */
    _flushCool() {
      var c = this._cool;
      if (!c) return;
      var t = ((global.performance || Date).now() - c.t0) / 190;
      if (!(t < 1)) { this._cool = null; return; }
      if (t < 0) t = 0;
      var e = 1 - (1 - t) * (1 - t) * (1 - t);
      var h = c.h;
      var tone = this.state.bg === "admin" ? "dark" : "light";
      var spr = this._cloudSprite(h.batch, tone, !!h.sel, false);
      if (!spr) { this._cool = null; return; }
      var ctx = this.ctx;
      var d0 = h.size * 1.12;
      var d = d0 * (1 + 0.12 * (1 - e));
      var lift = 5 * (1 - e);
      ctx.save();
      ctx.globalAlpha = (tone === "dark" ? 0.36 : 0.42) * (0.45 + 0.55 * (1 - e));
      ctx.drawImage(this._cloudShadowSprite(),
        h.x - d0 * 0.70, h.y + 4 * (1 - e) - d0 * 0.64, d0 * 1.40, d0 * 1.40);
      ctx.globalAlpha = 1;
      ctx.drawImage(spr.cv, h.x - d / 2, h.y - lift - d / 2, d, d);
      ctx.restore();
    }

    /* 图标底下那一小片投影，以前是给每枚图标设 ctx.shadowBlur。
       canvas 的模糊投影每枚图标都要走一次离屏模糊：全国尺度只有几百枚聚合点还好，
       一放大到省/市（不聚合，一屏七八百枚）就直接把 GPU 打满（实测 7fps）。
       改成一张预渲染的影子贴图，每枚图标只多一次 drawImage，观感几乎不变，成本接近 0。 */
    _shadow() {
      if (this._shadowSprite) return this._shadowSprite;
      var c = document.createElement("canvas");
      c.width = c.height = 64;
      var g = c.getContext("2d");
      var grd = g.createRadialGradient(32, 32, 1, 32, 32, 31);
      grd.addColorStop(0, "rgba(0,0,0,0.60)");
      grd.addColorStop(0.5, "rgba(0,0,0,0.34)");
      grd.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = grd;
      g.beginPath();
      g.arc(32, 32, 31, 0, Math.PI * 2);
      g.fill();
      this._shadowSprite = c;
      return c;
    }

    _drawSingle(it, x, y, sizeOverride) {
      var ctx = this.ctx;
      var r = this._pointR();
      var size = sizeOverride || r * 2.65;
      var pos = this._place(x, y, size);
      x = pos.x; y = pos.y;
      var admin = this.state.bg === "admin";
      var dimmed = document.body.classList.contains("card-open") && String(this.state.selectedId) !== String(it.id);
      if (dimmed) { ctx.save(); ctx.globalAlpha = 0.26; }

      var hovered = !dimmed && this._hoverKey === "i" + it.id;
      if (this.mapState.legendMode === "batch") {
        /* 批次视角：孤零零的一条也画云纹，跟聚合点一致（只有一个批次色） */
        if (admin) {
          this._drawStars(it.batch, x, y, size);
        } else if (hovered) {
          this._hoverDraw = { kind: "batch", batch: it.batch, x: x, y: y, size: size, sel: this.state.selectedId === it.id };
        } else {
          this._drawCloud(it.batch, x, y, size, this.state.selectedId === it.id);
        }
      } else if (hovered) {
        /* 悬停的这一枚先不画，留到全部符号之后单独上浮、放大，画在最上层 */
        this._hoverDraw = { cat: it.cat, x: x, y: y, size: size };
      } else {
        this._drawSticker(it.cat, x, y, size, this.state.selectedId === it.id);
      }

      var e = it.e;
      if (e && e.elev == null) {
        ctx.save();
        ctx.strokeStyle = admin ? "rgba(250,240,214,.9)" : "rgba(20,28,22,.9)";
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(x - size * 0.30, y + size * 0.36);
        ctx.lineTo(x + size * 0.02, y + size * 0.04);
        ctx.stroke();
        ctx.restore();
      }
      if (dimmed) ctx.restore();
      this._hits.push({
        x: x, y: hovered ? y - 4 : y,
        r: Math.max(11, size * (this.mapState.legendMode === "batch" ? 0.62 : 0.52)),
        item: it, key: "i" + it.id
      });
    }

    _roundRect(x, y, w, h, r) {
      var ctx = this.ctx;
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }

    _batchChar(b) {
      return { "1": "壹", "2": "贰", "3": "叁", "4": "肆", "5": "伍" }[String(b)] || "·";
    }

    /* 银河式星点：预渲染一张「亮核 + 彩色光晕 + 十字星芒」的贴图，按颜色缓存。
       一帧几百枚星点时，贴图 + lighter 合成比逐枚画径向渐变便宜得多；
       也仍然不用 shadowBlur（放大后几千枚星会把 GPU 打满）。 */
    _starSprite(color) {
      this._starCache = this._starCache || new Map();
      var hit = this._starCache.get(color);
      if (hit) return hit;
      var S = 128, h = S / 2;
      var c = document.createElement("canvas");
      c.width = c.height = S;
      var g = c.getContext("2d");
      var halo = g.createRadialGradient(h, h, 0, h, h, h);
      halo.addColorStop(0, "rgba(255,255,255,1)");
      halo.addColorStop(0.10, "rgba(255,255,255,.90)");
      halo.addColorStop(0.18, "rgba(255,255,255,.30)");
      halo.addColorStop(0.42, "rgba(255,255,255,.055)");
      halo.addColorStop(0.72, "rgba(255,255,255,.012)");
      halo.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = halo;
      g.fillRect(0, 0, S, S);
      /* 十字星芒：银河照片里亮星被拍出来的衍射光 */
      var beam = g.createLinearGradient(0, h, S, h);
      beam.addColorStop(0, "rgba(255,255,255,0)");
      beam.addColorStop(0.30, "rgba(255,255,255,.10)");
      beam.addColorStop(0.5, "rgba(255,255,255,.92)");
      beam.addColorStop(0.70, "rgba(255,255,255,.10)");
      beam.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = beam;
      g.fillRect(0, h - 1.1, S, 2.2);
      var beamV = g.createLinearGradient(h, 0, h, S);
      beamV.addColorStop(0, "rgba(255,255,255,0)");
      beamV.addColorStop(0.36, "rgba(255,255,255,.08)");
      beamV.addColorStop(0.5, "rgba(255,255,255,.80)");
      beamV.addColorStop(0.64, "rgba(255,255,255,.08)");
      beamV.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = beamV;
      g.fillRect(h - 0.9, 0, 1.8, S);
      /* 只在已画过的像素上盖色，边缘的透明度保留 */
      g.globalCompositeOperation = "source-atop";
      g.fillStyle = color || "#e8cf9a";
      g.fillRect(0, 0, S, S);
      /* 核心再点回近白，星才是「亮的」 */
      g.globalCompositeOperation = "lighter";
      var core = g.createRadialGradient(h, h, 0, h, h, h * 0.22);
      core.addColorStop(0, "rgba(255,255,255,.96)");
      core.addColorStop(0.45, "rgba(255,252,242,.44)");
      core.addColorStop(1, "rgba(255,250,235,0)");
      g.fillStyle = core;
      g.fillRect(0, 0, S, S);
      g.globalCompositeOperation = "source-over";
      this._starCache.set(color, c);
      return c;
    }

    /* 行政区划底的批次标记仍是原来那撮星点：一格 4–10 粒带星芒的光点，中心压一枚亮核 */
    _drawStars(batch, x, y, size) {
      var col = (this.batchById[String(batch)] || {}).color || "#c9a45c";
      var ix = x | 0, iy = y | 0;
      var n = 4 + Math.floor(this._rnd(ix, iy, 3) * 7);
      for (var i = 0; i < n; i++) {
        var a = this._rnd(i, ix, 5) * Math.PI * 2;
        var rr = (0.25 + this._rnd(i, iy, 6) * 0.75) * size * 0.5;
        var s = size * (0.22 + this._rnd(i, ix, 8) * 0.22);
        this._drawBatchStar(batch, x + Math.cos(a) * rr, y + Math.sin(a) * rr, s, col, 0.5 + this._rnd(i, iy, 9) * 0.45);
      }
      this._drawBatchStar(batch, x, y, size * 0.46, col, 1);
    }

    /* 批次点位：一枚银河式星点，颜色区分批次；「壹贰叁肆伍」只留在图例里 */
    _drawBatchStar(batch, x, y, size, color, alpha) {
      var ctx = this.ctx;
      var R = Math.max(5.5, size * 0.92);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = (alpha == null ? 1 : alpha) * (this.state.bg === "admin" ? 0.95 : 0.78);
      ctx.drawImage(this._starSprite(color || "#e8cf9a"), x - R, y - R, R * 2, R * 2);
      ctx.restore();
    }

    /* ── 批次标记：一枚「如意云纹」立体贴纸 ──────────────────────
       参考图的做法其实是「同一张剪影的多层叠印」：地影、厚度、暗边、
       亮边、云体、内圈云线。所有层都从同一张云纹剪影派生，所以投影贴的
       是云的形状，永远不会出现一个矩形阴影框。
       颜色仍然取批次色（跟以前一致），只按底图明暗换描边与亮边：
       浅色底用深墨描边，深色底用暖白描边，两边的图标都不会融进底图。 */
    _shade(hex, k) {
      var n = parseInt(String(hex || "#c9a45c").replace("#", ""), 16);
      if (!Number.isFinite(n)) n = 0xc9a45c;
      var r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
      var t = k > 0 ? 255 : 0, p = Math.abs(k);
      r = Math.round(r + (t - r) * p);
      g = Math.round(g + (t - g) * p);
      b = Math.round(b + (t - b) * p);
      return "rgb(" + r + "," + g + "," + b + ")";
    }

    /* 云纹剪影：三团云 + 一抹云脚，并集就是一朵如意云。
       这里只画白色剪影，轮廓、厚度、投影全交给 _cloudSprite 叠印。 */
    _cloudSil() {
      if (this._cloudSilCv) return this._cloudSilCv;
      var S = 160, PAD = 24, U = 112;
      var c = document.createElement("canvas");
      c.width = c.height = S;
      var g = c.getContext("2d");
      g.fillStyle = "#fff";
      var lobes = [
        [0.478, 0.610, 0.316, 0.170],   /* 云脚：宽而扁，兜住三个团 */
        [0.244, 0.540, 0.170, 0.170],   /* 左团：略低 */
        [0.500, 0.418, 0.240, 0.240],   /* 中团：最高最大 */
        [0.754, 0.528, 0.176, 0.176]    /* 右团：比左团稍大 */
      ];
      for (var i = 0; i < lobes.length; i++) {
        g.beginPath();
        g.ellipse(PAD + U * lobes[i][0], PAD + U * lobes[i][1], U * lobes[i][2], U * lobes[i][3], 0, 0, Math.PI * 2);
        g.fill();
      }
      this._cloudSilCv = c;
      return c;
    }

    _cloudSprite(batch, tone, sel, shadow) {
      this._cloudCache = this._cloudCache || new Map();
      var color = (this.batchById[String(batch)] || {}).color || "#c9a45c";
      var key = batch + "|" + color + "|" + tone + (sel ? "|s" : "") + (shadow ? "|sh" : "");
      var hit = this._cloudCache.get(key);
      if (hit) return hit;
      var S = 160, PAD = 24, INNER = 112;
      var sil = this._cloudSil();

      function blank() {
        var t = document.createElement("canvas");
        t.width = t.height = S;
        return t;
      }
      function silTint(col, blur) {
        var t = blank();
        var x = t.getContext("2d");
        if (blur) x.filter = "blur(" + blur + "px)";
        x.drawImage(sil, 0, 0);
        x.filter = "none";
        x.globalCompositeOperation = "source-in";
        x.fillStyle = col;
        x.fillRect(0, 0, S, S);
        return t;
      }
      function silScaled(k, dy) {
        var t = blank();
        var x = t.getContext("2d");
        x.translate(S / 2, S / 2 + dy);
        x.scale(k, k);
        x.drawImage(sil, -S / 2, -S / 2);
        return t;
      }
      function fillSil(t, style) {
        var x = t.getContext("2d");
        x.globalCompositeOperation = "source-in";
        x.fillStyle = style;
        x.fillRect(0, 0, S, S);
        return t;
      }

      var cv = blank();
      var g = cv.getContext("2d");
      /* 沿圆周平移叠出一圈等宽的边：贴纸按 160px 预渲染、实画 25–30px，
         半径按 ≈5.5 倍放，屏幕上才是 1–2px。16 个方向而不是 8 个，
         8 向在 13px 半径上会留 1px 的锯齿，缩到 25px 就成了毛边。 */
      /* 描边 = 同一张剪影按比例放大一圈：云体随后会盖住中间，
         只留下外面那圈等宽的边。比「沿圆周平移 16 份」平滑，
         细到 1px 也不会变成一圈珠子。 */
      function rim(col, radius, alpha, yOff) {
        var t = silTint(col);
        var s = 1 + radius / 56;
        var sz = S * s;
        g.globalAlpha = alpha;
        g.drawImage(t, (S - sz) / 2, (S - sz) / 2 + (yOff || 0), sz, sz);
        g.globalAlpha = 1;
      }

      var cream = "#fff6e4";
      /* ① 地影：模糊的云纹剪影下移，形状跟着云走 */
      if (shadow) {
        var sh = silTint("rgba(12,10,6,.95)", 11);
        g.globalAlpha = tone === "dark" ? 0.38 : 0.44;
        g.drawImage(sh, 0, 15);
        g.globalAlpha = 1;
      }
      /* ② 下层云：小一号、压下去 13px，是第二张纸垫在底下，
         只在下缘露出窄窄一弯，加一道暖白边把它和上面的云分开 */
      var pm = silScaled(0.95, 10);
      var plate = blank();
      var pl = plate.getContext("2d");
      (function () {
        var pcv = blank();
        var pcx = pcv.getContext("2d");
        pcx.drawImage(pm, 0, 0);
        pcx.globalCompositeOperation = "source-in";
        pcx.fillStyle = cream;
        pcx.fillRect(0, 0, S, S);
        for (var i = 0; i < 16; i++) {
          var a = i * Math.PI / 8;
          pl.drawImage(pcv, Math.cos(a) * 4, Math.sin(a) * 4);
        }
      })();
      var pdark = blank();
      var pdx = pdark.getContext("2d");
      pdx.drawImage(pm, 0, 0);
      pdx.globalCompositeOperation = "source-in";
      pdx.fillStyle = this._shade(color, -0.52);
      pdx.fillRect(0, 0, S, S);
      pl.drawImage(pdark, 0, 0);
      g.drawImage(plate, 0, 0);
      /* ③ 轮廓：浅底深墨 + 暖白内圈；深底反过来。贴纸实画 25px 左右，
         贴图里 13px 的边到屏幕上才 2px，细了会糊进底图。 */
      /* 参考图那朵云的边大约是云宽的 3%，换算到这枚 25–30px 的贴纸
         只有 1px，所以描边不能按「看得清」去加粗，加粗就成卡通图章了 */
      if (tone === "dark") {
        rim("rgba(10,14,10,.92)", 12, 0.4, 2);
        rim(cream, 7, 0.98, 0);
      } else {
        /* 跟类别器物图在浅底上同一套边：细暗边 + 一道更细的暖白，不加深墨粗框 */
        rim("rgba(42,32,18,.92)", 7, 0.8, 1);
        rim(cream, 4, 0.55, 0);
      }
      /* ④ 选中：淡金双层轮廓，贴着云形，不是圆环 */
      if (sel) {
        rim("#e3ba70", 17, 0.5, 3);
        rim("#f6e0ab", 11, 0.95, 2);
      }
      /* ⑤ 云体：批次色，上浅下深 */
      var body = silTint("#ffffff");
      var bx = body.getContext("2d");
      var grd = bx.createLinearGradient(PAD, PAD + 6, PAD + INNER * 0.6, PAD + INNER);
      grd.addColorStop(0, this._shade(color, 0.2));
      grd.addColorStop(0.5, color);
      grd.addColorStop(1, this._shade(color, -0.34));
      bx.globalCompositeOperation = "source-in";
      bx.fillStyle = grd;
      bx.fillRect(0, 0, S, S);
      /* 只在云体像素上加受光：左上偏亮、右下偏暗 */
      bx.globalCompositeOperation = "source-atop";
      var hi = bx.createLinearGradient(PAD, PAD + 8, PAD + INNER * 0.9, PAD + INNER);
      hi.addColorStop(0, "rgba(255,250,232,.32)");
      hi.addColorStop(0.42, "rgba(255,250,232,.05)");
      hi.addColorStop(1, "rgba(18,12,4,.12)");
      bx.fillStyle = hi;
      bx.fillRect(0, 0, S, S);
      g.drawImage(body, 0, 0);

      var spr = { cv: cv, S: S, INNER: INNER };
      this._cloudCache.set(key, spr);
      return spr;
    }

    /* 悬停时单独铺在「地面」上的云影：贴纸上浮、放大，影子留在原地并变浓 */
    _cloudShadowSprite() {
      if (this._cloudShadowCv) return this._cloudShadowCv;
      var S = 160;
      var c = document.createElement("canvas");
      c.width = c.height = S;
      var g = c.getContext("2d");
      g.filter = "blur(9px)";
      g.drawImage(this._cloudSil(), 0, 0);
      g.filter = "none";
      g.globalCompositeOperation = "source-in";
      g.fillStyle = "rgba(10,8,4,.95)";
      g.fillRect(0, 0, S, S);
      this._cloudShadowCv = c;
      return c;
    }

    _drawCloud(batch, x, y, size, sel, noShadow) {
      var tone = this.state.bg === "admin" ? "dark" : "light";
      var spr = this._cloudSprite(batch, tone, !!sel, !noShadow);
      if (!spr) return;
      var d = size * 1.12;
      this.ctx.drawImage(spr.cv, x - d / 2, y - d / 2, d, d);
    }

    _drawSeal(batch, x, y, size, color, alpha) {
      var ctx = this.ctx;
      var admin = this.state.bg === "admin";
      var R = size * 0.46;
      var ink = color || "#c9a45c";
      ctx.save();
      ctx.globalAlpha = alpha == null ? 1 : alpha;
      ctx.translate(x, y);

      /* 地影 */
      ctx.save();
      ctx.globalAlpha *= admin ? 0.38 : 0.22;
      ctx.fillStyle = "rgba(0,0,0,.9)";
      ctx.beginPath();
      ctx.ellipse(0, R * 0.82, R * 0.72, R * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      /* 印面 */
      ctx.beginPath();
      ctx.arc(0, 0, R, 0, Math.PI * 2);
      ctx.fillStyle = admin ? "rgba(8,21,26,.9)" : "rgba(248,242,227,.94)";
      ctx.fill();

      /* 外圈与内圈 */
      ctx.lineWidth = Math.max(1.1, size * 0.055);
      ctx.strokeStyle = ink;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, R * 0.79, 0, Math.PI * 2);
      ctx.lineWidth = Math.max(0.6, size * 0.018);
      ctx.globalAlpha *= 0.55;
      ctx.stroke();
      ctx.globalAlpha = alpha == null ? 1 : alpha;

      /* 批次字 */
      ctx.fillStyle = ink;
      ctx.font = '600 ' + Math.max(8, Math.round(size * 0.46)) + 'px "Noto Serif SC","Songti SC","STSong",serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(this._batchChar(batch), 0, size * 0.015);
      ctx.restore();
    }

    /* 一格里的同一类：一枚图标 + 很淡的地影（不再挂数字徽章）。
       点开是这一类的项目列表，与以前的「聚合点」行为一致。 */
    _drawCellIcon(cat, x, y, size, items, cell) {
      var ctx = this.ctx;
      var admin = this.state.bg === "admin";
      var dimmed = document.body.classList.contains("card-open");
      var hovered = !dimmed && this._hoverKey === "c" + items[0].id;
      if (dimmed) { ctx.save(); ctx.globalAlpha = 0.3; }
      /* 选中记录落在这一格（或这一小簇）里，就给金色轮廓 */
      var selHere = false;
      for (var k = 0; k < items.length; k++) {
        if (String(items[k].id) === String(this.state.selectedId)) { selHere = true; break; }
      }
      if (this.mapState && this.mapState.legendMode === "batch") {
        /* 批次视角：行政区划底还是星点，四档环境底画云纹贴纸 */
        if (admin) this._drawStars(items[0].batch, x, y, size);
        else if (hovered) this._hoverDraw = { kind: "batch", batch: items[0].batch, x: x, y: y, size: size, sel: selHere };
        else this._drawCloud(items[0].batch, x, y, size, selHere);
      } else if (hovered) {
        this._hoverDraw = { cat: cat, x: x, y: y, size: size };
      } else {
        this._drawSticker(cat, x, y, size, selHere);
      }
      if (dimmed) ctx.restore();
      var lon = 0, lat = 0, m = 0;
      items.forEach(function (it) { if (it.coord) { lon += it.lon; lat += it.lat; m++; } });
      /* 一枚图标代表一个项目：取这一格里离图标最近的那一项（也就是这一片
         最靠中间的项目），点下去打开的就是它。 */
      var rep = items[0], bestD = Infinity;
      for (var ri = 0; ri < items.length; ri++) {
        var cand = items[ri];
        if (cand._sx == null) continue;
        var ddx = cand._sx - x, ddy = cand._sy - y, dd = ddx * ddx + ddy * ddy;
        if (dd < bestD) { bestD = dd; rep = cand; }
      }
      this._hits.push({
        x: x, y: hovered ? y - 4 : y,
        r: Math.max(11, size * (this.mapState && this.mapState.legendMode === "batch" ? 0.62 : 0.5)),
        cluster: true,
        n: items.length, items: items, rep: rep, key: "c" + items[0].id,
        lon: m ? lon / m : null, lat: m ? lat / m : null
      });
    }

    _shape(shape, x, y, r, color, alpha) {
      var ctx = this.ctx;
      var hollow = /O$/.test(shape) || shape === "ring";
      var base = shape === "ring" ? "circle" : shape.replace(/O$/, "");
      ctx.save();
      ctx.globalAlpha = alpha == null ? 1 : alpha;
      this._shapePath(base, x, y, r);
      if (hollow) {
        ctx.lineWidth = Math.max(1.5, r * 0.17);
        ctx.strokeStyle = this.state.bg === "admin" ? "rgba(5,10,16,.55)" : "rgba(245,241,229,.55)";
        ctx.stroke();
        ctx.lineWidth = Math.max(1.15, r * 0.14);
        ctx.strokeStyle = color;
        ctx.stroke();
      } else {
        ctx.fillStyle = color;
        ctx.fill();
        ctx.lineWidth = 0.8;
        ctx.strokeStyle = this.state.bg === "admin" ? "rgba(6,11,17,.6)" : "rgba(28,38,30,.5)";
        ctx.stroke();
      }
      if (shape === "ring") {
        ctx.beginPath();
        ctx.arc(x, y, r * 0.34, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
      }
      ctx.restore();
    }

    _shapePath(shape, x, y, r) {
      var ctx = this.ctx;
      ctx.beginPath();
      if (shape === "circle") {
        ctx.arc(x, y, r, 0, Math.PI * 2);
      } else if (shape === "square") {
        var s = r * 0.82;
        ctx.rect(x - s, y - s, s * 2, s * 2);
      } else if (shape === "triangle") {
        ctx.moveTo(x, y - r);
        ctx.lineTo(x + r * 0.94, y + r * 0.72);
        ctx.lineTo(x - r * 0.94, y + r * 0.72);
        ctx.closePath();
      } else if (shape === "triangleDown") {
        ctx.moveTo(x - r * 0.94, y - r * 0.72);
        ctx.lineTo(x + r * 0.94, y - r * 0.72);
        ctx.lineTo(x, y + r);
        ctx.closePath();
      } else if (shape === "diamond") {
        ctx.moveTo(x, y - r);
        ctx.lineTo(x + r * 0.9, y);
        ctx.lineTo(x, y + r);
        ctx.lineTo(x - r * 0.9, y);
        ctx.closePath();
      } else if (shape === "pentagon") {
        for (var p = 0; p < 5; p++) {
          var pa = -Math.PI / 2 + p * Math.PI * 2 / 5;
          var px = x + Math.cos(pa) * r;
          var py = y + Math.sin(pa) * r;
          if (p === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
      } else if (shape === "octagon") {
        for (var o = 0; o < 8; o++) {
          var oa = -Math.PI / 2 + Math.PI / 8 + o * Math.PI / 4;
          var ox = x + Math.cos(oa) * r * 0.96;
          var oy = y + Math.sin(oa) * r * 0.96;
          if (o === 0) ctx.moveTo(ox, oy); else ctx.lineTo(ox, oy);
        }
        ctx.closePath();
      } else if (shape === "shield") {
        ctx.moveTo(x, y - r);
        ctx.lineTo(x + r * 0.82, y - r * 0.62);
        ctx.lineTo(x + r * 0.82, y + r * 0.12);
        ctx.quadraticCurveTo(x + r * 0.8, y + r * 0.86, x, y + r);
        ctx.quadraticCurveTo(x - r * 0.8, y + r * 0.86, x - r * 0.82, y + r * 0.12);
        ctx.lineTo(x - r * 0.82, y - r * 0.62);
        ctx.closePath();
      } else {
        var R = r * 0.95;
        for (var i = 0; i < 6; i++) {
          var a = -Math.PI / 2 + i * Math.PI / 3;
          var hx = x + Math.cos(a) * R;
          var hy = y + Math.sin(a) * R;
          if (i === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
        }
        ctx.closePath();
      }
    }

    hitAt(clientX, clientY) {
      return this._hitAt(clientX, clientY);
    }

    _hitAt(clientX, clientY) {
      if (!this.stage) return null;
      var r = this.stage.getBoundingClientRect();
      var x = clientX - r.left, y = clientY - r.top;
      for (var i = this._hits.length - 1; i >= 0; i--) {
        var h = this._hits[i];
        var dx = x - h.x, dy = y - h.y;
        // 图标本体 26px，命中圈至少 14px，否则点在图标边缘会落空
        var rr = Math.max(h.r + 3, 14);
        if (dx * dx + dy * dy <= rr * rr) return h;
      }
      return null;
    }

    _onMove(e) {
      var hit = this._hitAt(e.clientX, e.clientY);
      if (!hit) { this._hideTip(); return; }
      var hk = hit.cluster ? "c" + (hit.items && hit.items[0] ? hit.items[0].id : "x") : "i" + hit.item.id;
      if (hk !== this._hoverKey) { this._hoverKey = hk; this._dirty = true; }
      var r = this.stage.getBoundingClientRect();
      this._showTip(hit, e.clientX - r.left, e.clientY - r.top);
    }

    _showTip(hit, x, y) {
      if (!this.tip) return;
      var html;
      if (hit.cluster && this.mapState.legendMode === "batch") {
        /* 批次视角：一朵云代表这一处的一批项目，悬停先报名（最近的那一项） */
        var bb = this.batchById[String(hit.items[0].batch)];
        var rp = hit.rep || hit.items[0];
        var extra = hit.n > 1 ? "这一处 " + fmtInt(hit.n) + " 个项目 · 点击列出" : "点击看详情";
        html = "<b>" + esc(rp.r.name) + "</b><span>" + esc(((bb && bb.name) || "批次") + " · " + extra) + "</span>";
      } else if (hit.cluster) {
        var top = {};
        hit.items.forEach(function (it) { top[it.cat] = (top[it.cat] || 0) + 1; });
        var best = "", bn = 0;
        Object.keys(top).forEach(function (k) { if (top[k] > bn) { bn = top[k]; best = k; } });
        var cat = this.catByKey[best];
        html = "<b>" + fmtInt(hit.n) + " 个项目</b><span>" + esc(cat ? cat.name : "复合类别") +
          " 为主 · 点击列出这一处</span>";
      } else {
        var it = hit.item, e = it.e || {};
        var c = this.catByKey[it.cat];
        var bits = [c ? c.name : (it.r.category || ""), it.r.province || ""];
        if (e.elev != null) bits.push(fmtInt(e.elev) + " m");
        if (e.tavg != null) bits.push(fmtSigned(e.tavg) + " ℃");
        html = "<b>" + esc(it.r.name) + "</b><span>" + esc(bits.filter(Boolean).join(" · ")) + "</span>";
      }
      this.tip.innerHTML = html;
      this.tip.hidden = false;
      this.tip.style.left = clamp(x, 90, this._W - 80) + "px";
      this.tip.style.top = clamp(y, 60, this._H - 30) + "px";
    }

    _hideTip() {
      if (this.tip) this.tip.hidden = true;
      if (this._hoverKey) {
        this._hoverKey = null;
        this._dirty = true;
        /* 离开时如果刚悬停过一朵云，就从悬停姿态缓动落回静止姿态 */
        var lc = this._lastCloud;
        if (lc && !this._cool) this._cool = { h: lc, t0: (global.performance || Date).now() };
      }
    }

    /* 还能不能继续放大：行政区划看 echarts zoom，地球看相机距离。
       到极限后再点簇点不会有任何视觉变化，所以改成列出项目。 */
    _zoomRoomLeft() {
      if (this.state.bg === "admin") return ((this.map && this.map.zoom) || 1) < 11.4;
      if (this.earth && this.earth.getDistance) return this.earth.getDistance() > 700;
      return true;
    }

    _zoomCluster(c) {
      if (c.lon == null || c.lat == null) return;
      this._hideTip();
      if (this._zoomRoomLeft()) {
        if (this.state.bg === "admin") {
          var z = clamp(((this.map && this.map.zoom) || 1.4) * 2.1, 2, 12);
          this.map.locate(c.lon, c.lat, z);
        } else if (this.earth && this.earth.focus) {
          this.earth.focus(c.lon, c.lat, 1000);
        }
        this._dirty = true;
        this._hideClusterList();
        return;
      }
      this._openClusterList(c);
    }

    _ensureClusterPop() {
      if (this._pop) return this._pop;
      if (!this.stage) return null;
      var self = this;
      var d = document.createElement("div");
      d.className = "ex-cluster-pop";
      d.hidden = true;
      d.setAttribute("role", "dialog");
      d.setAttribute("aria-label", "这一处的项目");
      d.addEventListener("click", function (ev) {
        var b = ev.target.closest ? ev.target.closest("[data-id]") : null;
        if (!b) return;
        ev.preventDefault();
        ev.stopPropagation();
        self._hideClusterList();
        /* false：别把镜头飞走。看的是这一处的名单，进项目就看详情卡。 */
        self.selectRecord(b.getAttribute("data-id"), false);
      });
      this.stage.appendChild(d);
      this._pop = d;
      return d;
    }

    _openClusterList(c) {
      this._hideTip();
      var pop = this._ensureClusterPop();
      if (!pop) return;
      var self = this;
      var items = (c.items || []).slice().sort(function (a, b) {
        return String(a.r.name || "").localeCompare(String(b.r.name || ""), "zh-Hans-CN");
      });
      var head = c.n > 1 ? fmtInt(c.n) + " 个项目" : "这一处 1 项";
      var sub = c.n > 1 ? "这里是这一处的项目，点名字进入" : "点名字看详情";
      var html = '<div class="ex-pop-head"><b>' + head + "</b><span>" + sub + "</span></div><ul>";
      items.forEach(function (it) {
        var cat = self.catByKey[it.cat];
        html += '<li><button type="button" data-id="' + esc(it.id) + '">' +
          self._catMark(cat) +
          '<em>' + esc(it.r.name) + '</em>' +
          '<small>' + esc([cat ? cat.name : "", it.r.province || ""].filter(Boolean).join(" · ")) + '</small>' +
          '</button></li>';
      });
      html += "</ul>";
      pop.innerHTML = html;
      pop.hidden = false;
      this._popKey = (c.items || []).map(function (x) { return String(x.id); }).sort().join("|");

      var r = this.stage.getBoundingClientRect();
      var w = pop.offsetWidth || 244, h = pop.offsetHeight || 220;
      /* 右边界收在地图右沿，并让开南海小图与 +/− 控件：浮层不该钻到常驻筛选栏底下，
         也不该压住右下角那两个东西。 */
      var mapBox = this.map && this.map.chart ? this.map.chart.getDom() : null;
      var right = mapBox ? mapBox.getBoundingClientRect().width : r.width;
      /* 三维地球模式下没有 map.chart，右边界改看筛选栏与地图容器，别让浮层跑到栏底下 */
      var dock = document.getElementById("filters");
      if (dock) {
        var dr = dock.getBoundingClientRect();
        if (dr.width > 4) right = Math.min(right, dr.left - 8);
      } else if (this.map && this.map.chart) {
        right = Math.min(right, r.width);
      }
      var sea = document.getElementById("sea-inset");
      if (sea) {
        var sr = sea.getBoundingClientRect();
        if (sr.width > 4 && sr.left > 40) right = Math.min(right, sr.left - 8);
      }
      var rightLimit = Math.max(12, right - w - 12);
      var x = c.x + 18;
      if (x + w > right) {
        var flip = c.x - w - 18;
        /* 只差一点就挪回来，差得多才翻到图标左边 */
        x = flip >= 12 && x + w - right > 64 ? flip : rightLimit;
      }
      x = clamp(x, 12, rightLimit);
      var y = clamp(c.y - 26, 12, Math.max(12, r.height - h - 12));
      pop.style.left = x + "px";
      pop.style.top = y + "px";
    }

    _hideClusterList() {
      if (this._pop && !this._pop.hidden) this._pop.hidden = true;
    }

    /* ---------------- 结论 ---------------- */
    _renderConclusions() {
      var els = this.notesEls.filter(Boolean);
      if (!els.length) return;
      var withEnv = this.items.filter(function (it) { return !!it.e; });
      var total = this.items.length;
      var elevN = 0, pftN = 0, tempN = 0, precN = 0;
      withEnv.forEach(function (it) {
        if (it.e.elev != null) elevN++;
        if (it.e.pft_group) pftN++;
        if (it.e.tavg != null) tempN++;
        if (it.e.prec != null) precN++;
      });
      if (!withEnv.length) {
        els.forEach(function (el) { el.innerHTML = '<div class="conclusion-item"><h4>环境记录</h4><p>环境数据尚未载入，刷新页面或检查 data/env/env-data.js 后重试。</p></div>'; });
        return;
      }
      function top(key, dir) {
        return withEnv.filter(function (it) { return it.e[key] != null; })
          .sort(function (a, b) { return dir * (a.e[key] - b.e[key]); })
          .slice(0, 3);
      }
      function items(list, key, unit) {
        return list.map(function (it) {
          var v = it.e[key];
          var vs = key === "tavg" ? fmtSigned(v) + " " + unit : fmtInt(Math.round(v)) + " " + unit;
          return "<b>" + esc(it.r.name) + "</b>（" + esc(it.r.province || "—") + "，" + vs + "）";
        }).join("；");
      }
      var blocks = [];
      blocks.push('<div class="conclusion-item"><h4>环境记录覆盖</h4><p>共 <b>' + fmtInt(withEnv.length) + "</b> / " + fmtInt(total) +
        " 项有环境记录（" + (withEnv.length / total * 100).toFixed(1) + "%）；海拔 <b>" + fmtInt(elevN) +
        "</b> 项、植被 <b>" + fmtInt(pftN) + "</b> 项、气温 <b>" + fmtInt(tempN) + "</b> 项、降水 <b>" + fmtInt(precN) +
        "</b> 项。缺值项目默认保留在筛选结果中。</p></div>");
      blocks.push('<div class="conclusion-item"><h4>海拔最高 · 3 项</h4><p>' + items(top("elev", -1), "elev", "m") + "</p></div>");
      blocks.push('<div class="conclusion-item"><h4>海拔最低 · 3 项</h4><p>' + items(top("elev", 1), "elev", "m") + "</p></div>");
      blocks.push('<div class="conclusion-item"><h4>降水最多 · 3 项</h4><p>' + items(top("prec", -1), "prec", "mm") + "</p></div>");
      blocks.push('<div class="conclusion-item"><h4>降水最少 · 3 项</h4><p>' + items(top("prec", 1), "prec", "mm") + "</p></div>");
      blocks.push('<div class="conclusion-item"><h4>年均温最高 · 3 项</h4><p>' + items(top("tavg", -1), "tavg", "℃") + "</p></div>");
      blocks.push('<div class="conclusion-item"><h4>年均温最低 · 3 项</h4><p>' + items(top("tavg", 1), "tavg", "℃") + "</p></div>");
      var html = blocks.join("");
      els.forEach(function (el) { el.innerHTML = html; });
    }
  }

  global.Explore = Explore;
})(window);
