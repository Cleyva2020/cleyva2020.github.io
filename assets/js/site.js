/* Site behaviour: theme switch, header hairline, and the morph in Fig. 1. */
(function () {
  "use strict";

  var root = document.documentElement;
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* Theme: follows the system until the visitor picks one. */
  var toggle = document.querySelector("[data-theme-toggle]");
  if (toggle) {
    toggle.addEventListener("click", function () {
      var systemDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      var current = root.getAttribute("data-theme") || (systemDark ? "dark" : "light");
      var next = current === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      try {
        localStorage.setItem("theme", next);
      } catch (e) {
        /* private mode: the choice lasts for this page only */
      }
    });
  }

  /* A hairline under the header once the page has scrolled. */
  var header = document.querySelector("[data-header]");
  if (header) {
    var onScroll = function () {
      header.classList.toggle("is-stuck", window.scrollY > 4);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  /* Fig. 1: one sentence, two analyses.
     Each analysis is a binary tree: N(id, left, right) is the set {left, right}.
     The two differ only in where the PP {with, telescope} is merged: with the
     verb phrase in (a), with "man" in (b). M is the node that merge creates. */
  var figure = document.querySelector("[data-ambiguity]");
  if (figure) initAmbiguity(figure);

  function initAmbiguity(fig) {
    var tree = fig.querySelector("[data-tree]");
    var svg = tree && tree.querySelector("svg");
    if (!svg) return;

    // The items stay on one line: the first at FIRST, then one every STEP
    // (percent of the drawing width), all at height BASE.
    var ITEMS = ["C", "INFL", "John", "v", "observe", "man", "with", "telescope"];
    var FIRST = 2.6;
    var STEP = 12.8;
    var BASE = 46.3;

    function N(id, left, right) {
      return { id: id, kids: [left, right] };
    }
    function L(id) {
      return { id: id };
    }

    var READINGS = {
      a: N("R", L("C"), N("A", L("INFL"), N("M", N("J", L("John"), N("V", L("v"), N("O", L("observe"), L("man")))), N("P", L("with"), L("telescope"))))),
      b: N("R", L("C"), N("A", L("INFL"), N("J", L("John"), N("V", L("v"), N("O", L("observe"), N("M", L("man"), N("P", L("with"), L("telescope")))))))),
    };

    // A set is a peak over its items: midway between the first and the last,
    // and as high as half the distance between them. Every branch then runs
    // at 45 degrees, and the sets that close on the same item share a line.
    function layout(node, out) {
      var span;
      if (node.kids) {
        var l = layout(node.kids[0], out);
        var r = layout(node.kids[1], out);
        span = [l[0], r[1]];
      } else {
        var x = FIRST + STEP * ITEMS.indexOf(node.id);
        span = [x, x];
      }
      out[node.id] = [(span[0] + span[1]) / 2, BASE - (span[1] - span[0]) / 2];
      return span;
    }

    var posA = {};
    var posB = {};
    layout(READINGS.a, posA);
    layout(READINGS.b, posB);

    function mix(p, q, t) {
      return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    }
    function num(n) {
      return String(Math.round(n * 100) / 100);
    }

    var edges = {};
    svg.querySelectorAll("[data-e]").forEach(function (el) {
      edges[el.getAttribute("data-e")] = el;
    });
    var dots = {};
    svg.querySelectorAll("[data-d]").forEach(function (el) {
      dots[el.getAttribute("data-d")] = el;
    });

    function edge(key, from, to) {
      if (edges[key]) edges[key].setAttribute("d", "M" + num(from[0]) + " " + num(from[1]) + " L" + num(to[0]) + " " + num(to[1]));
    }
    function dot(key, p) {
      if (!dots[key]) return;
      dots[key].setAttribute("cx", num(p[0]));
      dots[key].setAttribute("cy", num(p[1]));
    }

    // t = 0 is analysis (a), t = 1 is analysis (b). Only the verb phrase
    // moves: its right edge ends on "man" in (a) and lies on the line down to
    // "telescope" in (b). Everything else, the items included, stays put.
    function render(t) {
      var J = mix(posA.J, posB.J, t);
      var V = mix(posA.V, posB.V, t);
      var O = mix(posA.O, posB.O, t);
      var M = mix(posA.M, posB.M, t);
      var end = mix(posA.man, posB.M, t);

      edge("spine", posA.R, M);
      edge("stem", M, posA.telescope);
      edge("roof", J, end);
      edge("v", V, posA.v);
      edge("observe", O, posA.observe);
      edge("man", end, posA.man);

      dot("J", J);
      dot("V", V);
      dot("O", O);
      dot("M", M);
    }

    var tabs = Array.prototype.slice.call(fig.querySelectorAll("[data-reading]"));
    var sets = Array.prototype.slice.call(fig.querySelectorAll("[data-set]"));
    var current = "a";
    var t = 0;
    var frame = null;

    function ease(x) {
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    }

    function show(reading) {
      current = reading;
      tabs.forEach(function (tab) {
        tab.setAttribute("aria-pressed", String(tab.getAttribute("data-reading") === reading));
      });
      sets.forEach(function (set) {
        set.hidden = set.getAttribute("data-set") !== reading;
      });

      var from = t;
      var to = reading === "b" ? 1 : 0;
      if (frame) cancelAnimationFrame(frame);
      if (reduceMotion.matches || from === to) {
        t = to;
        render(t);
        return;
      }
      var duration = 950 * Math.abs(to - from);
      var start = null;
      var step = function (now) {
        if (start === null) start = now;
        var k = Math.min(1, (now - start) / duration);
        t = from + (to - from) * ease(k);
        render(t);
        frame = k < 1 ? requestAnimationFrame(step) : null;
      };
      frame = requestAnimationFrame(step);
    }

    /* The figure alternates on its own a few times, then rests. It stops for
       good as soon as the visitor chooses an analysis. */
    var DWELL = 5200;
    var TURNS = 6;
    var turns = 0;
    var timer = null;
    var chosen = false;
    var inView = false;
    var hovering = false;
    var focused = false;

    function clearTimer() {
      if (timer) clearTimeout(timer);
      timer = null;
      tabs.forEach(function (tab) {
        tab.classList.remove("is-timing");
      });
    }

    function schedule() {
      clearTimer();
      if (chosen || turns >= TURNS || !inView || hovering || focused || document.hidden || reduceMotion.matches) return;
      var active = tabs.filter(function (tab) {
        return tab.getAttribute("data-reading") === current;
      })[0];
      if (active) {
        active.style.setProperty("--dwell", DWELL + "ms");
        // Restart the CSS timer bar.
        void active.offsetWidth;
        active.classList.add("is-timing");
      }
      timer = setTimeout(function () {
        turns += 1;
        show(current === "a" ? "b" : "a");
        schedule();
      }, DWELL);
    }

    tabs.forEach(function (tab) {
      tab.addEventListener("click", function () {
        chosen = true;
        clearTimer();
        show(tab.getAttribute("data-reading"));
      });
    });

    fig.addEventListener("pointerenter", function () {
      hovering = true;
      clearTimer();
    });
    fig.addEventListener("pointerleave", function () {
      hovering = false;
      schedule();
    });
    fig.addEventListener("focusin", function () {
      focused = true;
      clearTimer();
    });
    fig.addEventListener("focusout", function () {
      focused = false;
      schedule();
    });
    document.addEventListener("visibilitychange", schedule);
    if (reduceMotion.addEventListener) reduceMotion.addEventListener("change", schedule);

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(
        function (entries) {
          inView = entries[0].isIntersecting;
          schedule();
        },
        { threshold: 0.35 }
      ).observe(tree);
    } else {
      inView = true;
      schedule();
    }

    render(0);
  }
})();
