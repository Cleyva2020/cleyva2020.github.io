/*
  Carlos A. Leyva-Capote: site script. No libraries.

  1. The experiment on the home page: a sentence, two pictures, two derivations.
  2. The signature at the foot of every page: the nickname, printed by Rule 30.
  3. The talk video, loaded only when it is asked for.
*/
(function () {
  "use strict";

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  function easeOut(k) {
    return 1 - Math.pow(1 - k, 3);
  }

  /* ---------- 1. The experiment ----------

     "The detective saw the man with binoculars" has two derivations in the SMT parser, one for each reading.
     _data/derivation.json holds them as the parser reported them: the heads it starts from, and the set that
     Merge forms at each step. The page hands them over in a JSON block inside the figure.

     The figure starts as the sentence alone ("ask"). When a picture is chosen the words come down as heads
     into a row, the workspace, and the object is built from them one Merge at a time ("tree"). Choosing the
     other picture folds the object back into the workspace, changes the one head that differs, and builds the
     other object.

     The drawing follows the figures of the paper: binary, no labels on the sets, and the two members of a set
     one level below it. A head keeps its column, so the object reads from left to right; what changes from
     step to step is the level a head stands on. Every item of the workspace rests on the floor: a head that
     has not been merged is on the bottom row, and a set stands as tall as its deepest member.

     Everything drawn is a function of one clock, in milliseconds: 0 is the sentence, `rowAt` is the workspace,
     and the steps of a reading follow. Folding is the same drawing with the clock running down, so a choice
     can be changed at any moment. */

  var GAP = 0.62; // between two heads in the workspace, in em
  var LINE_GAP = 170; // between one line of the sentence setting off and the next
  var TRAVEL = 720; // how long a word takes to come down
  var BEAT = 240; // between the last head landing and the first Merge
  var LEG = 260; // how long the two branches of a new set take to meet
  var REST = 60; // between one Merge and the next
  var FOLD = 520; // how long a finished object takes to fold back into the workspace
  var SWAP = 380; // how long the workspace takes to change from one reading's heads to the other's

  // A cubic Bézier easing, as in CSS.
  function bezier(x1, y1, x2, y2) {
    return function (x) {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      var lo = 0;
      var hi = 1;
      var u = x;
      for (var i = 0; i < 20; i++) {
        u = (lo + hi) / 2;
        if (3 * (1 - u) * (1 - u) * u * x1 + 3 * (1 - u) * u * u * x2 + u * u * u < x) lo = u;
        else hi = u;
      }
      return 3 * (1 - u) * (1 - u) * u * y1 + 3 * (1 - u) * u * u * y2 + u * u * u;
    };
  }

  var travel = bezier(0.6, 0.02, 0.2, 1);
  var soft = bezier(0.3, 0, 0.15, 1);

  // "{a, {b, c}}" as a tree. A set has two members (`kids`), a head has none; `key` is the item as written.
  function readSet(text) {
    var i = 0;
    function item(parent) {
      var node = { key: "", parent: parent, kids: null, step: 0 };
      var from = i;
      if (text.charAt(i) === "{") {
        i += 1;
        var left = item(node);
        i += 2;
        var right = item(node);
        i += 1;
        node.kids = [left, right];
      } else {
        while (i < text.length && text.charAt(i) !== "," && text.charAt(i) !== "}") i += 1;
      }
      node.key = text.slice(from, i);
      return node;
    }
    var root = item(null);
    if (i !== text.length || !root.kids) throw new Error("not a set: " + text);
    return root;
  }

  function height(item) {
    return item.kids ? 1 + Math.max(height(item.kids[0]), height(item.kids[1])) : 0;
  }

  // One derivation, ready to be drawn: its items, the level of each after every step, and when each step
  // happens. A step first lifts the shorter of the two items it merges until they stand level, then the two
  // branches of the new set grow up from them and meet.
  function makeReading(def) {
    var steps = def.steps;
    var count = steps.length;
    var root = readSet(steps[count - 1].merge);
    var items = [];
    var leaves = [];
    var byKey = {};
    (function walk(item) {
      if (byKey[item.key]) throw new Error("twice in the object: " + item.key);
      byKey[item.key] = item;
      items.push(item);
      if (item.kids) item.kids.forEach(walk);
      else leaves.push(item);
    })(root);

    // The set each step makes: all of them, each once, and never before its members.
    var made = steps.map(function (step, i) {
      var set = byKey[step.merge];
      if (!set || !set.kids || set.step) throw new Error("not a new set of the object: " + step.merge);
      set.kids.forEach(function (kid) {
        if (kid.kids && !kid.step) throw new Error("made before its member: " + step.merge);
      });
      set.step = i + 1;
      return set;
    });
    if (made.length !== items.length - leaves.length) throw new Error("a set of the object is never made");

    var there = {};
    def.initial.forEach(function (key) {
      there[key] = true;
    });
    leaves.forEach(function (leaf) {
      var cut = leaf.key.indexOf("_");
      leaf.base = cut === -1 ? leaf.key : leaf.key.slice(0, cut);
      leaf.feature = cut === -1 ? "" : leaf.key.slice(cut + 1);
      // A head that is not in the starting workspace (C) comes in with the step that merges it.
      leaf.enters = there[leaf.key] ? 0 : leaf.parent.step;
    });

    // lv[s]: the level of an item once s steps are done. Before an item exists it waits where it will appear.
    items.forEach(function (item) {
      item.lv = [];
    });
    function settle(s) {
      (function rest(item) {
        if (item.kids && item.step > s) {
          item.kids.forEach(rest);
          return;
        }
        var top = height(item);
        (function down(member, depth) {
          member.lv[s] = top - depth;
          if (!member.kids) return;
          down(member.kids[0], depth + 1);
          down(member.kids[1], depth + 1);
        })(item, 0);
      })(root);
    }
    for (var s = 0; s <= count; s++) settle(s);
    items.forEach(function (item) {
      var first = item.kids ? item.step : item.enters;
      for (var k = first - 1; k >= 0; k--) item.lv[k] = item.lv[first];
    });

    var plan = [null];
    var at = 0;
    for (s = 1; s <= count; s++) {
      var rise = 0;
      for (var n = 0; n < items.length; n++) rise = Math.max(rise, Math.abs(items[n].lv[s] - items[n].lv[s - 1]));
      var comes = made[s - 1].kids.some(function (kid) {
        return !kid.kids && kid.enters === s;
      });
      var lift = rise ? 220 + 30 * rise : 0;
      var legAt = at + (rise ? lift * 0.6 : comes ? 140 : 0);
      plan.push({ at: at, lift: lift, legAt: legAt });
      at = legAt + LEG + REST;
    }

    return {
      root: root,
      items: items,
      leaves: leaves,
      leaf: {},
      made: made,
      plan: plan,
      length: at - REST,
      names: steps.map(function (step) {
        return step.ws;
      }),
      row: 0,
      dy: 0,
    };
  }

  function initAmbiguity(fig) {
    var stage = fig.querySelector("[data-stage]");
    var tree = fig.querySelector("[data-tree]");
    var seg = fig.querySelector("[data-seg]");
    var sentence = fig.querySelector("[data-sentence]");
    var source = fig.querySelector("[data-derivation]");
    if (!stage || !tree || !seg || !sentence) return;
    var svg = tree.querySelector("svg");
    var readout = tree.querySelector("[data-ws]");

    var heads = {};
    tree.querySelectorAll("[data-h]").forEach(function (el) {
      var name = el.getAttribute("data-h");
      heads[name] = {
        el: el,
        base: el.querySelector(".hb"),
        subs: Array.prototype.slice.call(el.querySelectorAll("sub")),
        // The word of the sentence it comes from, and whether it is that word itself.
        from: el.getAttribute("data-from") || name,
        own: !el.hasAttribute("data-from"),
        hot: el.classList.contains("is-pp"),
        worn: undefined,
        ghost: null,
        leave: 0,
        cx: 0,
        cy: 0,
        sc: 1,
      };
    });
    var words = [];
    tree.querySelectorAll("[data-w]").forEach(function (el) {
      words.push({
        el: el,
        key: el.getAttribute("data-w"),
        // A word either rides beside a head and fades as it sets off, or lands on a head and turns into it.
        rides: el.getAttribute("data-rides"),
        to: el.getAttribute("data-to"),
        ghost: null,
        leave: 0,
        w: 0,
        h: 0,
      });
    });
    var ghosts = {};
    sentence.querySelectorAll("[data-g]").forEach(function (el) {
      ghosts[el.getAttribute("data-g")] = el;
    });
    var buttons = Array.prototype.slice.call(seg.querySelectorAll("[data-reading]"));
    var sets = Array.prototype.slice.call(fig.querySelectorAll("[data-set]"));
    var lines = Array.prototype.slice.call(svg.querySelectorAll("line"));

    // Without the derivations there is nothing to play: the finished object in the markup stays as it is.
    var readings = {};
    var ids = [];
    try {
      var defs = JSON.parse(source.textContent);
      ids = Object.keys(defs);
      ids.forEach(function (id) {
        var R = (readings[id] = makeReading(defs[id]));
        R.leaves.forEach(function (leaf) {
          var head = heads[leaf.base];
          if (!head || !head.base) throw new Error("no element for " + leaf.key);
          leaf.head = head;
          leaf.sub = head.el.querySelector('sub[data-r="' + id + '"]') || head.el.querySelector("sub:not([data-r])");
          if (leaf.feature && !leaf.sub) throw new Error("no subscript for " + leaf.key);
          if (!leaf.feature) leaf.sub = null;
          else if (leaf.sub.textContent !== leaf.feature) leaf.sub.textContent = leaf.feature;
          R.leaf[leaf.base] = leaf;
        });
        // What the accent colour points at: a set whose heads all carry it.
        (function tint(item) {
          if (!item.kids) return (item.hot = item.head.hot);
          var a = tint(item.kids[0]);
          var b = tint(item.kids[1]);
          return (item.hot = a && b);
        })(R.root);
      });
      if (!ids.length) throw new Error("no derivation");
    } catch (error) {
      stage.setAttribute("data-state", "tree");
      stage.classList.add("is-still", "is-ready", "is-told");
      return;
    }

    var state = "ask";
    var cur = ids[0]; // the reading being drawn
    var goal = null; // the reading that was asked for
    var next = null; // the reading the workspace is changing into, while it changes
    var turn = 0; // how far that change has gone, 0 to 1
    var again = false; // the same picture was chosen once more: fold, then build again
    var clock = 0;
    var rowAt = TRAVEL + BEAT;
    var told = false;
    var said = null;
    var captioned = null; // the reading whose caption is on show

    var em = 16;
    var scale = 1; // the size of the sentence over the size of a head
    var y0 = 0; // the middle of the bottom row
    var pad = 0; // how far above the middle of a head its branch stops

    // A head shows one subscript at a time.
    function wear(head, sub) {
      if (head.worn === sub) return;
      head.subs.forEach(function (el) {
        el.hidden = el !== sub;
      });
      head.worn = sub;
    }

    // Sizes come from layout (offset*), not from the painted boxes, because the words are moved and scaled
    // while the figure is still a sentence. In each reading the heads are set in a row, centred, in the order
    // they have in the finished object; a set is drawn midway between its two members.
    function measure() {
      var w = tree.clientWidth;
      var h = tree.clientHeight;
      if (!w || !h) return false;
      svg.setAttribute("viewBox", "0 0 " + w + " " + h);
      tree.style.removeProperty("--fit");
      for (var pass = 0; pass < 2; pass++) {
        em = parseFloat(getComputedStyle(heads[readings[cur].leaves[0].base].el).fontSize);
        var widest = 0;
        ids.forEach(function (id) {
          var R = readings[id];
          var total = 0;
          var n = 0;
          R.leaves.forEach(function (leaf) {
            wear(leaf.head, leaf.sub);
            leaf.bw = leaf.head.base.offsetWidth;
            leaf.w = leaf.head.el.offsetWidth;
            leaf.h = leaf.head.el.offsetHeight;
            if (leaf.enters) return;
            total += leaf.w;
            n += 1;
          });
          R.row = total + GAP * em * (n - 1);
          widest = Math.max(widest, R.row);
        });
        // The stylesheet sizes the type so that the wider workspace fits; with another typeface it may not.
        var room = w - 0.5 * em;
        if (pass || widest <= room) break;
        tree.style.setProperty("--fit", (room / widest).toFixed(4));
      }

      y0 = h - 0.95 * em;
      pad = 0.56 * em;
      ids.forEach(function (id) {
        var R = readings[id];
        var x = (w - R.row) / 2;
        R.leaves.forEach(function (leaf) {
          if (leaf.enters) return;
          leaf.left = x;
          leaf.x = x + leaf.bw / 2;
          x += leaf.w + GAP * em;
        });
        // A head that comes in later stands above the left edge of what it merges with.
        R.leaves.forEach(function (leaf) {
          if (!leaf.enters) return;
          var beside = leaf.parent.kids[leaf.parent.kids[0] === leaf ? 1 : 0];
          while (beside.kids) beside = beside.kids[0];
          leaf.left = beside.left;
          leaf.x = leaf.left + leaf.bw / 2;
        });
        (function centre(item) {
          if (!item.kids) return;
          item.kids.forEach(centre);
          item.x = (item.kids[0].x + item.kids[1].x) / 2;
        })(R.root);
        R.dy = (y0 - 0.25 * em) / height(R.root);
      });
      words.forEach(function (word) {
        word.w = word.el.offsetWidth;
        word.h = word.el.offsetHeight;
      });
      return true;
    }

    // Where each word is while the figure is a sentence: on its twin in the hidden paragraph. The lines of
    // that paragraph also give the order of leaving: the last line first, and a line all at once, so that no
    // word has to pass through another.
    function place() {
      var box = tree.getBoundingClientRect();
      scale = parseFloat(getComputedStyle(sentence).fontSize) / em;
      var spots = {};
      var tops = [];
      Object.keys(ghosts).forEach(function (key) {
        var r = ghosts[key].getBoundingClientRect();
        var top = Math.round(r.top);
        spots[key] = { x: r.left + r.width / 2 - box.left, y: r.top + r.height / 2 - box.top, top: top };
        if (tops.indexOf(top) === -1) tops.push(top);
      });
      tops.sort(function (a, b) {
        return b - a;
      });
      function leave(spot) {
        return spot ? tops.indexOf(spot.top) * LINE_GAP : 0;
      }
      Object.keys(heads).forEach(function (name) {
        var head = heads[name];
        head.ghost = spots[head.from] || null;
        head.leave = leave(head.ghost);
      });
      words.forEach(function (word) {
        word.ghost = spots[word.key] || null;
        word.leave = leave(word.ghost);
      });
      rowAt = (tops.length - 1) * LINE_GAP + TRAVEL + BEAT;
    }

    function lineAt(i) {
      while (lines.length <= i) {
        var el = document.createElementNS("http://www.w3.org/2000/svg", "line");
        svg.appendChild(el);
        lines.push(el);
      }
      return lines[i];
    }

    var lifted = [];
    var grown = [];

    // Draws the figure as it is at `clock`.
    function render() {
      var R = readings[cur];
      var T = next ? readings[next] : null;
      var slide = T ? soft(turn) : 0;
      var since = clock - rowAt;
      var steps = R.made.length;
      var done = 0;
      var s;
      for (s = 1; s <= steps; s++) {
        var step = R.plan[s];
        lifted[s] = step.lift ? soft(clamp01((since - step.at) / step.lift)) : since >= step.at ? 1 : 0;
        var leg = clamp01((since - step.legAt) / LEG);
        grown[s] = easeOut(leg);
        if (leg > 0.6) done = s;
      }

      R.items.forEach(function (item) {
        var level = item.lv[0];
        for (var i = 1; i <= steps; i++) {
          var d = item.lv[i] - item.lv[i - 1];
          if (d) level += d * lifted[i];
        }
        item.y = y0 - level * R.dy;
      });

      R.leaves.forEach(function (leaf) {
        var head = leaf.head;
        var twin = T ? T.leaf[leaf.base] : null;
        // Its column at this moment: its own, or on the way to the one it has in the other reading.
        var x = (leaf.at = twin ? leaf.x + (twin.x - leaf.x) * slide : leaf.x);
        var p = clamp01((clock - head.leave) / TRAVEL);
        var e = head.ghost ? travel(p) : 1;
        head.cx = head.ghost ? head.ghost.x + (x - head.ghost.x) * e : x;
        head.cy = head.ghost ? head.ghost.y + (leaf.y - head.ghost.y) * e : leaf.y;
        head.sc = 1 + (scale - 1) * (1 - e);
        var style = head.el.style;
        style.transformOrigin = (leaf.bw / 2).toFixed(2) + "px 50%";
        style.transform =
          "translate(" +
          (head.cx - leaf.bw / 2).toFixed(2) +
          "px," +
          (head.cy - leaf.h / 2).toFixed(2) +
          "px) scale(" +
          head.sc.toFixed(4) +
          ")";
        // C comes in with its step; the three heads of "saw" appear as that word arrives.
        var alpha = 1;
        if (leaf.enters) alpha = clamp01((since - R.plan[leaf.enters].at) / 240);
        else if (!head.own) alpha = clamp01((p - 0.45) / 0.4);
        style.opacity = alpha >= 1 ? "" : alpha.toFixed(3);

        // The subscript comes up as the head lands. While the workspace changes, one gives way to the other.
        var sub = leaf.sub;
        var shade = head.ghost ? clamp01((clock - head.leave - TRAVEL + 160) / 260) : 1;
        if (twin && twin.sub !== sub) {
          if (turn < 0.5) shade *= 1 - clamp01(turn / 0.4);
          else {
            sub = twin.sub;
            shade *= clamp01((turn - 0.6) / 0.4);
          }
        }
        wear(head, sub);
        if (sub) sub.style.opacity = shade >= 1 ? "" : shade.toFixed(3);
      });

      words.forEach(function (word) {
        var x = 0;
        var y = 0;
        var sc = 1;
        var alpha = 0;
        var head = word.rides ? heads[word.rides] : null;
        if (word.ghost && head && head.ghost) {
          // Beside its head, as far from it as in the sentence, and gone soon after setting off.
          sc = head.sc;
          x = head.cx + ((word.ghost.x - head.ghost.x) * sc) / scale;
          y = head.cy + ((word.ghost.y - head.ghost.y) * sc) / scale;
          alpha = 1 - clamp01((clock - head.leave) / TRAVEL / 0.3);
        } else if (word.ghost && R.leaf[word.to]) {
          // Onto the head it turns into, giving way to it as it arrives.
          var p = clamp01((clock - word.leave) / TRAVEL);
          var e = travel(p);
          var to = R.leaf[word.to].at;
          sc = 1 + (scale - 1) * (1 - e);
          x = word.ghost.x + (to - word.ghost.x) * e;
          y = word.ghost.y + (y0 - word.ghost.y) * e;
          alpha = 1 - clamp01((p - 0.3) / 0.4);
        }
        var style = word.el.style;
        style.visibility = alpha > 0 ? "visible" : "hidden";
        if (alpha <= 0) return;
        style.transform =
          "translate(" + (x - word.w / 2).toFixed(2) + "px," + (y - word.h / 2).toFixed(2) + "px) scale(" + sc.toFixed(4) + ")";
        style.opacity = alpha >= 1 ? "" : alpha.toFixed(3);
      });

      // The two branches of each set, drawn from its members up to where they meet.
      var used = 0;
      R.made.forEach(function (set, i) {
        var g = grown[i + 1];
        set.kids.forEach(function (kid, j) {
          var el = lineAt(2 * i + j);
          used = 2 * i + j + 1;
          if (g <= 0) {
            el.style.visibility = "hidden";
            return;
          }
          var foot = kid.y - (kid.kids ? 0 : pad);
          el.setAttribute("x1", (kid.x + (set.x - kid.x) * g).toFixed(2));
          el.setAttribute("y1", (foot + (set.y - foot) * g).toFixed(2));
          el.setAttribute("x2", kid.x.toFixed(2));
          el.setAttribute("y2", foot.toFixed(2));
          el.classList.toggle("is-pp", !!kid.hot);
          el.style.visibility = "visible";
        });
      });
      for (var i = used; i < lines.length; i++) lines[i].style.visibility = "hidden";

      if (readout) {
        var name = done ? R.names[done - 1] : readout.getAttribute("data-first") || "";
        if (name !== said) {
          readout.textContent = name;
          said = name;
        }
        readout.style.opacity = clamp01((since + 400) / 260).toFixed(3);
      }

      // The caption is for the object on show, so it changes when the workspace does, not when a picture is
      // chosen.
      if (state === "tree") {
        var shown = next && turn >= 0.5 ? next : cur;
        if (shown !== captioned) {
          captioned = shown;
          sets.forEach(function (el) {
            el.hidden = el.getAttribute("data-set") !== shown;
          });
        }
      }

      // What the object says, and where it comes from, wait until the first one is nearly built.
      if (!told && since >= R.length - 380) {
        told = true;
        stage.classList.add("is-told");
      }
    }

    function mark(reading) {
      seg.setAttribute("data-on", reading);
      buttons.forEach(function (b) {
        b.setAttribute("aria-pressed", String(b.getAttribute("data-reading") === reading));
      });
    }

    var frame = 0;
    var before = 0;

    // Moves the clock towards what was asked for: on to the end of the reading on show, or back to the
    // workspace, through the change of heads, and on to the end of the other reading.
    function tick(now) {
      var dt = Math.max(0, Math.min(50, now - before));
      before = now;
      var R = readings[cur];
      var busy = true;
      if (goal !== cur || again) {
        if (clock > rowAt) {
          clock = Math.max(rowAt, clock - (dt * R.length) / FOLD);
        } else {
          clock = Math.min(rowAt, clock + dt);
          if (goal === cur) again = false;
          else {
            next = goal;
            turn += dt / SWAP;
            if (turn >= 1) {
              cur = goal;
              next = null;
              turn = 0;
            }
          }
        }
      } else if (turn > 0) {
        clock = Math.min(rowAt, clock + dt);
        turn = Math.max(0, turn - dt / SWAP);
        if (!turn) next = null;
      } else if (clock < rowAt + R.length) {
        clock = Math.min(rowAt + R.length, clock + dt);
      } else {
        busy = false;
      }
      render();
      frame = busy ? requestAnimationFrame(tick) : 0;
    }

    function choose(reading) {
      if (!readings[reading]) return;
      mark(reading);
      if (state === "ask") {
        state = "tree";
        cur = reading;
        clock = 0;
        stage.setAttribute("data-state", "tree");
      } else if (reading === goal) {
        again = true;
      }
      goal = reading;
      if (reduce.matches) {
        cancelAnimationFrame(frame);
        frame = 0;
        cur = goal;
        next = null;
        turn = 0;
        again = false;
        clock = rowAt + readings[cur].length;
        render();
        return;
      }
      if (!frame) {
        before = performance.now();
        frame = requestAnimationFrame(tick);
      }
    }

    buttons.forEach(function (b) {
      b.addEventListener("click", function () {
        choose(b.getAttribute("data-reading"));
      });
    });

    function refresh() {
      if (!measure()) return;
      if (state === "ask") place();
      render();
    }

    stage.setAttribute("data-state", "ask");
    // Nothing has been chosen yet, so neither caption is there to be read out.
    sets.forEach(function (s) {
      s.hidden = true;
    });
    tree.classList.add("is-live");
    refresh();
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
