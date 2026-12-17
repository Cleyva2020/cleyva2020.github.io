/*
  Carlos A. Leyva-Capote: site script. No libraries.

  1. The figure on the home page: one tree, two attachments.
  2. Rule 30 in the footer.
  3. The talk video, loaded only when it is asked for.
*/
(function () {
  "use strict";

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

  function mix(a, b, t) {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  }

  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  /* ---------- 1. The figure ----------

     "the detective saw the man with binoculars" has two analyses (Fig. 11 of the paper):
       (a) the PP is a daughter of VP, beside V and the object NP;
       (b) the PP and the object NP form an NP of their own, and that NP is the daughter of VP.
     Every node keeps its place in both. The only thing that moves is the joint where the object NP and the PP
     meet: in (a) it lies on VP itself, in (b) it is the extra NP (NPx) one row below. t = 0 is (a), t = 1 is (b).

     Coordinates are in a 100 x 68 box and are repeated, for (a), in _includes/figure-ambiguity.html. */

  var BOX_H = 68;
  var WORD_Y = 62.6;
  var NODES = {
    S: [32.35, 3.5],
    NPs: [12.625, 15.5],
    VP: [52.05, 15.5],
    Det1: [5.2, 27.5],
    N1: [20.05, 27.5],
    V: [35.65, 27.5],
    NPx: [65.7, 27.5],
    NPo: [52.05, 39.5],
    PP: [79.35, 39.5],
    Det2: [46.35, 51.5],
    N2: [57.75, 51.5],
    P: [70.45, 51.5],
    NPb: [88.25, 51.5],
  };
  var BRANCHES = ["S-NPs", "S-VP", "NPs-Det1", "NPs-N1", "VP-V", "NPo-Det2", "NPo-N2", "PP-P", "PP-NPb"];
  var STEMS = { Det1: "the1", N1: "detective", V: "saw", Det2: "the2", N2: "man", P: "with", NPb: "binoculars" };

  function initAmbiguity(fig) {
    var tree = fig.querySelector("[data-tree]");
    var seg = fig.querySelector("[data-seg]");
    if (!tree || !seg) return;

    var lines = {};
    tree.querySelectorAll("line[data-e]").forEach(function (el) {
      lines[el.getAttribute("data-e")] = el;
    });
    var joint = tree.querySelector('[data-n="NPx"]');
    var buttons = Array.prototype.slice.call(seg.querySelectorAll("[data-reading]"));
    var sets = Array.prototype.slice.call(fig.querySelectorAll("[data-set]"));

    // How far an edge stays clear of a label or a word, in box units. Measured, because labels do not
    // shrink as far as the drawing does on a small screen.
    var padNode = 1.85;
    var padWord = 2.45;
    var markY = 65.6;
    var extent = null;

    function measure() {
      var box = tree.getBoundingClientRect();
      if (!box.width || !box.height) return;
      var ux = box.width / 100;
      var uy = box.height / BOX_H;
      // One screen pixel in box units: the stylesheet sets line weights with it.
      tree.style.setProperty("--px", (1 / ux).toFixed(4));
      var label = tree.querySelector(".node").getBoundingClientRect().height / uy;
      var word = tree.querySelector(".leaf").getBoundingClientRect().height / uy;
      padNode = label / 2 + 0.6;
      padWord = word / 2 + 0.3;
      markY = Math.min(BOX_H - 0.6, WORD_Y + word / 2 + 0.85);
      extent = {};
      tree.querySelectorAll("[data-w]").forEach(function (el) {
        var r = el.getBoundingClientRect();
        extent[el.getAttribute("data-w")] = [(r.left - box.left) / ux, (r.right - box.left) / ux];
      });
    }

    function below(p) {
      return [p[0], p[1] + padNode];
    }

    function above(p) {
      return [p[0], p[1] - padNode];
    }

    function setLine(key, a, b) {
      var el = lines[key];
      if (!el) return;
      el.setAttribute("x1", a[0].toFixed(2));
      el.setAttribute("y1", a[1].toFixed(2));
      el.setAttribute("x2", b[0].toFixed(2));
      el.setAttribute("y2", b[1].toFixed(2));
    }

    function draw(t) {
      BRANCHES.forEach(function (key) {
        var ends = key.split("-");
        setLine(key, below(NODES[ends[0]]), above(NODES[ends[1]]));
      });
      Object.keys(STEMS).forEach(function (node) {
        setLine(node + "-" + STEMS[node], below(NODES[node]), [NODES[node][0], WORD_Y - padWord]);
      });

      // The joint: on VP in (a), the extra NP in (b).
      var from = below(NODES.VP);
      var top = mix(from, above(NODES.NPx), t);
      var bottom = mix(from, below(NODES.NPx), t);
      var centre = mix(from, NODES.NPx, t);
      setLine("VP-J", from, top);
      lines["VP-J"].style.visibility = t < 0.02 ? "hidden" : "visible";
      setLine("J-NPo", bottom, above(NODES.NPo));
      setLine("J-PP", bottom, above(NODES.PP));
      joint.style.setProperty("--x", centre[0].toFixed(2));
      joint.style.setProperty("--y", centre[1].toFixed(2));
      joint.style.opacity = clamp01((t - 0.45) / 0.4).toFixed(3);

      // The underlines: "with binoculars" always, and what it goes with ("saw", then "the man").
      if (extent) {
        setLine("mark-pp", [extent["with"][0], markY], [extent.binoculars[1], markY]);
        var a = [extent.saw[0], extent.saw[1]];
        var b = [extent.the2[0], extent.man[1]];
        setLine("mark-host", [a[0] + (b[0] - a[0]) * t, markY], [a[1] + (b[1] - a[1]) * t, markY]);
      }
    }

    // Moving between the two analyses.
    var DURATION = 820;
    var t = 0;
    var target = 0;
    var startT = 0;
    var startTime = 0;
    var frame = 0;

    function ease(k) {
      return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    }

    function step(now) {
      var k = clamp01((now - startTime) / DURATION);
      t = startT + (target - startT) * ease(k);
      draw(t);
      if (k < 1) frame = requestAnimationFrame(step);
    }

    function show(reading) {
      target = reading === "b" ? 1 : 0;
      seg.setAttribute("data-on", reading);
      buttons.forEach(function (b) {
        b.setAttribute("aria-pressed", String(b.getAttribute("data-reading") === reading));
      });
      sets.forEach(function (s) {
        s.hidden = s.getAttribute("data-set") !== reading;
      });
      cancelAnimationFrame(frame);
      if (reduce.matches) {
        t = target;
        draw(t);
        return;
      }
      startT = t;
      startTime = performance.now();
      frame = requestAnimationFrame(step);
    }

    // Until someone chooses, the figure answers its own question a few times, then rests.
    var FIRST_WAIT = 3200;
    var WAIT = 4400;
    var TURNS = 6;
    var turns = 0;
    var timer = 0;
    var chosen = false;
    var inView = false;
    var held = false;

    function plan(wait) {
      clearTimeout(timer);
      if (chosen || held || !inView || document.hidden || reduce.matches || turns >= TURNS) return;
      timer = setTimeout(function () {
        turns += 1;
        show(target === 1 ? "a" : "b");
        plan(WAIT);
      }, wait);
    }

    buttons.forEach(function (b) {
      b.addEventListener("click", function () {
        chosen = true;
        clearTimeout(timer);
        show(b.getAttribute("data-reading"));
      });
    });

    fig.addEventListener("pointerenter", function () {
      held = true;
      clearTimeout(timer);
    });
    fig.addEventListener("pointerleave", function () {
      held = false;
      plan(WAIT);
    });
    fig.addEventListener("focusin", function () {
      held = true;
      clearTimeout(timer);
    });
    fig.addEventListener("focusout", function () {
      held = false;
      plan(WAIT);
    });
    document.addEventListener("visibilitychange", function () {
      plan(WAIT);
    });

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(
        function (entries) {
          inView = entries[0].isIntersecting;
          plan(turns === 0 ? FIRST_WAIT : WAIT);
        },
        { threshold: 0.5 }
      ).observe(tree);
    }

    function refresh() {
      measure();
      draw(t);
    }

    refresh();
    tree.classList.add("is-live");
    if ("ResizeObserver" in window) new ResizeObserver(refresh).observe(tree);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(refresh);
  }

  /* ---------- 2. Rule 30 ----------

     A cell becomes: left XOR (centre OR right). Started from one cell, the rule grows the triangle in the
     footer, one row for each generation. */

  function initAutomaton(holder) {
    var canvas = holder.querySelector("canvas");
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext("2d");
    var ink = getComputedStyle(document.documentElement).getPropertyValue("--ink").trim() || "#0c0c0e";

    var grid = [];
    var cell = 4;
    var rows = 0;
    var shown = 0;
    var started = false;
    var done = false;
    var frame = 0;
    var startTime = 0;
    var GROW = 1900;

    function build() {
      var ratio = Math.min(window.devicePixelRatio || 1, 3);
      var w = holder.clientWidth;
      var h = holder.clientHeight;
      if (!w || !h) return;
      cell = Math.max(1, Math.round((w < 480 ? 2 : 3) * ratio));
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
      rows = Math.ceil(canvas.height / cell);

      var width = 2 * rows + 3;
      var row = new Uint8Array(width);
      row[rows + 1] = 1;
      grid = [row];
      for (var r = 1; r < rows; r += 1) {
        var next = new Uint8Array(width);
        for (var i = 1; i < width - 1; i += 1) next[i] = row[i - 1] ^ (row[i] | row[i + 1]);
        grid.push(next);
        row = next;
      }
    }

    function paint(count) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = ink;
      // The first cell sits on the centre line of the canvas.
      var x0 = Math.round(canvas.width / 2 - cell / 2) - (rows + 1) * cell;
      for (var r = 0; r < count; r += 1) {
        var row = grid[r];
        for (var i = rows + 1 - r; i <= rows + 1 + r; i += 1) {
          if (row[i]) ctx.fillRect(x0 + i * cell, r * cell, cell, cell);
        }
      }
      shown = count;
    }

    function grow(now) {
      var k = clamp01((now - startTime) / GROW);
      // A little faster at first, since the early rows are short.
      var count = Math.max(1, Math.round(rows * (1 - Math.pow(1 - k, 1.6))));
      if (count !== shown) paint(count);
      if (k < 1) frame = requestAnimationFrame(grow);
      else done = true;
    }

    function start() {
      if (started) return;
      started = true;
      if (reduce.matches) {
        paint(rows);
        done = true;
        return;
      }
      startTime = performance.now();
      frame = requestAnimationFrame(grow);
    }

    build();
    if ("IntersectionObserver" in window) {
      var seen = new IntersectionObserver(
        function (entries) {
          if (entries[0].isIntersecting) {
            start();
            seen.disconnect();
          }
        },
        { threshold: 0.25 }
      );
      seen.observe(holder);
    } else {
      start();
    }

    var lastWidth = holder.clientWidth;
    window.addEventListener("resize", function () {
      if (holder.clientWidth === lastWidth) return;
      lastWidth = holder.clientWidth;
      build();
      if (done) paint(rows);
    });
  }

  /* ---------- 3. The talk video ---------- */

  function initVideo(link) {
    link.addEventListener("click", function (event) {
      var src = link.getAttribute("data-video");
      if (!src || event.metaKey || event.ctrlKey || event.shiftKey) return;
      event.preventDefault();
      var player = document.createElement("div");
      player.className = "video is-playing";
      var frame = document.createElement("iframe");
      frame.src = src + (src.indexOf("?") === -1 ? "?" : "&") + "autoplay=1";
      frame.title = link.getAttribute("data-title") || "Video";
      frame.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
      frame.allowFullscreen = true;
      player.appendChild(frame);
      link.parentNode.replaceChild(player, link);
      frame.focus();
    });
  }

  function init() {
    document.querySelectorAll("[data-ambiguity]").forEach(initAmbiguity);
    document.querySelectorAll("[data-automaton]").forEach(initAutomaton);
    document.querySelectorAll("a[data-video]").forEach(initVideo);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
