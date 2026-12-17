/*
  Carlos A. Leyva-Capote: site script. No libraries.

  1. The experiment on the home page: a sentence, two pictures, one tree.
  2. The signature at the foot of every page: the nickname, printed by Rule 30.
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

  function easeInOut(k) {
    return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
  }

  function easeOut(k) {
    return 1 - Math.pow(1 - k, 3);
  }

  /* ---------- 1. The experiment ----------

     "The detective saw the man with binoculars" has two analyses (Fig. 11 of the paper):
       (a) the PP is a daughter of VP, beside V and the object NP;
       (b) the PP and the object NP form an NP of their own, and that NP is the daughter of VP.

     The figure starts as the sentence alone ("ask"). When a picture is chosen the words drop to the foot of the
     tree and the tree grows from them, merge by merge ("tree"). After that the other picture moves one joint:
     the point where the object NP and the PP meet lies on VP in (a) and is the extra NP (NPx) in (b). Every
     other node keeps its place. t = 0 is (a), t = 1 is (b).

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
  // Each word and the label straight above it, in the order of the sentence.
  var STEMS = [
    ["Det1", "the1"],
    ["N1", "detective"],
    ["V", "saw"],
    ["Det2", "the2"],
    ["N2", "man"],
    ["P", "with"],
    ["NPb", "binoculars"],
  ];

  // When each part of the tree is drawn, in milliseconds after a picture is chosen. The sentence comes down a
  // line at a time, the last line first, so that no word has to pass through another (`leave` says when each
  // word sets off). A word's label rises as the word lands, a branch grows from the lower node to the upper
  // one, and a phrase is formed as soon as its last word has arrived.
  var LINE_GAP = 170; // between one line of the sentence setting off and the next
  var WORD_GAP = 60; // between one word and the next on the same line
  var TRAVEL = 720; // how long a word takes to come down; the stylesheet uses the same figure

  function schedule(reading, leave) {
    var plan = { edge: {}, node: {}, end: 0 };
    var up = {};
    var last = 0;

    STEMS.forEach(function (pair) {
      var at = (leave[pair[1]] || 0) + TRAVEL - 140;
      up[pair[1]] = at;
      last = Math.max(last, at);
      plan.edge[pair[0] + "-" + pair[1]] = [at, 280];
      plan.node[pair[0]] = at + 160;
    });

    function merge(parent, edges, when) {
      edges.forEach(function (key) {
        plan.edge[key] = [when, 340];
      });
      plan.node[parent] = when + 240;
    }

    merge("NPs", ["NPs-Det1", "NPs-N1"], Math.max(up.the1, up.detective) + 320);
    merge("NPo", ["NPo-Det2", "NPo-N2"], Math.max(up.the2, up.man) + 320);
    merge("PP", ["PP-P", "PP-NPb"], Math.max(up["with"], up.binoculars) + 320);

    var at = last + 720;
    if (reading === "b") {
      merge("NPx", ["J-NPo", "J-PP"], at);
      at += 420;
      merge("VP", ["VP-V", "VP-J"], at);
    } else {
      merge("VP", ["VP-V", "J-NPo", "J-PP"], at);
    }

    at += 420;
    merge("S", ["S-NPs", "S-VP"], at);

    at += 400;
    plan.edge["mark-pp"] = [at, 420];
    plan.edge["mark-host"] = [at + 120, 420];
    plan.told = at + 100;
    plan.end = at + 600;
    return plan;
  }

  function initAmbiguity(fig) {
    var stage = fig.querySelector("[data-stage]");
    var tree = fig.querySelector("[data-tree]");
    var seg = fig.querySelector("[data-seg]");
    var sentence = fig.querySelector("[data-sentence]");
    if (!stage || !tree || !seg || !sentence) return;

    var lines = {};
    tree.querySelectorAll("line[data-e]").forEach(function (el) {
      lines[el.getAttribute("data-e")] = el;
    });
    var nodes = {};
    tree.querySelectorAll("[data-n]").forEach(function (el) {
      nodes[el.getAttribute("data-n")] = el;
    });
    var words = {};
    tree.querySelectorAll("[data-w]").forEach(function (el) {
      words[el.getAttribute("data-w")] = el;
    });
    var ghosts = {};
    sentence.querySelectorAll("[data-g]").forEach(function (el) {
      ghosts[el.getAttribute("data-g")] = el;
    });
    var buttons = Array.prototype.slice.call(seg.querySelectorAll("[data-reading]"));
    var sets = Array.prototype.slice.call(fig.querySelectorAll("[data-set]"));

    var state = "ask";
    var t = 0;
    var target = 0;

    // How far an edge stays clear of a label or a word, in box units. Measured, because labels do not
    // shrink as far as the drawing does on a small screen.
    var padNode = 1.85;
    var padWord = 2.45;
    var markY = 65.6;
    var extent = null;

    // Sizes come from layout (offset*), not from the painted boxes, because the words are moved and
    // scaled while the figure is still a sentence.
    function measure() {
      var w = tree.clientWidth;
      var h = tree.clientHeight;
      if (!w || !h) return false;
      var ux = w / 100;
      var uy = h / BOX_H;
      // One screen pixel in box units: the stylesheet sets line weights with it.
      tree.style.setProperty("--px", (1 / ux).toFixed(4));
      var label = nodes.S.offsetHeight / uy;
      var word = words.saw.offsetHeight / uy;
      padNode = label / 2 + 0.6;
      padWord = word / 2 + 0.3;
      markY = Math.min(BOX_H - 0.6, WORD_Y + word / 2 + 0.85);
      extent = {};
      Object.keys(words).forEach(function (key) {
        var el = words[key];
        extent[key] = [(el.offsetLeft - el.offsetWidth / 2) / ux, (el.offsetLeft + el.offsetWidth / 2) / ux];
      });
      return true;
    }

    // Where each word sits while the figure is a sentence: on its twin in the hidden paragraph. The lines of
    // that paragraph also give the order of leaving (--d, in milliseconds): the last line first, and along a
    // line from the left. The full stop keeps to the word it follows.
    var leave = {};

    function place() {
      var box = tree.getBoundingClientRect();
      var size = parseFloat(getComputedStyle(sentence).fontSize) / parseFloat(getComputedStyle(words.saw).fontSize);
      var tops = [];
      var rects = {};
      Object.keys(words).forEach(function (key) {
        if (!ghosts[key]) return;
        var r = (rects[key] = ghosts[key].getBoundingClientRect());
        var top = Math.round(r.top);
        if (tops.indexOf(top) === -1) tops.push(top);
      });
      tops.sort(function (a, b) {
        return b - a;
      });
      var inLine = {};
      Object.keys(rects).forEach(function (key) {
        var el = words[key];
        var r = rects[key];
        var line = tops.indexOf(Math.round(r.top));
        var nth = inLine[line] || 0;
        if (key === "stop") nth = Math.max(0, nth - 1);
        else inLine[line] = nth + 1;
        leave[key] = line * LINE_GAP + nth * WORD_GAP;
        el.style.setProperty("--d", String(leave[key]));
        el.style.setProperty("--tx", (r.left + r.width / 2 - box.left - el.offsetLeft).toFixed(2) + "px");
        el.style.setProperty("--ty", (r.top + r.height / 2 - box.top - el.offsetTop).toFixed(2) + "px");
        el.style.setProperty("--s", size.toFixed(4));
      });
    }

    function below(p) {
      return [p[0], p[1] + padNode];
    }

    function above(p) {
      return [p[0], p[1] - padNode];
    }

    // The tree while it grows: `plan` says when each part starts, `grown` is the time since it began.
    var plan = null;
    var grown = 0;

    function part(key) {
      if (!plan) return 1;
      var e = plan.edge[key];
      return e ? easeOut(clamp01((grown - e[0]) / e[1])) : 1;
    }

    // Draws an edge from its lower end `b` towards its upper end `a`, as far as it has grown.
    function setLine(key, a, b) {
      var el = lines[key];
      if (!el) return 0;
      var p = part(key);
      var top = p >= 1 ? a : mix(b, a, p);
      el.setAttribute("x1", top[0].toFixed(2));
      el.setAttribute("y1", top[1].toFixed(2));
      el.setAttribute("x2", b[0].toFixed(2));
      el.setAttribute("y2", b[1].toFixed(2));
      el.style.visibility = p > 0 ? "visible" : "hidden";
      return p;
    }

    function setNode(key, alpha) {
      var a = alpha;
      if (plan) a *= clamp01((grown - (plan.node[key] || 0)) / 260);
      nodes[key].style.opacity = a >= 1 ? "" : a.toFixed(3);
    }

    function draw() {
      BRANCHES.forEach(function (key) {
        var ends = key.split("-");
        setLine(key, below(NODES[ends[0]]), above(NODES[ends[1]]));
      });
      STEMS.forEach(function (pair) {
        var p = NODES[pair[0]];
        setLine(pair[0] + "-" + pair[1], below(p), [p[0], WORD_Y - padWord]);
      });

      // The joint: on VP in (a), the extra NP in (b).
      var from = below(NODES.VP);
      var top = mix(from, above(NODES.NPx), t);
      var bottom = mix(from, below(NODES.NPx), t);
      var centre = mix(from, NODES.NPx, t);
      setLine("VP-J", from, top);
      if (t < 0.02) lines["VP-J"].style.visibility = "hidden";
      setLine("J-NPo", bottom, above(NODES.NPo));
      setLine("J-PP", bottom, above(NODES.PP));
      nodes.NPx.style.setProperty("--x", centre[0].toFixed(2));
      nodes.NPx.style.setProperty("--y", centre[1].toFixed(2));

      Object.keys(nodes).forEach(function (key) {
        setNode(key, key === "NPx" ? clamp01((t - 0.45) / 0.4) : 1);
      });
      if (nodes.NPx.style.opacity === "") nodes.NPx.style.opacity = "1";

      // The underlines: "with binoculars" always, and what it goes with ("saw", then "the man"). They are
      // drawn from the left, so the left end is passed as the lower one.
      if (extent) {
        setLine("mark-pp", [extent.binoculars[1], markY], [extent["with"][0], markY]);
        var a = [extent.saw[0], extent.saw[1]];
        var b = [extent.the2[0], extent.man[1]];
        setLine("mark-host", [a[1] + (b[1] - a[1]) * t, markY], [a[0] + (b[0] - a[0]) * t, markY]);
      }
    }

    function mark(reading) {
      seg.setAttribute("data-on", reading);
      buttons.forEach(function (b) {
        b.setAttribute("aria-pressed", String(b.getAttribute("data-reading") === reading));
      });
      sets.forEach(function (s) {
        s.hidden = s.getAttribute("data-set") !== reading;
      });
    }

    var frame = 0;
    var timer = 0;

    // First choice: the sentence becomes the tree for that reading.
    function reveal(reading) {
      state = "tree";
      t = target = reading === "b" ? 1 : 0;
      mark(reading);
      if (reduce.matches) {
        stage.setAttribute("data-state", "tree");
        stage.classList.add("is-told");
        draw();
        return;
      }
      plan = schedule(reading, leave);
      grown = 0;
      var began = performance.now();
      stage.classList.add("is-moving");
      stage.setAttribute("data-state", "tree");
      draw();
      timer = setTimeout(function () {
        stage.classList.add("is-told");
      }, plan.told);
      frame = requestAnimationFrame(function grow(now) {
        grown = now - began;
        if (grown >= plan.end) {
          settle();
          return;
        }
        draw();
        frame = requestAnimationFrame(grow);
      });
    }

    function settle() {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      plan = null;
      stage.classList.remove("is-moving");
      stage.classList.add("is-told");
      draw();
    }

    // Later choices: one joint moves.
    var DURATION = 820;

    function show(reading) {
      if (plan) settle();
      target = reading === "b" ? 1 : 0;
      mark(reading);
      cancelAnimationFrame(frame);
      if (reduce.matches) {
        t = target;
        draw();
        return;
      }
      var startT = t;
      var began = performance.now();
      frame = requestAnimationFrame(function step(now) {
        var k = clamp01((now - began) / DURATION);
        t = startT + (target - startT) * easeInOut(k);
        draw();
        if (k < 1) frame = requestAnimationFrame(step);
      });
    }

    buttons.forEach(function (b) {
      b.addEventListener("click", function () {
        var reading = b.getAttribute("data-reading");
        if (state === "ask") reveal(reading);
        else show(reading);
      });
    });

    function refresh() {
      if (!measure()) return;
      if (state === "ask") place();
      draw();
    }

    stage.setAttribute("data-state", "ask");
    // Nothing has been chosen yet, so neither caption is there to be read out.
    sets.forEach(function (s) {
      s.hidden = true;
    });
    refresh();
    tree.classList.add("is-live");
    if ("ResizeObserver" in window) new ResizeObserver(refresh).observe(stage);

    // The words are placed by their measured size, so they wait for the typefaces (but not for long).
    var ready = false;
    function begin() {
      if (ready) return;
      ready = true;
      refresh();
      stage.classList.add("is-ready");
    }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(begin);
    setTimeout(begin, 1400);
  }

  /* ---------- 2. The signature ----------

     Rule 30: a cell becomes left XOR (centre OR right). Started from one cell it grows a triangle whose left
     side is regular and whose right side never repeats. The foot of each page shows a band of that triangle,
     far enough down to be wider than the page, seen through the letters of the nickname and printed one row
     at a time. */

  function initSignature(holder) {
    var canvas = holder.querySelector("canvas");
    var word = holder.getAttribute("data-signature");
    if (!canvas || !canvas.getContext || !word) return;
    var ctx = canvas.getContext("2d");
    var root = getComputedStyle(document.documentElement);
    var ink = root.getPropertyValue("--ink").trim() || "#0c0c0e";
    var pale = root.getPropertyValue("--line").trim() || "#e3e4e8";
    var family = '"Schibsted Grotesk", ui-sans-serif, system-ui, sans-serif';

    var plate = document.createElement("canvas"); // the letters, pale
    var print = document.createElement("canvas"); // the automaton, seen through the letters
    var rows = 0;
    var cell = 3;
    var shown = -1;
    var started = false;
    var done = false;
    var frame = 0;
    var PRINT = 2600;

    function build() {
      var ratio = Math.min(window.devicePixelRatio || 1, 2);
      var w = holder.clientWidth;
      if (!w) return false;
      var W = Math.round(w * ratio);

      // Size the word so that its ink runs from one edge of the page to the other.
      ctx.font = "800 200px " + family;
      var m = ctx.measureText(word);
      var inkWidth = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
      var size = (200 * W) / inkWidth;
      var k = size / 200;
      var capTop = m.actualBoundingBoxAscent * k;
      // The page ends before the letters do: the foot of the word is cut off.
      var H = Math.round(capTop * 0.84);

      [canvas, plate, print].forEach(function (c) {
        c.width = W;
        c.height = H;
      });
      holder.style.height = H / ratio + "px";

      var font = "800 " + size + "px " + family;
      var x = m.actualBoundingBoxLeft * k;
      var y = capTop;

      var p = plate.getContext("2d");
      p.font = font;
      p.fillStyle = pale;
      p.fillText(word, x, y);

      // The band of Rule 30 that starts where the triangle is as wide as the page.
      cell = Math.max(1, Math.round(2 * ratio));
      var cols = Math.ceil(W / cell);
      rows = Math.ceil(H / cell);
      var skip = Math.ceil(cols / 2);
      var total = skip + rows;
      var width = cols + 2 * total + 2;
      var row = new Uint8Array(width);
      row[width >> 1] = 1;
      var q = print.getContext("2d");
      q.clearRect(0, 0, W, H);
      q.fillStyle = ink;
      var left = (width - cols) >> 1;
      for (var r = 0; r < total; r += 1) {
        if (r >= skip) {
          var yy = (r - skip) * cell;
          for (var i = 0; i < cols; i += 1) {
            if (row[left + i]) q.fillRect(i * cell, yy, cell, cell);
          }
        }
        var next = new Uint8Array(width);
        for (var j = 1; j < width - 1; j += 1) next[j] = row[j - 1] ^ (row[j] | row[j + 1]);
        row = next;
      }
      // Keep the cells only where the letters are.
      q.globalCompositeOperation = "destination-in";
      q.font = font;
      q.fillText(word, x, y);
      q.globalCompositeOperation = "source-over";
      shown = -1;
      return true;
    }

    function paint(count) {
      if (count === shown) return;
      shown = count;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(plate, 0, 0);
      var h = Math.min(canvas.height, count * cell);
      if (h > 0) ctx.drawImage(print, 0, 0, canvas.width, h, 0, 0, canvas.width, h);
    }

    function start() {
      if (started) return;
      started = true;
      if (reduce.matches) {
        done = true;
        paint(rows);
        return;
      }
      var began = performance.now();
      frame = requestAnimationFrame(function step(now) {
        var k = clamp01((now - began) / PRINT);
        paint(Math.round(rows * easeOut(k)));
        if (k < 1) frame = requestAnimationFrame(step);
        else done = true;
      });
    }

    function setup() {
      if (!build()) return;
      paint(done ? rows : 0);
    }

    setup();
    if (document.fonts && document.fonts.load) {
      document.fonts.load("800 100px " + family, word).then(setup, function () {});
    }

    if ("IntersectionObserver" in window) {
      var seen = new IntersectionObserver(
        function (entries) {
          if (entries[0].isIntersecting) {
            start();
            seen.disconnect();
          }
        },
        { threshold: 0.3 }
      );
      seen.observe(holder);
    } else {
      start();
    }

    var lastWidth = holder.clientWidth;
    window.addEventListener("resize", function () {
      if (holder.clientWidth === lastWidth) return;
      lastWidth = holder.clientWidth;
      if (!build()) return;
      paint(done ? rows : started ? shown : 0);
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
    document.querySelectorAll("[data-signature]").forEach(initSignature);
    document.querySelectorAll("a[data-video]").forEach(initVideo);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
