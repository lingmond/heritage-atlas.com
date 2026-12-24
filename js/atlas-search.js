/* 首页 · 非遗项目即时搜索：输入关键词，选择结果后定位到地图并打开详情卡。
   独立于 offline.bundle.js，等 window.__heritage 就绪后建立内存索引。 */
(function () {
  "use strict";

  var root = document.getElementById("atlas-search");
  var input = document.getElementById("atlas-search-input");
  var goBtn = document.getElementById("atlas-search-go");
  var resultsEl = document.getElementById("atlas-search-results");
  if (!root || !input || !goBtn || !resultsEl) return;

  var heritage = null;
  var index = [];
  var results = [];
  var active = -1;
  var composing = false;
  var initTimer = null;

  function norm(value) {
    return String(value == null ? "" : value)
      .toLowerCase()
      .replace(/[\s\u3000]+/g, " ")
      .trim();
  }

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function initial(name) {
    var s = String(name == null ? "" : name).trim();
    return s ? s.slice(0, 1) : "？";
  }

  function iconFor(record) {
    try {
      if (heritage && typeof heritage.iconSrc === "function" && record.categoryKey) {
        return heritage.iconSrc(record.categoryKey);
      }
    } catch (err) { /* 索引图标失败时退回默认图标 */ }
    return "assets/icons/map/" + (record.categoryKey || "literature") + ".webp?v=4";
  }

function buildIndex(records, h) {
  var categoryNames = {};
  (h.categories || []).forEach(function (cat) { categoryNames[cat.key] = cat.name; });
  var next = [];
  var projectById = {};
  for (var i = 0; i < records.length; i++) {
    var r = records[i];
    projectById[String(r.id)] = r;
    var category = r.category || categoryNames[r.categoryKey] || "";
      var areaLabel = r.declareArea || [r.province, r.prefecture].filter(Boolean).join(" ") || "";
      var area = [r.declareArea, r.province, r.prefecture].filter(Boolean).join(" ");
      /* 只按项目名称与申报地区搜索；类别、批次只用于地图筛选。 */
    var parts = [r.name, area];
    next.push({
      kind: "project",
      r: r,
      i: next.length,
      name: norm(r.name),
        area: norm(area),
        hay: norm(parts.join(" ")),
        catLabel: category,
      areaLabel: areaLabel
    });
  }
  /* 传承人也进入地图搜索：选取其关联项目定位，姓名、地区与关联项目都可检索。 */
  var repRoot = window.__HERITAGE_DATA && window.__HERITAGE_DATA["data/representatives.json"];
  var reps = repRoot && repRoot.records ? repRoot.records : [];
  for (var j = 0; j < reps.length; j++) {
    var rep = reps[j];
    var pids = (rep.projectIds || []).map(String);
    var project = pids.length ? projectById[pids[0]] : null;
    if (!project) continue;
    var repCat = rep.category || categoryNames[project.categoryKey] || project.category || "";
    var repAreaLabel = rep.declareArea || project.declareArea ||
      ([project.province, project.prefecture].filter(Boolean).join(" ") || "");
    var repArea = [rep.declareArea, project.declareArea, project.province, project.prefecture]
      .filter(Boolean).join(" ");
    var repHay = [rep.name, repArea, rep.projectName, project.name, project.code]
      .filter(Boolean).join(" ");
    next.push({
      kind: "rep",
      r: rep,
      project: project,
      i: next.length,
      name: norm(rep.name),
      area: norm(repArea),
      hay: norm(repHay),
      catLabel: repCat,
      areaLabel: repAreaLabel,
      projectLabel: rep.projectName || project.name || ""
    });
  }
  index = next;
}

  function scoreEntry(entry, q, tokens) {
    var name = entry.name;
    if (name === q) return 0;
    if (name.indexOf(q) === 0) return 1;
    if (name.indexOf(q) > 0) return 2;
    if (tokens.length > 1) {
      var allInName = true;
      for (var i = 0; i < tokens.length; i++) {
        if (name.indexOf(tokens[i]) < 0) { allInName = false; break; }
      }
      if (allInName) return 3;
    }
    if (entry.area.indexOf(q) >= 0) return 4;
    return 5;
  }

  function findMatches(q) {
    var tokens = q.split(" ").filter(Boolean);
    var out = [];
    for (var i = 0; i < index.length; i++) {
      var entry = index[i];
      var ok = true;
      for (var t = 0; t < tokens.length; t++) {
        if (entry.hay.indexOf(tokens[t]) < 0) { ok = false; break; }
      }
      if (!ok) continue;
    out.push({ entry: entry, score: scoreEntry(entry, q, tokens) });
  }
  out.sort(function (a, b) {
    return a.score - b.score ||
      (a.entry.kind === "rep" ? 1 : 0) - (b.entry.kind === "rep" ? 1 : 0) ||
      a.entry.name.length - b.entry.name.length ||
      a.entry.i - b.entry.i;
  });
    return out.map(function (row) { return row.entry; });
  }

  function openResults() {
    resultsEl.hidden = false;
    root.classList.add("is-open");
    input.setAttribute("aria-expanded", "true");
  }

  function closeResults() {
    resultsEl.hidden = true;
    root.classList.remove("is-open");
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
  }

  function renderList(q) {
    var html = "";
    if (!results.length) {
      html = '<div class="atlas-search-empty">未找到与「' + esc(q) +
        '」相关的项目或传承人，试试姓名、项目名称或地区</div>';
    } else {
      for (var i = 0; i < results.length; i++) {
        var entry = results[i];
        var r = entry.r;
        var isRep = entry.kind === "rep";
        var meta = isRep
          ? ["传承人", entry.catLabel, entry.projectLabel, entry.areaLabel].filter(Boolean).join(" · ")
          : [entry.catLabel, entry.areaLabel].filter(Boolean).join(" · ");
        var iconHtml = isRep
          ? '<span class="atlas-search-icon atlas-search-avatar" aria-hidden="true">' + esc(initial(r.name)) + "</span>"
          : '<img class="atlas-search-icon" src="' + esc(iconFor(r)) + '" alt="" loading="lazy" decoding="async" draggable="false">';
        html += '<button type="button" class="atlas-search-item' + (i === active ? " is-active" : "") +
          '" id="atlas-search-opt-' + i + '" role="option" aria-selected="' + (i === active ? "true" : "false") +
          '" data-idx="' + i + '">' +
          iconHtml +
          '<span class="atlas-search-text"><span class="atlas-search-name">' + esc(r.name) + '</span>' +
          '<span class="atlas-search-meta">' + esc(meta || "—") + '</span></span>' +
          '<span class="atlas-search-action" aria-hidden="true">定位</span>' +
          '</button>';
      }
    }
    resultsEl.innerHTML = html;
    openResults();
  }

  function showLoading() {
    results = [];
    active = -1;
    resultsEl.innerHTML = '<div class="atlas-search-empty">正在载入项目与传承人数据…</div>';
    openResults();
  }

  function handleInput() {
    var q = norm(input.value);
    if (!q) {
      results = [];
      active = -1;
      closeResults();
      return;
    }
    if (!heritage) { showLoading(); return; }
    if (!index.length) {
      var records = heritage.data && heritage.data.projects && heritage.data.projects.records;
      if (records) buildIndex(records, heritage);
    }
    results = findMatches(q);
    active = -1;
    renderList(q);
  }

  function setActive(next) {
    if (!results.length) {
      active = -1;
      input.removeAttribute("aria-activedescendant");
      return;
    }
    if (next < 0) next = results.length - 1;
    if (next >= results.length) next = 0;
    active = next;
    var items = resultsEl.querySelectorAll(".atlas-search-item");
    for (var i = 0; i < items.length; i++) {
      var on = i === active;
      items[i].classList.toggle("is-active", on);
      items[i].setAttribute("aria-selected", on ? "true" : "false");
    }
    input.setAttribute("aria-activedescendant", "atlas-search-opt-" + active);
    var current = items[active];
    if (current && current.scrollIntoView) current.scrollIntoView({ block: "nearest" });
  }

  function revealRecord(h, rec, rep) {
    var id = String(rec.id);
    var ex = h.explore;
    if (ex && typeof ex.selectRecord === "function") {
      var reset = false;
      var item = ex.byItem && ex.byItem.get ? ex.byItem.get(id) : null;
      /* 如果项目被地图环境筛选或图例筛选隐藏，先重置那层筛选，保证定位后点位可见。 */
      if (item && typeof ex._matchMap === "function" && !ex._matchMap(item)) {
        if (typeof ex.resetFilters === "function") {
          ex.resetFilters();
          reset = true;
        }
        if (typeof ex._matchMap === "function" && !ex._matchMap(item)) {
          if (ex.themeSwitch) {
            if (ex.themeSwitch.activeFilters) ex.themeSwitch.activeFilters.clear();
            if (typeof ex.themeSwitch.renderLegend === "function") {
              ex.themeSwitch.renderLegend(ex.legendCounts || h.counts);
            }
          }
          if (ex.mapState) ex.mapState.legendSet = null;
          if (typeof ex.setLegendMode === "function") {
            ex.setLegendMode(ex.mapState && ex.mapState.legendMode, null);
          }
          reset = true;
        }
      }
      ex.selectRecord(id, true);
      var message = "";
      if (rep) message = "已定位到传承人「" + rep.name + "」的关联项目「" + rec.name + "」";
      else if (reset) message = "已重置地图筛选，定位到「" + rec.name + "」";
      if (message && h.projectDetail && typeof h.projectDetail.toast === "function") {
        h.projectDetail.toast(message);
      }
      return;
    }

    /* Explore 未就绪时的退回路径：滚到舞台、定位底图并打开详情卡。 */
    var stage = document.getElementById("stage");
    if (stage && window.scrollTo) {
      var top = stage.getBoundingClientRect().top + (window.pageYOffset || 0);
      if (Math.abs(top - (window.pageYOffset || 0)) > 4) window.scrollTo(0, top);
    }
    var loc = rec.location || {};
    var lon = Number(loc.lon);
    var lat = Number(loc.lat);
    if (isFinite(lon) && isFinite(lat)) {
      if (h.map && typeof h.map.focusAt === "function") h.map.focusAt(lon, lat, 5.4);
      else if (h.map && typeof h.map.locate === "function") h.map.locate(lon, lat, 5.4);
    }
    if (h.projectDetail && typeof h.projectDetail.open === "function") {
      h.projectDetail.open(rec, [rec], null);
    }
    if (rep && h.projectDetail && typeof h.projectDetail.toast === "function") {
      h.projectDetail.toast("已定位到传承人「" + rep.name + "」的关联项目「" + rec.name + "」");
    }
  }

  window.__heritageReveal = revealRecord;

  function choose(idx) {
    var entry = results[idx];
    if (!entry) return;
    var h = heritage || window.__heritage;
    if (!h) return;
    closeResults();
    if (document.activeElement === input) input.blur();
    if (entry.kind === "rep") revealRecord(h, entry.project, entry.r);
    else revealRecord(h, entry.r);
  }

  input.addEventListener("compositionstart", function () { composing = true; });
  input.addEventListener("compositionend", function () {
    composing = false;
    handleInput();
  });
  input.addEventListener("input", function () {
    if (!composing) handleInput();
  });
  input.addEventListener("focus", function () {
    if (norm(input.value)) handleInput();
  });
  input.addEventListener("keydown", function (e) {
    if (e.isComposing || composing) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!resultsEl.hidden && results.length) setActive(active < 0 ? 0 : active + 1);
      else handleInput();
      if (!resultsEl.hidden && results.length && active < 0) setActive(0);
    } else if (e.key === "ArrowUp") {
      if (!resultsEl.hidden && results.length) {
        e.preventDefault();
        setActive(active <= 0 ? results.length - 1 : active - 1);
      }
    } else if (e.key === "Enter") {
      if (!resultsEl.hidden && results.length) {
        e.preventDefault();
        choose(active < 0 ? 0 : active);
      } else if (norm(input.value)) {
        e.preventDefault();
        handleInput();
        if (results.length) choose(0);
      }
    } else if (e.key === "Escape") {
      if (!resultsEl.hidden) {
        e.preventDefault();
        e.stopPropagation();
        closeResults();
      } else if (input.value) {
        e.preventDefault();
        e.stopPropagation();
        input.value = "";
        handleInput();
      }
    }
  });
  goBtn.addEventListener("click", function () {
    if (!resultsEl.hidden && results.length) {
      choose(active < 0 ? 0 : active);
      return;
    }
    if (norm(input.value)) {
      handleInput();
      if (results.length) choose(0);
    } else {
      input.focus();
    }
  });
  resultsEl.addEventListener("click", function (e) {
    var item = e.target && e.target.closest ? e.target.closest(".atlas-search-item") : null;
    if (item) choose(Number(item.dataset.idx));
  });
  resultsEl.addEventListener("mousemove", function (e) {
    var item = e.target && e.target.closest ? e.target.closest(".atlas-search-item") : null;
    if (!item) return;
    var idx = Number(item.dataset.idx);
    if (idx !== active) setActive(idx);
  });
  /* 详情卡打开时，点页面空白处会关闭卡片；搜索框在筛选面板里，
     不属于它的「地图/卡片/图例」放行区域，所以在这里拦下冒泡。 */
  root.addEventListener("click", function (e) { e.stopPropagation(); });
  document.addEventListener("pointerdown", function (e) {
    if (!root.contains(e.target)) closeResults();
  }, true);
  root.addEventListener("focusout", function () {
    window.setTimeout(function () {
      if (!root.contains(document.activeElement)) closeResults();
    }, 0);
  });

  /* 桌面端把搜索条放到图层切换条与右侧小像之间的空档（右上角），
     不遮住说明文字、图层按钮、小像或筛选面板；窄屏仍贴底部筛选抽屉上方。 */
  var desktopMq = window.matchMedia ? window.matchMedia("(min-width: 901px)") : null;

  function clearPosition() {
    root.style.left = "";
    root.style.top = "";
    root.style.right = "";
    root.style.width = "";
  }

  function positionSearch() {
    if (!desktopMq || !desktopMq.matches) { clearPosition(); return; }
    var filters = root.parentElement;
    var bgswitch = document.getElementById("bgswitch");
    var guide = document.getElementById("map-guide");
    if (!filters || !bgswitch) { clearPosition(); return; }
    var filtersRect = filters.getBoundingClientRect();
    var bgRect = bgswitch.getBoundingClientRect();
    var guideRect = guide ? guide.getBoundingClientRect() : null;
    if (!bgRect.width || !filtersRect.width) { clearPosition(); return; }
    var bandLeft = bgRect.right;
    var bandRight = guideRect && guideRect.width ? guideRect.left : filtersRect.right;
    var w = Math.min(224, Math.max(96, Math.floor(bandRight - bandLeft - 16)));
    var leftAbs = bandRight - 8 - w;
    if (leftAbs < bandLeft + 8) leftAbs = bandLeft + 8;
    var field = root.querySelector(".atlas-search-field");
    var fieldH = field ? field.getBoundingClientRect().height : 38;
    var topAbs = bgRect.top + (bgRect.height - fieldH) / 2;
    if (topAbs + fieldH > filtersRect.top - 6) topAbs = filtersRect.top - 6 - fieldH;
    var fs = window.getComputedStyle(filters);
    var originX = filtersRect.left + (parseFloat(fs.borderLeftWidth) || 0) + (parseFloat(fs.paddingLeft) || 0);
    var originY = filtersRect.top + (parseFloat(fs.borderTopWidth) || 0) + (parseFloat(fs.paddingTop) || 0);
    root.style.left = Math.round(leftAbs - originX) + "px";
    root.style.top = Math.round(topAbs - originY) + "px";
    root.style.right = "auto";
    root.style.width = Math.round(w) + "px";
  }

  function tryInit() {
    var h = window.__heritage;
    if (!h || !h.data || !h.data.projects || !h.data.projects.records) {
      initTimer = window.setTimeout(tryInit, 100);
      return;
    }
    heritage = h;
    buildIndex(h.data.projects.records, h);
    positionSearch();
    if (norm(input.value)) handleInput();
  }

  function start() {
    positionSearch();
    tryInit();
    if (desktopMq) {
      if (desktopMq.addEventListener) desktopMq.addEventListener("change", positionSearch);
      else if (desktopMq.addListener) desktopMq.addListener(positionSearch);
    }
    window.addEventListener("resize", positionSearch, { passive: true });
    window.addEventListener("load", positionSearch);
    if (document.fonts && document.fonts.ready && document.fonts.ready.then) {
      document.fonts.ready.then(positionSearch, function () {});
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
