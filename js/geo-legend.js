(function () {
  "use strict";

  /* 与 scripts/build_earth.py 的栅格调色板保持一致，避免图例与地图颜色脱节。 */
  var LAYERS = {
    terrain: {
      title: "地形 · 海拔 m",
      type: "ramp",
      domain: [0, 7000],
      ticks: [0, 1000, 2000, 3000, 4000, 5000, 6000],
      labels: ["0", "1000", "2000", "3000", "4000", "5000", "6000+"],
      stops: [[0, "#3f7a5e"], [200, "#4f8a5b"], [500, "#6b9b54"], [1000, "#8fa04e"], [1600, "#b57e44"], [2400, "#a96643"], [3200, "#8f5744"], [4000, "#a97b5e"], [4800, "#c09a76"], [5400, "#d4b795"], [6000, "#e7d6bf"], [6800, "#f7f3ea"]]
    },
    vegetation: {
      title: "植被 · 类型",
      type: "categories",
      note: "其他含湿地、水体、冰雪等"
    },
    temp: {
      title: "气温 · 年均 ℃",
      type: "ramp",
      domain: [-20, 30],
      ticks: [-20, -10, 0, 10, 20, 30],
      stops: [[-18, "#4f6e8c"], [-10, "#6d8fa8"], [-2, "#90b5b6"], [5, "#b7cba4"], [10, "#d6d18c"], [15, "#e8c87c"], [20, "#dd9c67"], [25, "#c46a51"], [30, "#9f4740"]]
    },
    precip: {
      title: "降水 · 年量 mm",
      type: "ramp",
      domain: [0, 3000],
      ticks: [0, 500, 1000, 1500, 2000, 2500, 3000],
      stops: [[0, "#ddd6b6"], [100, "#cbd0a0"], [250, "#a8c398"], [500, "#7fb1a0"], [800, "#6196a4"], [1200, "#4f7d9d"], [1800, "#42628b"], [2600, "#364b73"]]
    }
  };

  /* 自下而上：其他、农田、草地、灌丛、森林 */
  var CATEGORIES = [
    { name: "其他", color: "#9d9784" },
    { name: "农田", color: "#c7ad6d" },
    { name: "草地", color: "#bab473" },
    { name: "灌丛", color: "#939e61" },
    { name: "森林", color: "#45785a" }
  ];
  var CAT_GRADIENT = "linear-gradient(to top," + CATEGORIES.map(function (c, i) {
    return c.color + " " + (i * 20) + "% " + ((i + 1) * 20) + "%";
  }).join(",") + ")";
  var CAT_TICKS = CATEGORIES.map(function (c, i) {
    var p = (i * 0.2 + 0.1).toFixed(2);
    return "<span class=\"geo-tick\" style=\"--p:" + p + "\">" + c.name + "</span>";
  }).join("");

  function clamp01(v) { return Math.max(0, Math.min(1, v)); }

  function rampBackground(layer) {
    var d0 = layer.domain[0], d1 = layer.domain[1];
    var parts = layer.stops.map(function (s) {
      var p = clamp01((s[0] - d0) / (d1 - d0)) * 100;
      return s[1] + " " + p.toFixed(2) + "%";
    });
    return "linear-gradient(to top," + parts.join(",") + ")";
  }

  function tickMarkup(layer) {
    var d0 = layer.domain[0], d1 = layer.domain[1];
    return layer.ticks.map(function (t, i) {
      var p = clamp01((t - d0) / (d1 - d0));
      var label = layer.labels ? layer.labels[i] : String(t);
      return "<span class=\"geo-tick\" style=\"--p:" + p.toFixed(4) + "\">" + label + "</span>";
    }).join("");
  }

  function currentBg() {
    var h = window.__heritage;
    if (h && h.explore && h.explore.state && h.explore.state.bg) return h.explore.state.bg;
    var on = document.querySelector(".bgswitch-btn.is-on");
    return on && on.dataset ? on.dataset.bg : "admin";
  }

  var root = null, titleEl = null, bodyEl = null, noteEl = null, lastBg = null;

  function sync(bg) {
    if (!root) return;
    bg = bg || currentBg();
    if (bg === lastBg) return;
    lastBg = bg;
    var layer = LAYERS[bg];
    if (!layer) {
      root.hidden = true;
      return;
    }
    titleEl.textContent = layer.title;
    if (layer.type === "categories") {
      bodyEl.innerHTML = "<div class=\"geo-scale\"><i class=\"geo-bar\" style=\"background:" + CAT_GRADIENT + "\"></i>" + CAT_TICKS + "</div>";
    } else {
      bodyEl.innerHTML = "<div class=\"geo-scale\"><i class=\"geo-bar\" style=\"background:" + rampBackground(layer) + "\"></i>" + tickMarkup(layer) + "</div>";
    }
    if (layer.note) {
      noteEl.textContent = layer.note;
      noteEl.hidden = false;
    } else {
      noteEl.textContent = "";
      noteEl.hidden = true;
    }
    root.setAttribute("aria-label", "地理图层图例：" + layer.title + (layer.note ? "。" + layer.note : ""));
    root.hidden = false;
  }

  function init() {
    root = document.getElementById("geo-legend");
    titleEl = document.getElementById("geo-legend-title");
    bodyEl = document.getElementById("geo-legend-body");
    noteEl = document.getElementById("geo-legend-note");
    if (!root || !titleEl || !bodyEl || !noteEl) return;
    sync();
    var legend = document.getElementById("legend");
    if (legend) {
      var syncLegend = function () {
        root.classList.toggle("is-suppressed", legend.classList.contains("is-open"));
      };
      syncLegend();
      new MutationObserver(syncLegend).observe(legend, { attributes: true, attributeFilter: ["class"] });
    }
    setTimeout(function () { sync(); }, 400);
    setTimeout(function () { sync(); }, 1500);
  }

  document.addEventListener("atlas:backgroundchange", function (ev) {
    sync(ev && ev.detail ? ev.detail.bg : null);
  });
  window.addEventListener("load", function () { sync(); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
