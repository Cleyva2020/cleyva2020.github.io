/*
  Carlos A. Leyva-Capote: site script. No libraries.

  1. The experiment on the home page: a sentence, two people, two derivations.
     The two people are drawn and moved by the first part of it, "The figures".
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

     The figure starts as the sentence alone ("ask"): it is typed in, the man and the detective come on from
     either side, and the question is typed under it. Whoever is pointed at takes out the binoculars. When
     one of them is chosen the words come down as heads into a row, the workspace, and the object is built
     from them one Merge at a time ("tree"). Choosing the other folds the object back into the workspace,
     changes the one head that differs, and builds the other object.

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

  // The sentence is typed by hand (see `rhythm`): no two strokes are the same distance apart.
  var CARET_ON = 560; // the caret blinks: so long there,
  var CARET_OFF = 380; // so long away
  var CARET_LEAD = 2 * CARET_ON + CARET_OFF - 200; // it waits, blinking, before the first letter
  var CARET_IDLE = 620; // and starts to blink again after so long without a stroke
  var CARET_STAY = 720; // how long it stays after the last letter
  var STROKE = 98; // from one letter of the sentence to the next, more or less
  var LINE_BREAKS = [250, 440]; // the pause before each new line of it
  var CUE = 760; // between the last letter and the man setting off
  var FOLLOW = 900; // the detective sets off this much after the man
  var ASK_WAIT = 180; // between the man stopping and the caret turning up for the question
  var ASK_LEAD = 420; // which waits this long before its first letter
  var ASK_STROKE = 80; // and is typed a little faster

  /* How long a typist takes from one key to the next: the intervals before each key of `text` ("\n" is the
     return key), in milliseconds. The hands take turns faster than one finger travels; a word comes in one
     run after a small pause, and gathers speed; a long word may take a second thought; a capital waits for
     the shift key and a full stop is put down with some care. `pace` is the usual interval and `breaks` the
     pause before each new line. Chance has a hand in every stroke, so no two visits are typed alike. */
  var FINGERS = {};
  ["qaz", "wsx", "edc", "rfvtgb", "yhnujm", "ik,", "ol.", "p/?"].forEach(function (keys, i) {
    keys.split("").forEach(function (key) {
      FINGERS[key] = { hand: i < 4 ? 0 : 1, finger: i < 4 ? 4 - i : i - 3 };
    });
  });

  function rhythm(text, pace, breaks) {
    function bell() {
      return Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
    }
    var gaps = [];
    var run = 0; // letters of the word typed so far
    var line = 0;
    var thought = false; // one second thought to a word
    for (var i = 0; i < text.length; i++) {
      var key = text.charAt(i);
      var prev = i ? text.charAt(i - 1) : "";
      var a = FINGERS[prev.toLowerCase()];
      var b = FINGERS[key.toLowerCase()];
      var k;
      if (!a || !b) k = 0.86; // the space bar and the return key, under a thumb and a little finger
      else if (a.hand !== b.hand) k = 0.8;
      else if (a.finger !== b.finger) k = Math.abs(a.finger - b.finger) === 1 ? 0.96 : 1.06;
      else k = prev.toLowerCase() === key.toLowerCase() ? 1 : 1.42;
      var gap = i ? pace * k * Math.max(0.62, Math.min(1.75, Math.exp(0.21 * bell()))) : 0;
      if (/[a-z]/i.test(key)) {
        var left = 0;
        while (/[a-z]/i.test(text.charAt(i + left))) left += 1;
        if (!run && i) gap += pace * (0.4 + 0.55 * Math.random());
        if (!thought && run >= 3 && left >= 3 && run + left >= 7 && Math.random() < 0.16) {
          gap += pace * (1.3 + 1.3 * Math.random());
          thought = true;
        }
        if (run >= 2) gap *= 1 - 0.02 * Math.min(run - 1, 5);
        run += 1;
      } else {
        run = 0;
        thought = false;
      }
      if (i && (key !== key.toLowerCase() || key === "?")) gap += pace * 0.85;
      if (key === "." || key === "?") gap += pace * (0.9 + 0.7 * Math.random());
      if (prev === "\n") {
        gap += (breaks[line] || 0) * (0.8 + 0.4 * Math.random());
        line += 1;
      }
      gaps.push(gap);
    }
    return gaps;
  }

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

  /* ---------- The figures ----------

     The two people of the sentence share one scene, with the sentence between them. A man wanders on from
     the left and meanders about; a detective steals on from the right and creeps closer while the man is
     not looking his way. Neither has the binoculars until a visitor points at one of them: he then takes
     them out and looks through them.

     Each is a jointed figure, 100 units tall, made of black shapes that overlap into one silhouette. In a
     figure's own frame x grows the way it faces, y grows downwards from the hip and z grows towards the
     viewer; the ground is y = 0 of the scene. Only the angles of the joints change from frame to frame.

     Three movements are worked out, each as a person makes it:
       - A gait gives the thigh, the knee and the foot over one stride: one for walking and one for stealing
         along on the toes. The foot on the ground stays where it was set down and the hip is carried over
         it, so nothing slides, and the walker rises and sinks a little with every step.
       - A turn on the spot swings the figure round its own upright axis. What is drawn from the side
         narrows as it turns away, and the same parts seen from the front fill out in its place.
       - An arm moves along the profile of a movement that starts and ends at rest. Taking the binoculars
         out, the hand goes to the pocket first and then to the eyes; the forearm leads and the upper arm
         follows. */

  var RAD = Math.PI / 180;
  var SVG = "http://www.w3.org/2000/svg";

  // The profile of a movement that starts and ends at rest (minimum jerk).
  function smooth(u) {
    u = clamp01(u);
    return u * u * u * (u * (6 * u - 15) + 10);
  }

  function lerp(a, b, k) {
    return a + (b - a) * k;
  }

  function frac(u) {
    return u - Math.floor(u);
  }

  function among(lo, hi) {
    return lo + (hi - lo) * Math.random();
  }

  // A curve through keys set at equal steps round a cycle.
  function cycle(keys) {
    var n = keys.length;
    return function (u) {
      var t = frac(u) * n;
      var i = Math.floor(t);
      var f = t - i;
      var p0 = keys[(i + n - 1) % n];
      var p1 = keys[i % n];
      var p2 = keys[(i + 1) % n];
      var p3 = keys[(i + 2) % n];
      return 0.5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f * f * f);
    };
  }

  var THIGH_LEN = 24;
  var SHANK_LEN = 24;
  var UPPER_ARM = 18.6;
  var FOREARM = 14.6;
  var GRIP = 3.6; // from the wrist to the middle of the hand
  var PALM = 3.4; // from the middle of a hand that is laid on something down to what it is laid on
  var HIPS = 4.2; // from the middle of the body to a hip, towards the viewer
  var SHOULDERS = 10.2; // and to a shoulder
  var SHOULDER = { x: -0.4, y: -28.4 }; // from the hip
  var NECK = { x: 0.6, y: -32.6 }; // from the hip
  var EYE = { x: 6.5, y: -8.9 }; // from the neck: where an eyepiece rests
  var HOLD = { x: 6.2, y: 3.5 }; // from the eyepiece: where a hand holds the binoculars, from underneath
  var CHIN = { x: 5.4, y: -0.4 }; // from the neck: where a hand goes to think
  var BROW = { x: 7.8, y: -10.6 }; // and where it goes to shade the eyes
  var EYES = 94; // how far above the ground the eyes of a standing figure are
  var ROUND = 150; // how far a head turns to look behind, in degrees
  var TWIST = 32; // and how far the shoulders go with it
  // The three points of a foot that can bear on the ground, from the ankle: heel, ball and toe.
  var SOLE = [
    { x: -4.6, y: 5 },
    { x: 7.6, y: 5 },
    { x: 11.6, y: 4.7 },
  ];
  var SOLE_MID = 3.6; // the middle of the sole, forwards of the ankle
  // A hand that is about to be laid on something is first held over it: so far short of the place, so far
  // above it, and it gets there in a curve that rises so far.
  var HOVER = { back: 2.2, up: 4.2, arc: 1.6 };
  // How a leg stands: the weight is on one, and the other is a little ahead of it with its knee loose, the
  // ball of its foot on the ground.
  var STAND = [
    { thigh: -3.5, knee: 1, foot: 0 },
    { thigh: 11, knee: 12, foot: -2 },
  ];
  var RAMP = 0.46; // the part of a stride's time a walker takes to get going, and to come to rest
  var TAIL = 0.23; // the part of a stride it covers while coming to rest
  var SOFT = 30; // how much the path of the hip is rounded off, in milliseconds
  var FREEZE = 85; // how soon a walker that is held in the middle of a step is still
  var THAW = 240; // and how soon it is moving again
  var HASTE = 200; // how soon a walker that is told to hurry is going faster
  var TURN = 860; // how long turning round on the spot takes
  var TURN_LIFT = 2.6; // how far a foot comes off the ground to turn
  // The parts of a turn in which the leading foot, and then the other, is off the ground.
  var TURN_STEPS = [
    [0.06, 0.5],
    [0.48, 0.94],
  ];
  /* Standing part of the way round, as parts of the half turn from facing one way to facing the other: how
     far the hips and the chest are turned, and the foot that is ahead and then the other one. QUARTER is a
     figure half turned to whoever is watching, most of its weight still where it was; FRONT faces them
     squarely, and is the same stance whichever way the figure was facing, so it can go on from it either
     way. */
  var QUARTER = { hips: 0.3, chest: 0.37, legs: [0.44, 0.13] };
  var FRONT = { hips: 0.5, chest: 0.5, legs: [0.5, 0.5] };
  var RAISE = 1180; // how long the binoculars take from the pocket to the eyes
  var LOWER = 900; // and back
  var STOWED = 78; // how the binoculars point as they leave a pocket, from the horizontal
  // Where each keeps the binoculars, from the hip: a jacket pocket, and the inside of a coat.
  var POCKET = { man: { x: 3.2, y: -5.5 }, detective: { x: 3.4, y: -19 } };
  // Where a hand rests while its owner stands: the man's near hand in a trouser pocket, the detective's two in
  // the pockets of his coat. The man's far arm hangs.
  var RESTS = { man: [{ x: 2.6, y: 2.2 }, null], detective: [{ x: 2.6, y: 0.4 }, { x: 3.6, y: 0 }] };
  // How much of taking them out is already done while the hand rests there.
  var READY = { man: 0, detective: 0 };
  // How far each leans when he stands: the detective has a stoop.
  var STOOP = { man: 0.8, detective: 4 };
  /* Two arms whose hands are not beside the body, each worked out as an arm is (`across`). A man who looks at
     his watch holds his wrist in front of his breastbone, a hand's length from it, the elbow down and out.
     Before that the arm goes forwards and straightens (CUFF), which is what pushes a sleeve back from a
     watch. A man with his hands in his back pockets has his wrists at the top of them, his elbows behind him
     and a little out. */
  var WATCH = across({ x: 17, y: 7, z: -6 }, { x: 0, y: 1, z: 0.9 });
  var CUFF = { upper: 17, fore: 34 };
  var SEAT = across({ x: -4.4, y: 29.6, z: -3 }, { x: -1, y: 0, z: 0.6 });
  // Arms folded: each wrist across the chest to the other side, the near one above the other.
  var FOLDED = [across({ x: 7.4, y: 12.4, z: -9.4 }, { x: -0.2, y: 1, z: 0.9 }), across({ x: 6.8, y: 14.6, z: -9.4 }, { x: -0.2, y: 1, z: 0.9 })];
  var WEIGHT = 4.6; // how far the hips of a standing figure go forwards to put its weight on the foot ahead
  var READ_UP = 24; // the most a head tips to read something above it, or below, in degrees
  var HANGS = { upper: 1, fore: 9 };
  // Seen from the front an arm that hangs is a little out from the body: the elbow so far, and the hand. With
  // a hand in a pocket the elbow is further out, and the hand in again.
  var ELBOW_OUT = 1.6;
  var HAND_OUT = 2.6;
  var POCKETED = { man: [4.6, -1.4], detective: [4.2, 0.4] };

  /* A gait is one stride, from a foot touching the ground to the same foot touching it again, in degrees at
     every twentieth of it: the thigh from the vertical (forwards is positive), the bend of the knee, and the
     pitch of the foot (toes up is positive). A foot may bear on the ground until `liftOff` of the stride
     and again from `land`, a little before it is due: it comes down when it reaches the ground, and no
     sooner. `stride` is how long one takes in milliseconds, `even` how far the pace is evened out (0 not at
     all, 1 fully) and `hold` how much a step slows while its foot is highest. */
  function gait(def) {
    return {
      thigh: cycle(def.thigh),
      knee: cycle(def.knee),
      foot: cycle(def.foot),
      liftOff: def.liftOff,
      land: def.land,
      stride: def.stride,
      even: def.even,
      hold: def.hold,
      pace: null,
      far: {},
    };
  }

  // Walking: the heel lands first, the foot is flat from a tenth to a third of the stride and leaves the
  // ground after half.
  var WALK = gait({
    thigh: [20, 18, 15, 11, 7, 3, -1.5, -6, -10.5, -14.5, -17.5, -17, -12, -3, 8, 17, 23, 26, 25, 22],
    knee: [5, 9, 12, 13, 12, 10, 8, 6, 5, 6, 9, 22, 40, 54, 61, 60, 53, 34, 16, 5],
    foot: [15, 4, 0, 0, 0, 0, 0, -1, -6, -10, -13, -30, -58, -70, -62, -42, -20, -6, 9, 17],
    liftOff: 0.6,
    land: 0.9,
    stride: 1160,
    even: 0.7,
    hold: 0,
  });

  // Stealing along: the knees stay bent, the foot comes up high and is set down toes first, and the heel
  // never touches.
  var SNEAK = gait({
    thigh: [25, 23, 20.5, 18, 15, 12, 9, 6, 3, 0.5, -2, -3, 1, 10, 24, 37, 44, 45, 41, 33],
    knee: [26, 31, 35, 38, 39, 39, 38, 37, 36, 36, 38, 45, 60, 78, 93, 98, 91, 73, 52, 34],
    foot: [-12, -9, -7, -6, -6, -7, -9, -13, -19, -27, -35, -46, -58, -62, -56, -44, -32, -24, -18, -14],
    liftOff: 0.62,
    land: 0.92,
    stride: 1900,
    even: 0.5,
    hold: 0.4,
  });

  // A limb: round at both ends, r1 wide at its joint and r2 at its far end, hanging down from the joint.
  function limb(r1, r2, len) {
    return "M" + -r1 + ",0A" + r1 + "," + r1 + " 0 0 1 " + r1 + ",0L" + r2 + "," + len + "A" + r2 + "," + r2 + " 0 0 1 " + -r2 + "," + len + "Z";
  }

  /* The detective's coat, to the knee, with its collar up. Above the hip it leans with his back (`lean`, in
     degrees); below it the skirt hangs, and its hem goes where the knees take it: `back` and `front` are how
     far each side of it is from the hip. */
  function coat(back, front, lean) {
    var c = Math.cos((lean || 0) * RAD);
    var n = Math.sin((lean || 0) * RAD);
    function p(x, y) {
      return (x * c - y * n).toFixed(2) + "," + (x * n + y * c).toFixed(2);
    }
    return (
      "M" + p(-2.4, -35.6) +
      " C" + p(-4.2, -35.4) + " " + p(-5.6, -34.5) + " " + p(-6.6, -33) +
      " C" + p(-8.2, -31) + " " + p(-8.6, -27) + " " + p(-8.3, -22) +
      " C" + p(-8, -16) + " " + p(-6.8, -11) + " " + p(-6.8, -7) +
      " C" + p(-7, 0) + " " + (back + 0.6).toFixed(2) + ",12 " + back.toFixed(2) + ",22.5" +
      " L" + front.toFixed(2) + ",22.5" +
      " C" + (front - 0.4).toFixed(2) + ",12 " + p(7.2, 0) + " " + p(7.1, -7) +
      " C" + p(7.4, -13) + " " + p(8.4, -18) + " " + p(8.2, -23) +
      " C" + p(8, -27.5) + " " + p(6.6, -30.6) + " " + p(4.6, -32.2) +
      " C" + p(4.5, -33.8) + " " + p(3.8, -35) + " " + p(2.6, -35.6) + " Z"
    );
  }

  var FACE =
    "M-3.6,4.6 L-3.2,-2.6 C-4.9,-4.6 -5.4,-7.4 -4.7,-9.9 C-3.9,-12.9 -1.6,-14.6 1,-14.5 C3.3,-14.4 5.2,-13.1 5.9,-11.2 C6.2,-10.5 6.5,-9.9 6.3,-9.3 L6.2,-8.6 L8.1,-6.5 C8.3,-6.2 8.1,-5.9 7.7,-5.9 L6.5,-5.7 C6.4,-5.3 6.8,-4.9 6.7,-4.5 C6.6,-4.1 6.2,-3.9 6.3,-3.5 C6.5,-3 6.4,-2.4 5.8,-2 C5,-1.5 3.9,-1.3 3,-1 L2.6,4.6 Z";
  // A head seen from the front, or from behind.
  var SKULL =
    "M-2.9,4.6 L-2.7,-2.4 C-4.3,-4.2 -4.9,-7 -4.6,-9.5 C-4.2,-12.7 -2.3,-14.5 0.4,-14.5 C3.1,-14.5 5,-12.7 5.4,-9.5 C5.7,-7 5.1,-4.2 3.5,-2.4 L3.7,4.6 Z";

  // The detective's hat: its crown, then its brim, from the side; and its crown from the front.
  var CROWN = "M-5.6,-10.2 C-5.9,-13 -5.6,-15.6 -4.6,-17.2 C-3.8,-18.3 -2,-18.5 -0.4,-17.9 C0.8,-17.5 2,-17.7 3,-17.3 C4.6,-16.7 5.6,-15 6.2,-12.8 L6.9,-9.6 Z";
  var BRIM = "M-9.6,-10.7 C-5,-11.7 6,-11 11.8,-8.6 C12.2,-8.3 12,-7.6 11.4,-7.7 C6,-9.3 -4,-9.8 -9.4,-9.3 C-10.1,-9.3 -10.2,-10.4 -9.6,-10.7 Z";
  var CROWN_FRONT = "M-5.2,-10.2 C-5.6,-14 -4.6,-17.6 -2.2,-18.2 C-0.8,-18.5 1.6,-18.5 3,-18.2 C5.4,-17.6 6.4,-14 6,-10.2 Z";

  var SHAPES = {
    thigh: limb(6.3, 4.8, THIGH_LEN),
    shank: limb(4.8, 3.9, SHANK_LEN - 1.4),
    shoe: "M-3.6,-2 L-4.7,1.4 L-4.8,5 L10.4,5 C12.3,5 12.5,3.4 11.6,2.6 C10,1.3 7.6,0.9 5.6,-0.4 L3.6,-2 Z",
    upper: limb(4.4, 3.5, UPPER_ARM),
    // The forearm, then the hand at the end of it.
    fore: limb(3.5, 2.7, FOREARM) + "M2.4,15.1 C2.7,19.6 1.8,22.4 -0.2,22.2 C-2.3,21.2 -2.7,17.6 -2.2,15.1 Z",
    // The two apart, for an arm whose hand is laid on something.
    wrist: limb(3.5, 2.7, FOREARM),
    // What shows at a wrist when the sleeve is pushed back from it: the case of a watch, on the side of the
    // wrist that is turned to his face. It is no bigger than a watch is.
    watch: "M2.2,11.4 L3.1,11.4 Q3.6,11.4 3.6,11.9 L3.6,13.6 Q3.6,14.1 3.1,14.1 L2.2,14.1 Z",
    hand: "M2.4,15.1 C2.7,19.6 1.8,22.4 -0.2,22.2 C-2.3,21.2 -2.7,17.6 -2.2,15.1 Z",
    // A hand laid flat on something, seen from the side: its underside is the line it rests on.
    palm: "M-4.4,0 L4.6,0 C5.5,0 5.7,-1.1 4.9,-1.7 C3.2,-2.9 -1,-3.2 -3.5,-2.7 C-4.8,-2.4 -5.2,-0.8 -4.4,0 Z",
    binoculars:
      "M0,-1.7 Q0,-2.1 0.5,-2.1 L2.3,-2.1 L2.9,-2.6 L6.4,-2.9 L7.2,-3.4 L11.4,-3.6 Q12,-3.6 12,-3 L12,3 Q12,3.6 11.4,3.6 L7.2,3.4 L6.4,2.9 L2.9,2.6 L2.3,2.1 L0.5,2.1 Q0,2.1 0,1.7 Z",
    // The man: a jacket to the hip, and a bare head.
    man: {
      torso:
        "M-2.6,-35 C-4.8,-33.4 -6.4,-30 -6.6,-25.5 C-6.8,-19 -5.8,-12 -6,-7 C-6.2,-3 -7,0 -7.3,4.2 L6.7,4.6 C7,-1 6.9,-6 7.1,-10 C7.4,-15 8.2,-19.5 7.8,-23.5 C7.4,-27.5 5.8,-30.6 3.7,-32.4 L3.3,-35.2 Z",
      head: FACE,
    },
    // The detective: the coat above, and a hat (its crown, then its brim).
    detective: {
      torso: coat(-9.4, 8.8, 0),
      head: FACE + CROWN + BRIM,
    },
    // The same parts seen from the front. With the ones above they say how deep and how wide each part is, for
    // a figure that is part of the way round (`solid`).
    front: {
      shoe: "M-2.9,-2 L2.9,-2 C3.6,1 3.9,3.4 3.6,5 L-3.6,5 C-3.9,3.4 -3.6,1 -2.9,-2 Z",
      man: {
        torso:
          "M-3,-35.2 L3,-35.2 C6.5,-34.6 9.4,-33.2 10,-30.4 C10.4,-24 9.2,-16 8.6,-9 C8.4,-4 8.8,0 9,4.4 L-9,4.4 C-8.8,0 -8.4,-4 -8.6,-9 C-9.2,-16 -10.4,-24 -10,-30.4 C-9.4,-33.2 -6.5,-34.6 -3,-35.2 Z",
        head: SKULL,
      },
      detective: {
        torso:
          "M-3.6,-36.2 L3.6,-36.2 C7,-35 10,-33.4 10.6,-30.4 C11,-22 10.2,-10 10.4,0 C10.6,9 11.4,16 11.8,22.5 L-11.8,22.5 C-11.4,16 -10.6,9 -10.4,0 C-10.2,-10 -11,-22 -10.6,-30.4 C-10,-33.4 -7,-35 -3.6,-36.2 Z",
        head:
          SKULL +
          CROWN_FRONT +
          "M-10.8,-10.3 C-6,-11.5 6.8,-11.5 11.6,-10.3 C12.2,-10 12,-9.1 11.2,-9.1 C6,-8.3 -5.2,-8.3 -10.4,-9.1 C-11.2,-9.1 -11.4,-10 -10.8,-10.3 Z",
      },
    },
  };

  /* A figure that is part of the way round is not drawn from two flat pictures. Each part of it is a solid:
     slices through it at every `step` of its height, each an ellipse as deep as the part is seen to be from
     the side and as wide as it is from the front, wherever the two pictures put it. Seen from any angle, a
     slice reaches as far to each side as that ellipse does (`outline`), so a part narrows and widens as a
     body does when it turns, and what sticks out in front of it, a nose or the toe of a shoe, goes round
     with it. */
  function flatten(d) {
    var lines = [];
    var cur = null;
    var x = 0;
    var y = 0;
    var re = /([MLCZ])([^MLCZ]*)/g;
    var m;
    while ((m = re.exec(d))) {
      var n = (m[2].match(/-?\d*\.?\d+/g) || []).map(Number);
      var i;
      if (m[1] === "M") {
        cur = [];
        lines.push(cur);
      }
      if (m[1] === "M" || m[1] === "L") {
        for (i = 0; i + 1 < n.length; i += 2) {
          x = n[i];
          y = n[i + 1];
          cur.push([x, y]);
        }
      } else if (m[1] === "C") {
        for (i = 0; i + 5 < n.length; i += 6) {
          for (var t = 1; t <= 10; t++) {
            var u = t / 10;
            var v = 1 - u;
            cur.push([
              v * v * v * x + 3 * v * v * u * n[i] + 3 * v * u * u * n[i + 2] + u * u * u * n[i + 4],
              v * v * v * y + 3 * v * v * u * n[i + 1] + 3 * v * u * u * n[i + 3] + u * u * u * n[i + 5],
            ]);
          }
          x = n[i + 4];
          y = n[i + 5];
        }
      }
    }
    return lines;
  }

  function solid(side, front, step) {
    var views = [flatten(side), flatten(front)];
    var top = Infinity;
    var bottom = -Infinity;
    views[0].forEach(function (line) {
      line.forEach(function (q) {
        top = Math.min(top, q[1]);
        bottom = Math.max(bottom, q[1]);
      });
    });
    // How far a picture reaches to each side at a height.
    function reach(lines, y) {
      var lo = Infinity;
      var hi = -Infinity;
      lines.forEach(function (line) {
        for (var i = 0; i < line.length; i++) {
          var a = line[i];
          var b = line[(i + 1) % line.length];
          if ((a[1] - y) * (b[1] - y) > 0) continue;
          var x = a[1] === b[1] ? a[0] : a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]);
          lo = Math.min(lo, x, a[1] === b[1] ? b[0] : x);
          hi = Math.max(hi, x, a[1] === b[1] ? b[0] : x);
        }
      });
      return hi >= lo ? [lo, hi] : null;
    }
    var slices = [];
    var count = Math.max(2, Math.round((bottom - top) / step));
    for (var k = 0; k <= count; k++) {
      // The first and the last a hair inside the part, where it still has some width.
      var y = top + ((bottom - top) * Math.max(0.004, Math.min(0.996, k / count)));
      var a = reach(views[0], y);
      var b = reach(views[1], y);
      if (!a) continue;
      var deep = (a[1] - a[0]) / 2;
      slices.push({ y: y, m: (a[0] + a[1]) / 2, h: deep, n: b ? (b[0] + b[1]) / 2 : 0, w: b ? (b[1] - b[0]) / 2 : deep * 0.85 });
    }
    return slices;
  }

  // The outline of a solid whose slice at each height `y` is turned as `at(y)` says, { c, s }: the cosine of
  // the angle it is turned through, and the sine, which is negative if it turns the other way round.
  function outline(slices, at) {
    var down = "";
    var up = "";
    for (var i = 0; i < slices.length; i++) {
      var q = slices[i];
      var f = at(q.y);
      var mid = q.m * f.c + q.n * f.s;
      var half = Math.sqrt(q.h * q.h * f.c * f.c + q.w * q.w * f.s * f.s);
      down += (i ? "L" : "M") + (mid - half).toFixed(2) + " " + q.y.toFixed(2);
      up = "L" + (mid + half).toFixed(2) + " " + q.y.toFixed(2) + up;
    }
    return down + up + "Z";
  }

  // The outline of whatever a set of points lies inside, going round the way `outline` does.
  function hull(pts) {
    pts.sort(function (a, b) {
      return a[0] - b[0] || a[1] - b[1];
    });
    function half(list) {
      var edge = [];
      list.forEach(function (q) {
        while (edge.length > 1) {
          var a = edge[edge.length - 2];
          var b = edge[edge.length - 1];
          if ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]) > 0) break;
          edge.pop();
        }
        edge.push(q);
      });
      edge.pop();
      return edge;
    }
    var round = half(pts).concat(half(pts.slice().reverse()));
    var area = 0;
    round.forEach(function (q, k) {
      var r = round[(k + 1) % round.length];
      area += q[0] * r[1] - r[0] * q[1];
    });
    if (area > 0) round.reverse();
    return (
      round
        .map(function (q, k) {
          return (k ? "L" : "M") + q[0].toFixed(2) + " " + q[1].toFixed(2);
        })
        .join("") + "Z"
    );
  }

  /* The brim of the hat is a disc that dips towards the front and is bowed. From the side it is the line that
     is drawn (BRIM), whose two ends are the front and the back of the disc; so at each place along that line
     the disc is as thick as the line is there, and as wide as a disc is that far along. Seen from anywhere
     it is what those widths cover, taken a pair at a time: each piece goes round the same way as the outline
     of the head it is drawn with, or where two overlap there would be a hole. */
  var cuts = null;
  function brim(c, s) {
    if (!cuts) {
      var lines = flatten(BRIM);
      var lo = Infinity;
      var hi = -Infinity;
      lines.forEach(function (line) {
        line.forEach(function (q) {
          lo = Math.min(lo, q[0]);
          hi = Math.max(hi, q[0]);
        });
      });
      cuts = [];
      for (var k = 0; k <= 40; k++) {
        var x = lo + (hi - lo) * Math.max(0.004, Math.min(0.996, k / 40));
        var top = Infinity;
        var bottom = -Infinity;
        lines.forEach(function (line) {
          for (var i = 0; i < line.length; i++) {
            var a = line[i];
            var b = line[(i + 1) % line.length];
            if (a[0] === b[0] || (a[0] - x) * (b[0] - x) > 0) continue;
            var y = a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
            top = Math.min(top, y);
            bottom = Math.max(bottom, y);
          }
        });
        if (bottom < top) continue;
        var along = (2 * (x - lo)) / (hi - lo) - 1;
        cuts.push({ x: x, top: top, bottom: bottom, wide: ((hi - lo) / 2) * Math.sqrt(Math.max(0, 1 - along * along)) });
      }
    }
    var d = "";
    var wide = Math.abs(s);
    for (var j = 0; j + 1 < cuts.length; j++) {
      var pts = [];
      for (var e = j; e < j + 2; e++) {
        var q = cuts[e];
        // Its edge is rounded, as the two ends of the line are.
        var out = q.wide * wide;
        var r = Math.min(0.45, out, (q.bottom - q.top) / 2.4);
        var mid = q.x * c;
        pts.push([mid - out + r, q.top], [mid + out - r, q.top], [mid + out, q.top + r], [mid + out, q.bottom - r], [mid + out - r, q.bottom], [mid - out + r, q.bottom], [mid - out, q.bottom - r], [mid - out, q.top + r]);
      }
      d += hull(pts);
    }
    return d;
  }

  var solids = {};
  function solidOf(name) {
    if (!solids[name])
      solids[name] =
        name === "man.torso"
          ? solid(SHAPES.man.torso, SHAPES.front.man.torso, 0.9)
          : name === "man.head"
            ? solid(FACE, SKULL, 0.25)
            : name === "detective.head"
              ? solid(FACE + CROWN, SKULL + CROWN_FRONT, 0.25)
              : solid(SHAPES.shoe, SHAPES.front.shoe, 0.4);
    return solids[name];
  }

  // A leg, from the hip at 0,0: where its knee and ankle are, and the three points of its sole.
  function legAt(thigh, knee, foot) {
    var a = thigh * RAD;
    var s = (thigh - knee) * RAD;
    var p = foot * RAD;
    var kx = THIGH_LEN * Math.sin(a);
    var ky = THIGH_LEN * Math.cos(a);
    var ax = kx + SHANK_LEN * Math.sin(s);
    var ay = ky + SHANK_LEN * Math.cos(s);
    var c = Math.cos(p);
    var n = Math.sin(p);
    return {
      thigh: thigh,
      shank: thigh - knee,
      foot: foot,
      kx: kx,
      ky: ky,
      ax: ax,
      ay: ay,
      sole: SOLE.map(function (q) {
        return { x: ax + q.x * c + q.y * n, y: ay - q.x * n + q.y * c };
      }),
    };
  }

  // A leg that has its ankle at a point, so far forwards of the hip and so far below it, with the knee to the
  // front.
  function legTo(fx, fy, foot) {
    // It can be as straight as a leg that stands is: a leg that had to be shorter than that would give at the
    // knee the moment it was asked to stay where it is.
    var d = Math.max(1, Math.min(THIGH_LEN + SHANK_LEN - 0.0005, Math.sqrt(fx * fx + fy * fy)));
    var half = Math.acos(d / (THIGH_LEN + SHANK_LEN));
    return legAt((Math.atan2(fx, fy) + half) / RAD, (2 * half) / RAD, foot || 0);
  }

  /* One moment of a gait. `phase` is the stride of the near leg (leg 0), in strides; the far leg is half a
     stride behind. `rest` runs from 0 (in step) to 1 (standing): the stride decides which leg then bears the
     weight. `state` remembers the point of contact from one moment to the next. Returns the hip's x and y,
     the phase and the rest, then the thigh, knee and foot of each leg. */
  function step(g, state, phase, rest) {
    var still = rest > 0.9995;
    var ang = [];
    var legs = [];
    var down = [];
    var l;
    var k;
    for (l = 0; l < 2; l++) {
      var u = phase + (l ? 0.5 : 0);
      var to = STAND[frac(u) < 0.55 ? 0 : 1];
      // The foot levels out sooner than the knee straightens, so that it is not dragged.
      var flat = smooth(rest * 1.7);
      ang[l] = { thigh: lerp(g.thigh(u), to.thigh, rest), knee: lerp(g.knee(u), to.knee, rest), foot: lerp(g.foot(u), to.foot, flat) };
      legs[l] = legAt(ang[l].thigh, ang[l].knee, ang[l].foot);
      var fr = frac(u);
      down[l] = still || fr < g.liftOff || fr >= g.land;
    }
    // Of the feet that may bear, the lowest point is on the ground: that is where the hip is carried from.
    var low = null;
    for (l = 0; l < 2; l++) {
      if (!down[l]) continue;
      for (k = 0; k < 3; k++) {
        var p = legs[l].sole[k];
        if (!low || p.y > low.y) low = { id: l * 3 + k, x: p.x, y: p.y };
      }
    }
    // The body turns on another point of contact only when that one is clearly the lower, or the old one has
    // left the ground.
    var on = state.on;
    var held = on && down[(on.id / 3) | 0] ? legs[(on.id / 3) | 0].sole[on.id % 3] : null;
    if (!on) on = { id: low.id, at: state.x + low.x };
    else if (!held || (low.id !== on.id && low.y > held.y + 0.01)) {
      if (held) state.x = on.at - held.x;
      on = { id: low.id, at: state.x + low.x };
    }
    state.on = on;
    state.x = on.at - legs[(on.id / 3) | 0].sole[on.id % 3].x;
    return [state.x, -low.y, phase, rest, ang[0].thigh, ang[0].knee, ang[0].foot, ang[1].thigh, ang[1].knee, ang[1].foot];
  }

  /* The curves carry the hip faster late in a step than early in it. A walker's pace is steadier, so the
     stride is run a little faster where it carries the hip slowly; and one who steals along slows while a
     foot is at its highest. `pace` gives, for a phase, how fast to run it; it is measured once, from the
     third step of a walk at an even rate. */
  function measurePace(g) {
    var bins = 100;
    var per = 20;
    var state = { x: 0, on: null };
    var gone = [];
    var i;
    for (i = 0; i <= 3 * bins * per; i++) gone[i] = step(g, state, 0.3 + (i / (bins * per)) * 0.5, 0)[0];
    var raw = [];
    var mean = 0;
    for (i = 0; i < bins; i++) {
      raw[i] = gone[(2 * bins + i + 1) * per] - gone[(2 * bins + i) * per];
      mean += raw[i] / bins;
    }
    var rate = [];
    var slow = 0;
    for (i = 0; i < bins; i++) {
      var sum = 0;
      for (var j = -4; j <= 4; j++) sum += raw[(i + j + bins) % bins] / 9;
      // The foot in the air is highest a little after the start of each half-stride measured here.
      var d = Math.min(Math.abs(i - 6), bins - Math.abs(i - 6)) / 14;
      rate[i] = Math.pow(mean / Math.max(sum, mean * 0.2), g.even) * (1 - g.hold * Math.exp(-d * d));
      slow += 1 / rate[i] / bins;
    }
    // As many strides in the same time as before.
    for (i = 0; i < bins; i++) rate[i] *= slow;
    g.pace = function (phase) {
      var f = frac((phase - 0.3) * 2) * bins;
      var a = Math.floor(f) % bins;
      return lerp(rate[a], rate[(a + 1) % bins], f - Math.floor(f));
    };
  }

  /* Someone moving by a gait, a moment at a time. Standing, a walker is told to take so many half-strides
     (`go`), at its usual rate or faster (`tempo`); it gets going, walks them and comes to rest. It can be
     told to stop at its next step, or to hurry, and it can be held in the middle of a step and let go again.

     The row it gives is the one `step` works out, with the path of the hip rounded off: the curves of a
     gait are drawn by hand, and where the weight passes from one foot to the other they do not quite agree
     about how fast the body is going. */
  function makeWalker(g) {
    if (!g.pace) measurePace(g);
    var state = { x: 0, on: null };
    var phase = 0.3;
    var rest = 1;
    var mode = "still"; // or "go", and "end" (coming to rest where it meant to)
    var since = 0; // time in the mode, in milliseconds
    var goal = 0; // the phase at which it means to stand again
    var speed = 0; // how fast the stride is running, as a part of its usual rate
    var tempo = 1;
    var quick = 1; // the tempo it is coming to
    var held = false;
    var flow = 1; // 1 moving, 0 held in the middle of a step
    var row = step(g, state, phase, 1);
    var sx = row[0];
    var sy = row[1];

    function settle() {
      mode = "still";
      rest = 1;
      speed = 0;
      flow = 1;
      held = false;
      phase = frac(phase - 0.05) >= 0.5 ? 0.8 : 0.3;
      row = step(g, state, phase, 1);
      sx = row[0];
      sy = row[1];
    }

    function one(h) {
      var soft = 1 - Math.exp(-h / SOFT);
      flow += ((held ? 0 : 1) - flow) * (1 - Math.exp(-h / (held ? FREEZE : THAW)));
      tempo += (quick - tempo) * (1 - Math.exp(-h / HASTE));
      h *= flow * tempo;
      since += h;
      var ramp = RAMP * g.stride;
      if (mode === "go") {
        rest = 1 - smooth(since / ramp);
        speed = smooth(since / ramp);
        if (phase >= goal - TAIL) {
          mode = "end";
          since = 0;
        }
      } else {
        rest = smooth(since / ramp);
        speed = smooth(1 - since / ramp);
        if (since >= ramp) return settle();
      }
      phase += (speed / g.stride) * g.pace(phase) * h;
      row = step(g, state, phase, rest);
      sx += (row[0] - sx) * soft;
      sy += (row[1] - sy) * soft;
      row[0] = sx;
      row[1] = sy;
    }

    return {
      go: function (half, rate) {
        if (mode !== "still" || half < 1) return;
        goal = phase + half / 2;
        mode = "go";
        since = 0;
        tempo = quick = rate || 1;
        held = false;
        flow = 1;
      },
      // Goes on faster, from here to the end of this walk.
      hurry: function (rate) {
        if (mode !== "still" && rate > quick) quick = rate;
      },
      // Stops at its next step.
      stop: function () {
        held = false;
        if (mode !== "go") return;
        var next = 0.3 + Math.ceil((phase + TAIL - 0.3) / 0.5 - 1e-6) * 0.5;
        if (next < goal) goal = next;
      },
      // Stands at once, where it is: for a scene that is put in place, not for one that is watched.
      halt: function () {
        if (mode !== "still") settle();
      },
      hold: function (on) {
        held = on && mode !== "still";
      },
      // Standing, the other foot is now the one ahead: what a figure that has turned round on its feet needs,
      // since they are where they were and it faces the other way.
      swap: function () {
        if (mode !== "still") return;
        phase = phase < 0.55 ? 0.8 : 0.3;
        state.on = null;
        row = step(g, state, phase, 1);
        sx = row[0];
        sy = row[1];
      },
      phase: function () {
        return phase;
      },
      // Standing, it takes up the stance of another walker that stands: the same foot ahead.
      like: function (other) {
        if (mode !== "still") return;
        phase = other.phase();
        state.on = null;
        row = step(g, state, phase, 1);
        sx = row[0];
        sy = row[1];
      },
      tick: function (dt) {
        while (dt > 0 && mode !== "still") {
          var h = Math.min(dt, 6);
          dt -= h;
          one(h);
        }
        return row;
      },
      still: function () {
        return mode === "still";
      },
      // Whether it is on the move: not standing, and not held in the middle of a step.
      moving: function () {
        return mode !== "still" && (!held || flow > 0.004);
      },
      held: function () {
        return held;
      },
      x: function () {
        return sx;
      },
      row: function () {
        return row;
      },
    };
  }

  // How far `half` half-strides of a gait carry a walker: worked out once, by walking them.
  function far(g, half) {
    if (half < 1) return 0;
    if (!g.far[half]) {
      var w = makeWalker(g);
      w.go(half);
      for (var i = 0; i < 400 && !w.still(); i++) w.tick(60);
      g.far[half] = w.x();
    }
    return g.far[half];
  }

  // The lowest point of two legs, from the hip.
  function lowest(legs) {
    var low = -Infinity;
    for (var l = 0; l < 2; l++) for (var k = 0; k < 3; k++) low = Math.max(low, legs[l].sole[k].y);
    return low;
  }

  // Two legs with the knees bent `bend` degrees more than their angles say: the thigh comes forward by half of
  // it, so the foot stays under the hip.
  function bentLegs(a0, a1, bend) {
    return [legAt(a0[0] + bend / 2, a0[1] + bend, a0[2]), legAt(a1[0] + bend / 2, a1[1] + bend, a1[2])];
  }

  // How far the knees of a standing figure have to bend to bring the hip `drop` units down.
  var drops = [];
  function bendFor(drop) {
    if (drop <= 0.01) return 0;
    if (!drops.length) {
      var legs = [
        [STAND[0].thigh, STAND[0].knee, 0],
        [STAND[1].thigh, STAND[1].knee, 0],
      ];
      var tall = lowest(bentLegs(legs[0], legs[1], 0));
      for (var b = 0; b <= 164; b += 2) drops.push(tall - lowest(bentLegs(legs[0], legs[1], b)));
    }
    for (var i = 1; i < drops.length; i++) {
      if (drops[i] >= drop) return 2 * (i - 1 + (drop - drops[i - 1]) / (drops[i] - drops[i - 1]));
    }
    return 2 * (drops.length - 1);
  }

  // An arm of a figure that stands: in a pocket, or hanging.
  var hangs = {};
  function hang(kind, farSide) {
    var key = kind + (farSide ? 1 : 0);
    if (!hangs[key]) {
      var to = RESTS[kind][farSide ? 1 : 0];
      var sh = shoulder(farSide ? 1 : 0, STOOP[kind]);
      hangs[key] = to ? reach(sh.x, sh.y, to.x, to.y) : HANGS;
      if (to) {
        hangs[key].ez = POCKETED[kind][0];
        hangs[key].hz = POCKETED[kind][1];
      }
    }
    return hangs[key];
  }

  // An arm as it goes with a gait. Walking, it swings opposite to the leg on its own side; stealing along, the
  // elbow is tucked in and the hand is held up in front of the chest, and rocks a little with each step. The
  // detective, when he just walks, keeps his hands in his coat pockets: only the elbows go with his steps.
  function carry(kind, g, phase, farSide, rest) {
    var still = hang(kind, farSide);
    var upper;
    var bend;
    if (g === SNEAK) {
      var rock = 4 * Math.sin(2 * Math.PI * (phase + (farSide ? 0.5 : 0)));
      upper = (farSide ? 2 : 10) + rock;
      bend = (farSide ? 124 : 130) - 1.5 * rock;
    } else if (kind === "detective") {
      var sway = 2.6 * (1 - rest) * Math.sin(2 * Math.PI * (phase + (farSide ? 0.28 : 0.78)));
      return { upper: still.upper + sway, fore: still.fore - 0.9 * sway, ez: still.ez, hz: still.hz };
    } else {
      upper = 0.9 * g.thigh(phase + (farSide ? 0 : 0.5) + 0.03) - 7;
      bend = 12 + 0.7 * Math.max(0, upper + 14);
    }
    upper = lerp(upper, still.upper, rest);
    return {
      upper: upper,
      fore: upper + lerp(bend, still.fore - still.upper, rest),
      ez: lerp(ELBOW_OUT, still.ez === undefined ? ELBOW_OUT : still.ez, rest),
      hz: lerp(HAND_OUT, still.hz === undefined ? HAND_OUT : still.hz, rest),
    };
  }

  // Where a shoulder is, from the hip, when the back leans.
  function shoulder(j, lean) {
    var c = Math.cos(lean * RAD);
    var s = Math.sin(lean * RAD);
    var x = SHOULDER.x + (j ? 1.2 : 0);
    var y = SHOULDER.y + (j ? 0.3 : 0);
    return { x: x * c - y * s, y: x * s + y * c };
  }

  /* An arm whose wrist is at a point that is not beside the body but in front of it or behind it. `to` is from
     the shoulder: forwards, down, and out from the body on the arm's own side (so a wrist in front of the
     chest is in from it, and negative). Of all the places the elbow could then be it is the one furthest the
     way `bend` points. Such an arm points partly at whoever is watching, so from the side it is shorter than
     it is: what comes back is the two angles as they are seen from the side, how much of each length is
     seen (`ul`, `fl`), and how far out the elbow and the wrist are (`ez`, `hz`). */
  function across(to, bend) {
    var far = Math.sqrt(to.x * to.x + to.y * to.y + to.z * to.z);
    var n = Math.min(UPPER_ARM + FOREARM - 0.05, far);
    var w = { x: to.x / far, y: to.y / far, z: to.z / far };
    var along = (UPPER_ARM * UPPER_ARM - FOREARM * FOREARM + n * n) / (2 * n);
    var off = Math.sqrt(Math.max(0, UPPER_ARM * UPPER_ARM - along * along));
    var dot = bend.x * w.x + bend.y * w.y + bend.z * w.z;
    var d = { x: bend.x - dot * w.x, y: bend.y - dot * w.y, z: bend.z - dot * w.z };
    var len = Math.sqrt(d.x * d.x + d.y * d.y + d.z * d.z) || 1;
    var e = { x: along * w.x + (off * d.x) / len, y: along * w.y + (off * d.y) / len, z: along * w.z + (off * d.z) / len };
    var hand = { x: n * w.x, y: n * w.y, z: n * w.z };
    return {
      upper: Math.atan2(e.x, e.y) / RAD,
      fore: Math.atan2(hand.x - e.x, hand.y - e.y) / RAD,
      ul: Math.sqrt(e.x * e.x + e.y * e.y) / UPPER_ARM,
      fl: Math.sqrt((hand.x - e.x) * (hand.x - e.x) + (hand.y - e.y) * (hand.y - e.y)) / FOREARM,
      ez: e.z,
      hz: hand.z,
    };
  }

  // The two segments of an arm that puts its hand at a point beside the body, elbow down: angles from
  // straight down.
  function reach(sx, sy, tx, ty) {
    var l2 = FOREARM + GRIP;
    var dx = tx - sx;
    var dy = ty - sy;
    var d = Math.max(Math.abs(UPPER_ARM - l2) + 0.01, Math.min(UPPER_ARM + l2 - 0.01, Math.sqrt(dx * dx + dy * dy)));
    var a = Math.acos((UPPER_ARM * UPPER_ARM + d * d - l2 * l2) / (2 * UPPER_ARM * d));
    var g = Math.atan2(dx, dy);
    // Of the two ways to bend, the one with the lower elbow.
    var upper = Math.cos(g - a) > Math.cos(g + a) ? g - a : g + a;
    var ex = sx + UPPER_ARM * Math.sin(upper);
    var ey = sy + UPPER_ARM * Math.cos(upper);
    // The forearm is given as a bend from the upper arm, so that it turns the way an elbow does.
    var bend = ((((Math.atan2(tx - ex, ty - ey) - upper) / RAD) % 360) + 360) % 360;
    return { upper: upper / RAD, fore: upper / RAD + bend };
  }

  // Where a point of the head is, from the hip, when the back leans and the head nods: `p` is from the neck.
  function onHead(lean, nod, p) {
    var c = Math.cos(lean * RAD);
    var s = Math.sin(lean * RAD);
    var n = nod * RAD;
    return {
      x: NECK.x * c - NECK.y * s + p.x * Math.cos(n) + p.y * Math.sin(n),
      y: NECK.x * s + NECK.y * c - p.x * Math.sin(n) + p.y * Math.cos(n),
    };
  }

  // Where the two arms are when the binoculars are at the eyes, pointing `aim` degrees above the horizontal.
  function atEyes(lean, nod, aim) {
    var eye = onHead(lean, nod, EYE);
    var b = aim * RAD;
    var hold = { x: eye.x + HOLD.x * Math.cos(b) + HOLD.y * Math.sin(b), y: eye.y - HOLD.x * Math.sin(b) + HOLD.y * Math.cos(b) };
    return [0, 1].map(function (j) {
      var sh = shoulder(j, lean);
      return reach(sh.x, sh.y, hold.x + (j ? 1.6 : 0), hold.y + (j ? 0.5 : 0));
    });
  }

  function bent(arm, to, upper, fore) {
    function out(a, rest) {
      return a === undefined ? rest : a;
    }
    return {
      upper: lerp(arm.upper, to.upper, upper),
      fore: lerp(arm.fore, to.fore, fore),
      ez: lerp(out(arm.ez, ELBOW_OUT), out(to.ez, ELBOW_OUT), upper),
      hz: lerp(out(arm.hz, HAND_OUT), out(to.hz, HAND_OUT), fore),
      ul: lerp(out(arm.ul, 1), out(to.ul, 1), upper),
      fl: lerp(out(arm.fl, 1), out(to.fl, 1), fore),
    };
  }

  /* A pose with the binoculars part of the way out (`up`, 0 to 1). The near hand goes to the pocket; then
     both hands go to the eyes, the forearms leading and the upper arms following, and the head and the back
     settle last. `to` says how the figure ends: how far it leans and nods, and where the binoculars point. */
  function takeOut(pose, up, to, kind) {
    if (up <= 0) return pose;
    up = READY[kind] + (1 - READY[kind]) * up;
    var late = smooth((up - 0.5) / 0.5);
    var lean = pose.lean + to.lean * late;
    var top = atEyes(lean, to.nod, to.aim);
    var sh = shoulder(0, pose.lean);
    // The pocket is on his chest, and leans with it.
    var pc = Math.cos(pose.lean * RAD);
    var ps = Math.sin(pose.lean * RAD);
    var pocket = reach(sh.x, sh.y, POCKET[kind].x * pc - POCKET[kind].y * ps, POCKET[kind].x * ps + POCKET[kind].y * pc);
    var into = smooth(up / 0.36);
    var near = bent(pose.arms[0], pocket, into, into);
    pose.arms[0] = bent(near, top[0], smooth((up - 0.42) / 0.58), smooth((up - 0.34) / 0.54));
    // A hand he is leaning on stays where it is: he holds them with the other.
    var spare = 1 - (pose.prop || 0);
    pose.arms[1] = bent(pose.arms[1], top[1], spare * smooth((up - 0.58) / 0.42), spare * smooth((up - 0.4) / 0.4));
    pose.lean = lean;
    pose.nod = lerp(pose.nod, to.nod, late);
    pose.held = up > 0.345;
    pose.point = lerp(STOWED, to.aim, smooth((up - 0.38) / 0.52));
    return pose;
  }

  // How far below its ankle the lowest point of a foot is, pitched so.
  function under(pitch) {
    var c = Math.cos(pitch * RAD);
    var n = Math.sin(pitch * RAD);
    var low = -Infinity;
    SOLE.forEach(function (q) {
      low = Math.max(low, -q.x * n + q.y * c);
    });
    return low;
  }

  /* A standing figure that puts its weight on the foot that is ahead, `k` of the way: the hips go forwards
     over it, that leg straightens and its foot comes down flat, and the leg behind gives at the knee, its
     heel coming up as far as it has to. Neither foot moves from where it is. */
  function shiftWeight(pose, k) {
    if (k <= 0) return pose;
    var lead = pose.legs[0].ax > pose.legs[1].ax ? 0 : 1;
    var front = pose.legs[lead];
    var rear = pose.legs[1 - lead];
    var by = WEIGHT * k;
    var stood = -pose.y;
    var pitch = lerp(front.foot, 0, k);
    var straight = Math.sqrt(47.9 * 47.9 - (front.ax - WEIGHT) * (front.ax - WEIGHT)) + under(0);
    var high = lerp(stood, straight, k);
    // A foot that is not quite on the ground as he stands comes down as the weight goes over.
    var up = [stood - front.ay - under(front.foot), stood - rear.ay - under(rear.foot)];
    var legs = [];
    legs[lead] = legTo(front.ax - by, high - under(pitch) - up[0] * (1 - k), pitch);
    // The ball of the foot behind stays on its spot.
    var ball = rear.ax + SOLE[1].x * Math.cos(rear.foot * RAD) + SOLE[1].y * Math.sin(rear.foot * RAD);
    function at(p) {
      return { x: ball - (SOLE[1].x * Math.cos(p * RAD) + SOLE[1].y * Math.sin(p * RAD)) - by, y: high - under(p) - up[1] * (1 - k) };
    }
    // That leg is as long as it was to begin with, and gives at the knee as the weight leaves it.
    var was = Math.sqrt(rear.ax * rear.ax + rear.ay * rear.ay);
    var most = lerp(was, Math.min(was, 47.6), smooth(k / 0.7));
    var flat = at(rear.foot);
    var back = rear.foot;
    if (flat.x * flat.x + flat.y * flat.y > most * most) {
      var lo = -50;
      var hi = rear.foot;
      for (var i = 0; i < 16; i++) {
        back = (lo + hi) / 2;
        var q = at(back);
        if (q.x * q.x + q.y * q.y > most * most) hi = back;
        else lo = back;
      }
      flat = at(back);
    }
    legs[1 - lead] = legTo(flat.x, flat.y, back);
    pose.x += (Math.cos(pose.yaw * RAD) < 0 ? -1 : 1) * by;
    pose.y = -high;
    pose.legs = legs;
    pose.lean -= 0.9 * k;
    return pose;
  }

  /* What the man does with a moment to spare, `g` of the way into it. He reads the sentence: his hands go
     into his back pockets, and his head goes to the place he is reading, `rise` degrees up. Or he reads it
     with a hand at his chin; he shades his eyes and peers at whatever is over where the detective is; or he
     looks at his watch. (Either of them may also shift his weight on to the other foot, which is not done
     here: see `shiftWeight`.) */
  function gesture(pose, kind, g, rise) {
    if (g <= 0) return;
    var sh;
    var to;
    if (kind === "read") {
      pose.nod += rise * g;
      pose.lean -= 0.05 * rise * g;
      // The near hand is in a pocket already, and only has to change pockets; the other follows it.
      for (var j = 0; j < 2; j++) {
        pose.arms[j] = bent(pose.arms[j], SEAT, smooth((g - (j ? 0.12 : 0)) / 0.8), smooth((g - (j ? 0.2 : 0.08)) / 0.8));
      }
    } else if (kind === "ponder") {
      // The head goes up first, and the hand follows it.
      var head = smooth(g / 0.6);
      pose.nod += rise * head;
      pose.lean -= 0.05 * rise * head;
      sh = shoulder(0, pose.lean);
      to = onHead(pose.lean, pose.nod, CHIN);
      pose.arms[0] = bent(pose.arms[0], reach(sh.x, sh.y, to.x, to.y), smooth((g - 0.3) / 0.7), smooth((g - 0.2) / 0.7));
    } else if (kind === "peer") {
      pose.lean += 5 * g;
      pose.nod += 1.5 * g;
      sh = shoulder(0, pose.lean);
      to = onHead(pose.lean, pose.nod, BROW);
      pose.arms[0] = bent(pose.arms[0], reach(sh.x, sh.y, to.x, to.y), smooth((g - 0.15) / 0.85), smooth(g / 0.8));
    } else if (kind === "eye") {
      // He does not like the look of somebody: his arms fold, his weight goes back, his chin comes down, and
      // he looks.
      pose.arms[0] = bent(pose.arms[0], FOLDED[0], smooth(g / 0.85), smooth((g - 0.1) / 0.9));
      pose.arms[1] = bent(pose.arms[1], FOLDED[1], smooth((g - 0.1) / 0.85), smooth((g - 0.18) / 0.82));
      pose.lean -= 2.8 * g;
      pose.nod -= 4.5 * g;
    } else if (kind === "sky") {
      // Nothing to see here: his head goes back and he studies the weather, rocked back on his heels.
      pose.nod += 32 * g;
      pose.lean -= 4.6 * g;
    } else if (kind === "watch") {
      // The arm goes forwards to push the sleeve back, the wrist comes up across his chest, and
      // then the head goes down to it.
      var cuff = smooth(g / 0.36);
      var arm = bent(pose.arms[0], CUFF, cuff, cuff);
      pose.arms[0] = bent(arm, WATCH, smooth((g - 0.34) / 0.6), smooth((g - 0.26) / 0.56));
      var looks = smooth((g - 0.5) / 0.5);
      pose.nod -= 25 * looks;
      pose.lean += 2 * looks;
      pose.bare = smooth((g - 0.3) / 0.3);
    }
  }

  /* How a figure stands or goes at one moment. `row` is its walker's; `o` says the rest: where it is and which
     way it is turned (`x`, `yaw`), how far it has lowered itself (`down`, in units: the knees take it, once it
     stands), how far the hat is pulled down (`hide`, 0 to 1) and how much more the back leans (`lean`). */
  function poseOf(kind, row, o) {
    var rest = row[3];
    var g = o.gait || (kind === "detective" ? SNEAK : WALK);
    var sneaks = g === SNEAK;
    var coated = kind === "detective";
    var down = o.down || 0;
    var hide = o.hide || 0;
    var knees = down * rest;
    var bend = bendFor(knees) * (rest > 0.999 ? 1 : rest);
    var a0 = [row[4], row[5], row[6]];
    var a1 = [row[7], row[8], row[9]];
    var plain = bentLegs(a0, a1, 0);
    var legs = bend > 0.01 ? bentLegs(a0, a1, bend) : plain;
    var lean = lerp(sneaks ? 15 : coated ? 6.4 : 3.2, STOOP[kind], rest) + (o.lean || 0) + 3.6 * hide + 0.4 * down;
    return {
      x: o.x,
      y: row[1] + (legs === plain ? 0 : lowest(plain) - lowest(legs)),
      yaw: o.yaw,
      lean: lean,
      nod: (coated ? lerp(sneaks ? 2 : -3.6, -3, rest) : -0.5 * lean) - 21 * hide,
      legs: legs,
      arms: [carry(kind, g, row[2], false, rest), carry(kind, g, row[2], true, rest)],
      held: false,
      point: 0,
    };
  }

  /* A figure that is turning round where it stands, `u` of the way (0 to 1) from facing one way (`from`: 0 or
     180) to the other. Nobody turns like something on a turntable. The head goes first, the chest and the
     hips follow, and the feet stay where they are: each is lifted in its turn and set down facing the other
     way, first the one that is ahead and bears no weight, which takes the weight as it lands. So `pose`, how
     the figure stands before, becomes `after`, how it stands on the same feet facing the other way, with the
     other foot ahead. It turns towards the side its leading foot is on (`spin`), so its legs never cross. */
  function turnPose(pose, after, u, from, head0) {
    function part(a, b) {
      return smooth((u - a) / (b - a));
    }
    function yaw(k) {
      return from === 0 ? 180 * k : 180 * (1 - k);
    }
    var c0 = from === 0 ? 1 : -1;
    var lead = pose.legs[0].ax > pose.legs[1].ax ? 0 : 1;
    var spin = (lead ? -1 : 1) * c0;
    var spans = lead ? [TURN_STEPS[1], TURN_STEPS[0]] : TURN_STEPS;
    var hips = yaw(part(0.14, 0.88));
    var hs = spin * Math.sin(hips * RAD);
    // The hips go over the foot that is on the ground.
    var y = lerp(pose.y, after.y, part(0.2, 0.8));
    var sway = 0.4 * Math.sin(Math.PI * u) * lerp(c0 * pose.legs[1 - lead].ax, -c0 * after.legs[lead].ax, part(0.4, 0.6));
    var legs = [];
    var turned = [];
    for (var i = 0; i < 2; i++) {
      var k = part(spans[i][0], spans[i][1]);
      var air = Math.sin(Math.PI * clamp01((u - spans[i][0]) / (spans[i][1] - spans[i][0])));
      turned[i] = yaw(k);
      var fc = Math.cos(turned[i] * RAD);
      /* A foot on the ground keeps its leg as it stands: the leg only tips to the side as the hips go round
         above it. The foot in the air is brought round by its own leg, whose knee gives to lift it; by then
         the knee points at whoever is watching, or away, so that hardly shows. */
      var from0 = pose.legs[i];
      var to = after.legs[i];
      var leg = k <= 0 ? legAt(from0.thigh, from0.thigh - from0.shank, from0.foot) : k >= 1 ? legAt(to.thigh, to.thigh - to.shank, to.foot) : null;
      if (!leg) {
        var lift = TURN_LIFT * air * air;
        leg = legTo(lerp(from0.ax, to.ax, k), lerp(from0.ay, to.ay, k) + (y - lerp(pose.y, after.y, k)) * 0 - lift, -12 * air);
      }
      // Where the ankle is seen to be: from where it stood to where it will stand.
      var x = lerp(c0 * from0.ax, -c0 * to.ax, k);
      leg.side = x - (sway + hs * (i ? -HIPS : HIPS)) - fc * leg.ax;
      legs[i] = leg;
    }
    var late = part(0.1, 0.9);
    pose.x += sway;
    pose.y = y;
    pose.yaw = hips;
    pose.spin = spin;
    // A head that was already looking over its shoulder goes on from there.
    pose.turn = { head: yaw(Math.max(part(0, 0.52), head0 || 0)), chest: yaw(part(0.08, 0.76)), legs: turned };
    pose.legs = legs;
    pose.lean = lerp(pose.lean, after.lean, late);
    pose.nod = lerp(pose.nod, after.nod, late);
    pose.arms = [bent(pose.arms[0], after.arms[0], late, late), bent(pose.arms[1], after.arms[1], late, late)];
    return pose;
  }

  /* A figure that turns part of the way round and stands so, `k` of the way (0 to 1) from standing in profile
     (`from`: 0 or 180) to `st`, one of the stances above. The chest goes first and the hips follow; the foot
     that is ahead is set down anew, and then the other. `after` is how the figure would stand on the same
     feet facing the other way, as for `turnPose`, and `head` how far its head is turned from its chest, in
     degrees: further round is positive. */
  function aside(pose, after, k, st, from, head) {
    function yaw(p) {
      return from === 0 ? 180 * p : 180 * (1 - p);
    }
    var c0 = from === 0 ? 1 : -1;
    var lead = pose.legs[0].ax > pose.legs[1].ax ? 0 : 1;
    var spin = (lead ? -1 : 1) * c0;
    var chest = st.chest * smooth(k / 0.8);
    var hips = st.hips * smooth((k - 0.12) / 0.88);
    var hs = spin * Math.sin(yaw(hips) * RAD);
    var legs = [];
    var turned = [];
    for (var i = 0; i < 2; i++) {
      var far = st.legs[i === lead ? 0 : 1];
      var u = i === lead ? clamp01((k - 0.05) / 0.5) : clamp01((k - 0.45) / 0.5);
      var p = far * smooth(u);
      var air = Math.sin(Math.PI * u) * Math.min(1, far / 0.3);
      turned[i] = yaw(p);
      var from0 = pose.legs[i];
      var to = after.legs[i];
      var leg =
        p <= 0
          ? legAt(from0.thigh, from0.thigh - from0.shank, from0.foot)
          : legTo(lerp(from0.ax, to.ax, p), lerp(from0.ay, to.ay, p) - 0.6 * TURN_LIFT * air * air, lerp(from0.foot, to.foot, p) - 8 * air);
      leg.side = lerp(c0 * from0.ax, -c0 * to.ax, p) - hs * (i ? -HIPS : HIPS) - Math.cos(turned[i] * RAD) * leg.ax;
      legs[i] = leg;
    }
    pose.y = lerp(pose.y, after.y, hips);
    pose.yaw = yaw(hips);
    pose.spin = spin;
    pose.turn = { head: yaw(chest + head / 180), chest: yaw(chest), legs: turned };
    pose.legs = legs;
    pose.lean = lerp(pose.lean, after.lean, hips);
    pose.nod = lerp(pose.nod, after.nod, hips);
    pose.arms = [bent(pose.arms[0], after.arms[0], hips, hips), bent(pose.arms[1], after.arms[1], hips, hips)];
    return pose;
  }

  // A look over the shoulder, `k` of the way: the head goes round as far as a head does, and the shoulders
  // go part of the way with it. The feet stay as they are.
  function lookBack(pose, k) {
    var from = Math.cos(pose.yaw * RAD) < 0 ? 180 : 0;
    var chest = TWIST * smooth((k - 0.15) / 0.85);
    pose.turn = { head: from ? 180 - ROUND * k : ROUND * k, chest: from ? 180 - chest : chest, legs: [from, from] };
    pose.spin = pose.twist || 1;
    return pose;
  }

  /* The detective at the end of the sentence, `k` of the way (0 to 1) from standing there to spying over it:
     one foot up on a letter of the last line, a hand on the last letter of the line above, and his head over
     that letter. The foot that is ahead goes up, clear of the letters on its way; then the hips come
     forward, the back leans, the far hand reaches for the letter and the near one comes to rest on the knee
     (it is the one that takes the binoculars out). `o` says where things are, forwards of his hip as he
     stands and above the ground: `step` is the top of the letter under the middle of the raised foot, `hand`
     the top of the other letter where the hand is laid, `hip` where the hip comes to, `lean` how far the
     back leans and `heel` how far the foot behind him tips onto its toes. The sole comes to lie on the one
     and the palm on the other, exactly. */
  function leanOn(pose, k, o) {
    if (k <= 0) return pose;
    var up = pose.legs[0].ax > pose.legs[1].ax ? 0 : 1;
    var front = pose.legs[up];
    var rear = pose.legs[1 - up];
    var tall = -pose.y;
    var kf = smooth(k / 0.62);
    var kh = smooth((k - 0.22) / 0.7);
    var hipF = o.hip.f * kh;
    var hipH = lerp(tall, o.hip.h, kh);
    // The foot rises before it goes forwards, and comes down flat: the middle of its sole on the letter.
    var along = smooth((kf - 0.4) / 0.6);
    var ankleF = lerp(front.ax, o.step.f - SOLE_MID, along);
    var ankleH = lerp(tall - front.ay, o.step.h + SOLE[0].y, smooth(kf / 0.72)) + 5.5 * Math.sin(Math.PI * kf) * (1 - 0.5 * kf);
    var legs = [];
    legs[up] = legTo(ankleF - hipF, hipH - ankleH, 16 * Math.sin(Math.PI * kf) * (kf < 0.5 ? -0.6 : 1));
    // The other foot stays where it is, and its heel comes up a little as the weight goes forwards: the
    // ankle is as high as keeps the toe on the ground.
    var pitch = -(o.heel || 7) * kh;
    var toe = 0;
    SOLE.forEach(function (q) {
      toe = Math.max(toe, -q.x * Math.sin(pitch * RAD) + q.y * Math.cos(pitch * RAD));
    });
    legs[1 - up] = legTo(rear.ax - hipF + 1.2 * kh, hipH - toe, pitch);
    var lean = lerp(pose.lean, o.lean, kh);
    var far = shoulder(1, lean);
    var near = shoulder(0, lean);
    /* The far hand finds the letter. It comes out of its pocket and up and forwards, in a curve, to a place
       just above the letter and a little short of it; from there it is set down on it, and opens flat as it
       lands. Where the hand is at each moment is worked out from the hip, as the letter's place is, and the
       arm follows it. */
    var out = smooth((k - 0.48) / 0.37);
    var set = (k - 0.85) / 0.11;
    set = set <= 0 ? 0 : set >= 1 ? 1 : set * set * (3 - 2 * set);
    var hung = pose.arms[1];
    var from = {
      x: far.x + UPPER_ARM * Math.sin(hung.upper * RAD) + (FOREARM + GRIP) * Math.sin(hung.fore * RAD),
      y: far.y + UPPER_ARM * Math.cos(hung.upper * RAD) + (FOREARM + GRIP) * Math.cos(hung.fore * RAD),
    };
    var on = { x: o.hand.f - hipF, y: hipH - o.hand.h - PALM };
    var over = { x: on.x - HOVER.back, y: on.y - HOVER.up };
    var at = { x: lerp(from.x, over.x, out), y: lerp(from.y, over.y, out) - HOVER.arc * Math.sin(Math.PI * out) };
    pose.arms[1] = reach(far.x, far.y, lerp(at.x, on.x, set), lerp(at.y, on.y, set));
    pose.arms[0] = bent(pose.arms[0], reach(near.x, near.y, legs[up].kx + 2, legs[up].ky - 6), smooth((k - 0.5) / 0.5), smooth((k - 0.4) / 0.6));
    pose.x += (Math.cos(pose.yaw * RAD) < 0 ? -1 : 1) * hipF;
    pose.y = -hipH;
    pose.legs = legs;
    pose.lean = lean;
    // He watches his foot onto the letter, and looks up once it is there.
    pose.nod = lerp(pose.nod, o.nod || 0, kh) - 20 * Math.sin(Math.PI * smooth(k / 0.78)) * (1 - kh * 0.4);
    pose.open = kf;
    pose.prop = smooth((k - 0.89) / 0.08);
    return pose;
  }

  function shape(d, cls, parent) {
    var el = document.createElementNS(SVG, "path");
    el.setAttribute("d", d);
    el.setAttribute("class", cls);
    parent.appendChild(el);
    return el;
  }

  // A figure: its parts, from the far side to the near one. The binoculars are behind the body, so they come
  // into view as they leave it.
  function makeFigure(parent, kind) {
    var g = document.createElementNS(SVG, "g");
    parent.appendChild(g);
    var parts = {};
    function part(name, d, cls) {
      parts[name] = shape(d, cls || "scene-ink", g);
    }
    part("upper1", SHAPES.upper);
    part("fore1", SHAPES.wrist);
    part("hand1", SHAPES.hand);
    part("palm", SHAPES.palm);
    parts.palm.style.display = "none";
    part("thigh1", SHAPES.thigh);
    part("shank1", SHAPES.shank);
    part("shoe1", SHAPES.shoe);
    part("toe1", SHAPES.front.shoe);
    part("binoculars", SHAPES.binoculars, "scene-hot");
    part("torso", SHAPES[kind].torso);
    part("chest", SHAPES.front[kind].torso);
    part("head", SHAPES[kind].head);
    part("face", SHAPES.front[kind].head);
    part("thigh0", SHAPES.thigh);
    part("shank0", SHAPES.shank);
    part("shoe0", SHAPES.shoe);
    part("toe0", SHAPES.front.shoe);
    part("upper0", SHAPES.upper);
    part("fore0", SHAPES.fore);
    part("watch", SHAPES.watch);
    parts.watch.style.display = "none";
    return { kind: kind, group: g, parts: parts, hem: "", cut: "", coat: null };
  }

  /* Draws a figure in a pose: x and y of the hip, which way it is turned (`yaw`: 0 facing the right, 180 the
     left), how far the back leans and the head nods, the two legs, the two arms as { upper, fore }, and
     whether the binoculars are out (`held`) and where they point.

     While a figure turns round its parts do not turn together: `turn` then gives the head, the chest and each
     leg an angle of their own, and `spin` (1 or -1) says which way round it goes. A leg may also stand a
     little to one side of where its angles put it (`side`, at the ankle), and the front of the detective's
     coat may stay hanging while a knee comes up through it (`open`, 0 to 1). */
  function drawFigure(figure, pose) {
    var P = figure.parts;
    var spin = pose.spin || 1;
    function facing(yaw) {
      var c = Math.cos(yaw * RAD);
      var s = spin * Math.sin(yaw * RAD);
      if (Math.abs(s) < 0.02) {
        s = 0;
        c = c < 0 ? -1 : 1;
      }
      return { c: c, s: s, wide: c < 0 ? -1 : 1 };
    }
    function shoeAt(f) {
      return function () {
        return outline(solidOf("shoe"), function () {
          return f;
        });
      };
    }
    var hips = facing(pose.yaw);
    var chest = pose.turn ? facing(pose.turn.chest) : hips;
    var head = pose.turn ? facing(pose.turn.head) : hips;
    var cl = Math.cos(pose.lean * RAD);
    var sl = Math.sin(pose.lean * RAD);
    function xy(x, y) {
      return x.toFixed(2) + " " + y.toFixed(2);
    }
    function hide(el) {
      if (el.style.display !== "none") el.style.display = "none";
    }
    // A part drawn from the side, at an angle in the plane it faces along.
    function profile(el, x, y, angle, f) {
      if (el.style.display === "none") el.style.display = "";
      el.setAttribute("transform", "translate(" + xy(x, y) + ") scale(" + f.wide.toFixed(4) + " 1) rotate(" + (-angle).toFixed(2) + ")");
    }
    /* A part that is turned, as the solid it is: its outline goes into the element kept for it (`make` gives
       the outline, and `key` says when it has to be made again). A part that leans, nods or pitches is seen
       to tip less the further round it is: `angle` is how far it tips from the side, `c` the cosine of how
       far it is turned. */
    function round(el, key, make, x, y, angle, c) {
      if (el.outlineOf !== key) {
        el.outlineOf = key;
        el.setAttribute("d", make());
      }
      if (el.style.display === "none") el.style.display = "";
      var tip = angle ? Math.atan(c * Math.tan(angle * RAD)) / RAD : 0;
      el.setAttribute("transform", "translate(" + xy(x, y) + ")" + (tip ? " rotate(" + (-tip).toFixed(2) + ")" : ""));
    }
    // A limb is round, so it does not narrow as the figure turns: it only goes from one joint to the next,
    // wherever they are seen to be. `len` is how long it is.
    function span(el, x1, y1, x2, y2, len, f) {
      var dx = x2 - x1;
      var dy = y2 - y1;
      var t = "translate(" + xy(x1, y1) + ") rotate(" + ((-Math.atan2(dx, dy)) / RAD).toFixed(2) + ") scale(" + (f.c < 0 ? -1 : 1) + " " + (Math.sqrt(dx * dx + dy * dy) / len).toFixed(4) + ")";
      el.setAttribute("transform", t);
      return t;
    }

    // The trunk may be twisted: its hips turned one way and its shoulders further.
    var twisted = chest.s !== 0 || hips.s !== 0;
    var low = pose.yaw;
    var high = pose.turn ? pose.turn.chest : pose.yaw;
    function trunk(y) {
      var a = lerp(low, high, smooth((-2 - y) / 20)) * RAD;
      return { c: Math.cos(a), s: spin * Math.sin(a) };
    }
    var twist = low.toFixed(1) + " " + high.toFixed(1) + " " + spin;
    if (figure.kind === "detective") {
      var back = Math.min(-9.4, Math.min(pose.legs[0].kx, pose.legs[1].kx) - 5.6);
      var front = Math.max(8.8, Math.max(pose.legs[0].kx, pose.legs[1].kx) + 5.4);
      if (pose.open) front = lerp(front, Math.max(8.8, Math.min(pose.legs[0].kx, pose.legs[1].kx) + 5.4) + 2.5, pose.open);
      var hem = back.toFixed(1) + " " + front.toFixed(1) + " " + pose.lean.toFixed(1);
      if (twisted) {
        if (figure.cut !== hem) {
          figure.cut = hem;
          figure.coat = solid(coat(back, front, pose.lean), SHAPES.front.detective.torso, 0.9);
        }
        hide(P.torso);
        round(P.chest, hem + " " + twist, function () {
          return outline(figure.coat, trunk);
        }, pose.x, pose.y, 0, 1);
      } else {
        if (hem !== figure.hem) {
          figure.hem = hem;
          P.torso.setAttribute("d", coat(back, front, pose.lean));
        }
        hide(P.chest);
        profile(P.torso, pose.x, pose.y, 0, chest);
      }
    } else if (twisted) {
      hide(P.torso);
      round(P.chest, twist, function () {
        return outline(solidOf("man.torso"), trunk);
      }, pose.x, pose.y, -pose.lean, chest.c);
    } else {
      hide(P.chest);
      // The back leans the way the figure faces, so the trunk turns the other way from a limb that hangs.
      profile(P.torso, pose.x, pose.y, -pose.lean, chest);
    }
    var nx = pose.x + chest.c * (NECK.x * cl - NECK.y * sl);
    var ny = pose.y + NECK.x * sl + NECK.y * cl;
    if (head.s) {
      hide(P.head);
      round(P.face, head.c.toFixed(3) + " " + head.s.toFixed(3), function () {
        var d = outline(solidOf(figure.kind + ".head"), function () {
          return head;
        });
        return figure.kind === "detective" ? d + brim(head.c, head.s) : d;
      }, nx, ny, pose.nod, head.c);
    } else {
      hide(P.face);
      profile(P.head, nx, ny, pose.nod, head);
    }
    for (var i = 0; i < 2; i++) {
      var leg = pose.legs[i];
      var f = pose.turn ? facing(pose.turn.legs[i]) : hips;
      var side = leg.side || 0;
      var jx = pose.x + hips.s * (i ? -HIPS : HIPS);
      var kx = jx + f.c * leg.kx + side / 2;
      var ax = jx + f.c * leg.ax + side;
      span(P["thigh" + i], jx, pose.y, kx, pose.y + leg.ky, THIGH_LEN, f);
      span(P["shank" + i], kx, pose.y + leg.ky, ax, pose.y + leg.ay, SHANK_LEN, f);
      if (f.s) {
        hide(P["shoe" + i]);
        round(P["toe" + i], f.c.toFixed(3) + " " + f.s.toFixed(3), shoeAt(f), ax, pose.y + leg.ay, leg.foot, f.c);
      } else {
        hide(P["toe" + i]);
        profile(P["shoe" + i], ax, pose.y + leg.ay, leg.foot, f);
      }
    }
    var hand = null;
    for (var j = 0; j < 2; j++) {
      var arm = pose.arms[j];
      var sh = shoulder(j, pose.lean);
      var sx = pose.x + chest.c * sh.x + chest.s * (j ? -SHOULDERS : SHOULDERS);
      var sy = pose.y + sh.y;
      // An arm that points partly at whoever is watching is seen shorter (`ul`, `fl`), from the side.
      var ul = arm.ul === undefined ? 1 : arm.ul;
      var fl = arm.fl === undefined ? 1 : arm.fl;
      var ex = ul * UPPER_ARM * Math.sin(arm.upper * RAD);
      var ey = ul * UPPER_ARM * Math.cos(arm.upper * RAD);
      var hx = ex + fl * FOREARM * Math.sin(arm.fore * RAD);
      var hy = ey + fl * FOREARM * Math.cos(arm.fore * RAD);
      // Seen from anywhere but the side, an elbow and a hand are a little out from the body, or in from it.
      var away = chest.s * (j ? -1 : 1);
      var elbow = sx + chest.c * ex + away * (arm.ez === undefined ? ELBOW_OUT : arm.ez);
      var wrist = sx + chest.c * hx + away * (arm.hz === undefined ? HAND_OUT : arm.hz);
      span(P["upper" + j], sx, sy, elbow, sy + ey, UPPER_ARM, chest);
      var along = span(P["fore" + j], elbow, sy + ey, wrist, sy + hy, FOREARM, chest);
      if (!j) {
        hand = { x: sh.x + ex + (FOREARM + GRIP) * Math.sin(arm.fore * RAD), y: sh.y + ey + (FOREARM + GRIP) * Math.cos(arm.fore * RAD) };
        // His watch comes out of his sleeve.
        var bare = pose.bare || 0;
        if (bare > 0.02) {
          P.watch.style.display = "";
          P.watch.setAttribute("transform", bare > 0.98 ? along : along + " translate(0 12.7) scale(" + bare.toFixed(3) + ") translate(0 -12.7)");
        } else if (P.watch.style.display !== "none") P.watch.style.display = "none";
      } else {
        // The far hand is at the end of its forearm, and draws back into the wrist as it is laid on something.
        var open = 1 - clamp01(pose.prop || 0);
        P.hand1.style.display = open > 0.02 ? "" : "none";
        if (open > 0.02) P.hand1.setAttribute("transform", open > 0.98 ? along : along + " translate(0 " + FOREARM + ") scale(" + open.toFixed(3) + ") translate(0 " + -FOREARM + ")");
      }
      if (j && pose.prop > 0.02) {
        // Laid on something it is flat, its underside PALM below the middle of the hand.
        P.palm.style.display = "";
        P.palm.setAttribute(
          "transform",
          "translate(" +
            xy(sx + chest.c * (ex + (FOREARM + GRIP) * Math.sin(arm.fore * RAD)), sy + ey + (FOREARM + GRIP) * Math.cos(arm.fore * RAD) + PALM) +
            ") scale(" + (chest.wide * pose.prop).toFixed(3) + " " + pose.prop.toFixed(3) + ")"
        );
      } else if (j && P.palm.style.display !== "none") P.palm.style.display = "none";
    }
    // The binoculars, in the near hand, whichever way they point.
    if (!pose.held || chest.s) {
      if (P.binoculars.style.display !== "none") P.binoculars.style.display = "none";
    } else {
      var b = pose.point * RAD;
      P.binoculars.style.display = "";
      profile(
        P.binoculars,
        pose.x + chest.c * (hand.x - (HOLD.x * Math.cos(b) + HOLD.y * Math.sin(b))),
        pose.y + hand.y - (-HOLD.x * Math.sin(b) + HOLD.y * Math.cos(b)),
        pose.point,
        chest
      );
    }
  }

  /* A value that moves to wherever it is sent along the profile of a movement that starts and ends at rest,
     and can be sent somewhere else while it is on its way: it leaves at the speed it had. */
  function mover(value) {
    var from = value;
    var by = 0;
    var vel = 0;
    var at = 0;
    var len = 1;
    var to = value;
    function read(now, slope) {
      var u = clamp01((now - at) / len);
      var c3 = 10 * by - 6 * vel;
      var c4 = -15 * by + 8 * vel;
      var c5 = 6 * by - 3 * vel;
      if (slope) return u >= 1 ? 0 : (vel + 3 * c3 * u * u + 4 * c4 * u * u * u + 5 * c5 * u * u * u * u) / len;
      return from + vel * u + c3 * u * u * u + c4 * u * u * u * u + c5 * u * u * u * u * u;
    }
    return {
      at: function (now) {
        return read(now, false);
      },
      send: function (target, now, time) {
        if (target === to) return;
        var here = read(now, false);
        var speed = read(now, true);
        from = here;
        by = target - here;
        vel = speed * time;
        at = now;
        len = time;
        to = target;
      },
      set: function (target) {
        from = to = target;
        by = vel = 0;
      },
      to: function () {
        return to;
      },
      busy: function (now) {
        return now - at < len && (by !== 0 || vel !== 0);
      },
    };
  }

  var TALL = 114; // how many units of its height the scene shows: 110 above the ground and 4 below
  var NOTICE = 260; // how long the detective takes to notice that he is being looked at
  var RELAX = 620; // and to trust that he is not
  var FROZEN = 1300; // how long he stays in the middle of a step before he puts the foot down
  var SCURRY = 1.5; // how much faster than stealing along he goes when he has ground to cover
  var WARY = 5; // how far he lowers himself to look through the binoculars in the open, in units
  var STEALS = 2; // how many steps from the end of the sentence he keeps, until he goes up to it
  // How a letter he leans on gives: how fast it answers, in radians a second, how soon it settles under his weight,
  // and how soon on its way back (it dips past where it comes to rest, and comes back without a shake).
  var GIVE = { stiff: 21, damp: 0.4, back: 0.92 };
  var LEAN_IN = 1250; // how long it takes him to get a foot up and lean in, in milliseconds
  var LEAN_OUT = 900; // and to stand back
  var OVER = 5; // how far above the letter he looks over his eyes are then, in units
  var LOOK = 2600; // the least a look through the binoculars lasts, once somebody has been pointed at
  var TOUR_GAP = 1200; // between the detective putting them away and the man taking them out, when they show it
  var GIVE_UP = 10000; // how long he has to get them to his eyes before he is let off it
  var NEAR = 125; // how near the visitor's pointer has to come for one of them to notice it, in units
  var BORED = 2400; // how long it has to rest before he stops minding it
  var WARY_LOOK = 1100; // how long the detective looks at it before he keeps his face out of its way
  var STIR = 2; // how far it has to move to have moved at all, in units
  var OVERHEAD = [58, 132]; // between these bearings, in degrees from straight ahead, his head goes round from looking ahead to looking behind
  var REACT = 130; // how long it takes him to look at what he has noticed, in milliseconds
  var HEAD = 95; // how quickly a head follows what it watches: the time its spring takes, in milliseconds
  var TRAIL = 150; // how far behind a name follows, in milliseconds

  /* The bird the man looks at. It flies in to wherever it is sent, lands there and stays, and leaves the way it
     came. It steers: it has a place and a speed, and it turns its speed towards where it is going by no more
     than it can at a time, so its path is a curve whatever happens on the way. Until the place is ready to
     be landed on it circles above it. The last of the way down is not steered but laid out: one curve from
     where it is, at the speed it has, to its feet on the place, coming down onto it from a little above and
     slowing all the way, so that it neither overshoots nor has to be put there. Positions are in the units
     of the scene; the bird faces the way it flies. */
  function makeBird(svg) {
    var g = document.createElementNS(SVG, "g");
    g.style.display = "none";
    svg.appendChild(g);
    var tail = shape("M-3.2,-0.6 L-9.8,-2.2 L-10.2,0.2 L-3.4,1.4 Z", "scene-ink", g);
    shape("M-4.8,0.1 C-4.6,-2.5 0.6,-3.5 3.6,-2.1 C5.3,-1.2 5.3,1.1 3.4,2 C0.6,3.3 -4.4,2.5 -4.8,0.1 Z", "scene-ink", g);
    shape("M4.7,-4.5 A2.2,2.2 0 1 1 4.69,-4.5 Z M6.5,-3 L9.4,-2 L6.5,-1.3 Z", "scene-ink", g);
    var wing = shape("M1.8,-1 C-0.2,-5.4 -3.4,-8.8 -7.8,-10 C-6.8,-6.2 -5,-2.6 -2.6,0 Z", "scene-ink", g);
    var legs = shape("M-0.7,2 L-1,4.6 M1.2,2.1 L1.1,4.6", "scene-leg", g);
    var FEET = 4.6; // from the middle of the body down to the feet
    var st = "away"; // or "fly", "perch", "leave"
    var x = 0;
    var y = 0;
    var vx = 0;
    var vy = 0;
    var to = null; // where it is sent
    var ready = false; // whether it can land there yet
    var land = null; // the last of the way down: a curve { p0, c1, c2, p1 }, how far along it (t) and how long (T)
    var fold = mover(0); // its wings, as they close after it has landed
    var home = { x: -60, y: -170 }; // where it comes from, and goes back to
    var face = mover(1);
    var flap = 0;
    var amp = 0;
    var pitch = 0;
    var clock = 0;
    var flick = mover(0);
    var hop = mover(0);
    var nextIdle = 0;

    function draw(now) {
      var f = face.at(now);
      if (Math.abs(f) < 0.05) f = f < 0 ? -0.05 : 0.05;
      g.setAttribute(
        "transform",
        "translate(" + x.toFixed(2) + " " + (y - 1.5 * Math.sin(Math.PI * hop.at(now))).toFixed(2) + ") scale(" + f.toFixed(3) + " 1) rotate(" + pitch.toFixed(1) + ")"
      );
      var flying = st !== "perch";
      var open = flying ? 1 : fold.at(now);
      wing.style.display = open > 0.03 ? "" : "none";
      if (open > 0.03) wing.setAttribute("transform", "translate(0.4 -0.8) scale(1 " + ((0.12 + 0.88 * Math.sin(flap) * amp + 0.25 * (1 - amp)) * open).toFixed(3) + ")");
      tail.setAttribute("transform", "rotate(" + (-24 * Math.sin(Math.PI * flick.at(now))).toFixed(1) + " -3.3 0.4)");
      legs.style.display = flying && !(ready && to && Math.abs(x - to.x) + Math.abs(y + FEET - to.y) < 9) ? "none" : "";
    }

    // Turns the speed towards `tx`, `ty`: as fast as `top` on the way, and slowing so as to arrive.
    function steer(tx, ty, top, arrive, h) {
      var dx = tx - x;
      var dy = ty - y;
      var d = Math.sqrt(dx * dx + dy * dy) || 1e-6;
      var want = arrive ? Math.min(top, Math.sqrt(2 * 150 * d) + 2) : top;
      var ax = ((dx / d) * want - vx) * 5;
      var ay = ((dy / d) * want - vy) * 5;
      var a = Math.sqrt(ax * ax + ay * ay);
      var most = 240;
      if (a > most) {
        ax *= most / a;
        ay *= most / a;
      }
      vx += ax * h;
      vy += ay * h;
      x += vx * h;
      y += vy * h;
      return { d: d, push: Math.min(1, a / most) };
    }

    return {
      // Sends it to a place: `point` is where its feet go, `can` whether it may land there yet.
      send: function (point, can, from) {
        if (from) home = from;
        // What it was coming down onto has moved, or cannot be landed on after all: it flies on.
        if (land && (!point || !can || Math.abs(point.x - land.p1.x) + Math.abs(point.y - FEET - land.p1.y) > 0.3)) land = null;
        to = point;
        ready = !!can;
        if (!point) return;
        if (st === "away" || st === "leave") {
          if (st === "away") {
            x = home.x;
            y = home.y;
            vx = 70;
            vy = 6;
            face.set(1);
            g.style.display = "";
          }
          st = "fly";
        } else if (st === "perch" && (!ready || Math.abs(x - point.x) + Math.abs(y + FEET - point.y) > 0.6)) {
          // What it sat on has gone, or is somewhere else: up it goes.
          st = "fly";
          vy = -34;
          vx = 8 * (face.to() || 1);
        }
      },
      leave: function () {
        to = null;
        land = null;
        if (st === "fly") st = "leave";
        else if (st === "perch") {
          st = "leave";
          vy = -36;
          vx = -6;
        }
      },
      // Puts it where it was sent, or away, at once.
      place: function (now) {
        if (!to) {
          st = "away";
          g.style.display = "none";
          return;
        }
        st = "perch";
        land = null;
        fold.set(0);
        x = to.x;
        y = to.y - FEET;
        vx = vy = 0;
        pitch = -8;
        face.set(1);
        g.style.display = "";
        draw(now);
      },
      at: function () {
        return st === "away" ? null : { x: x, y: y };
      },
      landed: function () {
        return st === "perch";
      },
      // Moves it on by `dt` milliseconds. Returns how long until it has something to do: 0 while it flies.
      step: function (dt, now) {
        if (st === "away") return Infinity;
        var busy = face.busy(now) || flick.busy(now) || hop.busy(now) || fold.busy(now);
        if (st === "perch") {
          pitch += (-8 - pitch) * Math.min(1, dt / 90);
          if (!nextIdle) nextIdle = now + among(1300, 3400);
          if (now >= nextIdle) {
            nextIdle = 0;
            var roll = Math.random();
            if (roll < 0.5) flick.set(0), flick.send(1, now, 300);
            else if (roll < 0.8) face.send(-face.to(), now, 170);
            else hop.set(0), hop.send(1, now, 210);
            busy = true;
          }
          draw(now);
          return busy || Math.abs(pitch + 8) > 0.3 ? 0 : Math.max(0, nextIdle - now);
        }
        var left = dt;
        while (left > 0) {
          var h = Math.min(left, 8) / 1000;
          left -= 8;
          clock += h;
          var push = 0;
          var flare = false;
          if (st === "fly" && ready && !land) {
            // Near enough, and the way down is laid out.
            var px = to.x - x;
            var py = to.y - FEET - y;
            var far = Math.sqrt(px * px + py * py);
            if (far < 50) {
              var T = Math.max(0.55, Math.min(1.15, far / 52));
              var dir = Math.abs(px) > 5 ? (px < 0 ? -1 : 1) : face.to() || 1;
              land = {
                p0: { x: x, y: y },
                c1: { x: x + (vx * T) / 3, y: y + (vy * T) / 3 },
                c2: { x: to.x - dir * 2.6, y: to.y - FEET - 5 },
                p1: { x: to.x, y: to.y - FEET },
                t: 0,
                T: T,
              };
              face.send(dir, now, 170);
            }
          }
          if (land) {
            land.t += h;
            var u = Math.min(1, land.t / land.T);
            var w = 1 - u;
            var nx = w * w * w * land.p0.x + 3 * w * w * u * land.c1.x + 3 * w * u * u * land.c2.x + u * u * u * land.p1.x;
            var ny = w * w * w * land.p0.y + 3 * w * w * u * land.c1.y + 3 * w * u * u * land.c2.y + u * u * u * land.p1.y;
            vx = (nx - x) / h;
            vy = (ny - y) / h;
            x = nx;
            y = ny;
            // It flares before it touches: up on its tail, wings wide and quick.
            flare = u > 0.4;
            if (u >= 1) {
              st = "perch";
              land = null;
              vx = vy = 0;
              nextIdle = 0;
              // The wings close, and the tail gives a flick as it settles.
              fold.set(1);
              fold.send(0, now, 240);
              flick.set(0);
              flick.send(1, now, 320);
              break;
            }
          } else if (st === "leave") push = steer(home.x, home.y, 96, false, h).push;
          else if (ready) push = steer(to.x, to.y - FEET - 7, 92, true, h).push;
          else {
            // Round and round above it, until it can come down.
            var cx = to.x + 26 * Math.cos(1.5 * clock);
            var cy = to.y - 26 + 5 * Math.sin(3 * clock);
            push = steer(cx, cy, Math.max(30, Math.min(92, 3 * Math.sqrt((cx - x) * (cx - x) + (cy - y) * (cy - y)))), false, h).push;
          }
          flap += h * 2 * Math.PI * (flare ? 10 : 7.2);
          var hard = flare || vy < -6 || push > 0.5 ? 1 : 0.4;
          amp += (hard - amp) * Math.min(1, h / 0.12);
          var tilt = flare ? -24 : Math.max(-26, Math.min(26, (Math.atan2(vy, Math.abs(vx) + 12) / RAD) * 0.7));
          pitch += (tilt - pitch) * Math.min(1, h / 0.1);
          if (!land && Math.abs(vx) > 9) face.send(vx < 0 ? -1 : 1, now, 170);
          if (st === "leave" && Math.abs(x - home.x) + Math.abs(y - home.y) < 6) {
            st = "away";
            g.style.display = "none";
            return Infinity;
          }
        }
        draw(now);
        return 0;
      },
    };
  }

  /* The scene: the man and the detective, and what they do. `svg` is drawn in, `buttons` are the two that
     follow them about (a: the detective, b: the man), `landed` is called as each of them gets there, and
     `took` when the binoculars change hands.

     Each has something he is about. The man strolls: towards the sentence, where he stops and reads it, and
     away again, where he may look at his watch. The detective wants to watch him without being seen: he
     keeps his distance, creeps a step nearer or a step back, and stops dead when the man turns.

     Whoever a visitor points at takes out the binoculars, and what follows is played to its end even if the
     pointer has gone by then: both of them move, so neither stays under it. The detective looks at the man.
     Where the sentence stands between them he first steals up to the far end of it, puts a foot up on the
     last letter of the last line and a hand on the last letter of the line above, and looks over that
     letter; when he has had his look he stands back and steals off again. He touches the letters at no
     other time. The man looks at a bird, which flies in for him to look at.

     Few visitors point at them before they click, so the two show it once, unasked: the first time the man
     turns his back on the detective, the detective has a turn with the binoculars as if he had been pointed
     at, and when he has put them away, the man has his. Pointing at either of them, or choosing, ends it.

     Positions are in the units of a figure, from the left edge of the picture; the picture is as wide as its
     element, and the two may go beyond it as far as the edges of the window. */
  function makeCast(svg, buttons, landed, took) {
    function person(kind, button, g) {
      return {
        kind: kind,
        button: button,
        figure: makeFigure(svg, kind),
        gait: g,
        walker: makeWalker(g),
        walking: false,
        from: 0,
        x0: 0,
        dir: 1,
        x: 0,
        lx: null, // where his name is
        heading: kind === "man" ? 0 : 180,
        yaw: mover(kind === "man" ? 0 : 180),
        up: mover(0), // how far out the binoculars are
        g: mover(0), // how far into a gesture
        weight: mover(0), // how far his weight is on the foot that is ahead
        gesture: "",
        until: 0, // when the gesture is let go
        hide: mover(0), // the detective, under the brim of his hat
        lean: mover(0),
        down: mover(0), // how far he has lowered himself
        spy: mover(0), // the detective: how far he has leant in over the end of the sentence
        feint: mover(0), // and how far his binoculars have gone up to the sky, for the man to see
        gaze: 0, // how far his head is raised to what has his attention, in degrees
        gazeTo: 0, // where that is going
        gazeV: 0, // and how fast, in degrees a millisecond
        looking: false, // while it moves
        aside: null, // while he stands part of the way round: { looks, i, at, end, phase, keep, kept }
        out: mover(0), // how far out of his profile he has turned to stand so
        through: mover(0), // and how far on from there to facing whoever is watching, on his way round
        face: 0, // how far his head is turned from his chest then, in degrees: further round is positive
        faceTo: 0,
        faceV: 0,
        round: 0, // how far it is turned to look behind him, 0 to 1
        roundTo: 0,
        roundV: 0,
        glanceUntil: 0, // a look over his shoulder lasts until then
        act: "", // the detective: what he is making a show of doing while the man looks at him
        minds: null, // the pointer, while he minds it
        mindAt: 0, // since when
        behindAt: 0, // since when it has been behind him
        aim: 0, // where the binoculars point
        scale: 1, // how much longer or shorter than a gait's his steps are, to end where they are meant to
        queue: [],
        freeAt: 0,
        nextAt: 0,
        on: false,
        turning: null, // while he turns round: { from, at, time }
        half: 20, // half the width of its button, in units
        lo: 0, // his ground: from here
        hi: 0, // to here
        home: 0, // where he comes to stand
        shown: false,
        reach: 0, // how far his button reaches beyond its own width, in pixels
        named: false, // his name is under him
        stale: true,
      };
    }
    var man = person("man", buttons.b, WALK);
    var detective = person("detective", buttons.a, SNEAK);
    detective.walkers = [detective.walker, makeWalker(WALK)];
    var both = [man, detective];
    both.forEach(function (a) {
      a.figure.group.style.display = "none";
    });
    var bird = makeBird(svg);

    var unit = 1; // pixels to a unit
    var wide = 600;
    var edge = [-40, 640]; // the edges of the window
    var sight = { x: 300, y: -EYES }; // what the man reads: the first line of the sentence
    var lines = null; // and every line of it, as { x0, x1, y }, while it is there to be read
    var readAt = 0; // since when he has been reading it
    var readFor = 1; // and for how long he will
    var cover = null; // the end of the sentence, while the detective can spy from it: { spot, way, steps }
    var nook = null; // and the letters he uses there: { step: { x, h }, hand: { x, h }, hip, lean }
    /* Those two letters give under him: under the foot as his weight comes on to it, under the hand as he leans
       on it. `sunk` is how far each is pressed (0 not at all, 1 by his weight, and for a moment further as the
       weight comes on), with how fast that is changing; the page moves the letters (`press`) and says how far
       the two places he touches have moved, in pixels (`moved`). */
    var press = null;
    var sunk = { hand: 0, handV: 0, foot: 0, footV: 0, sent: "" };
    var moved = { hand: { x: 0, y: 0 }, foot: { x: 0, y: 0 } };
    function sink(key, to, dt) {
      // A spring that is not quite damped: the letter dips past where it comes to rest.
      var left = Math.min(dt, 64);
      while (left > 0) {
        var h = Math.min(left, 6) / 1000;
        left -= 6;
        var damp = to < sunk[key] ? GIVE.back : GIVE.damp;
        sunk[key + "V"] += (GIVE.stiff * GIVE.stiff * (to - sunk[key]) - 2 * damp * GIVE.stiff * sunk[key + "V"]) * h;
        sunk[key] += sunk[key + "V"] * h;
      }
      if (Math.abs(to - sunk[key]) < 0.0015 && Math.abs(sunk[key + "V"]) < 0.02) {
        sunk[key] = to;
        sunk[key + "V"] = 0;
        return false;
      }
      return true;
    }
    var out = 0; // how far right he has to be to be clear of the figure
    var gate = null; // and for the first Merge to go ahead
    var keep = null; // where the question is: no name goes there
    var perch = null; // where the bird lands
    var perchReady = false;
    var state = "off"; // "in" once they have been told to come on
    var wanted = null; // whom the page points at, or has chosen
    var holder = null; // who has the binoculars
    var heldAt = 0; // since when
    var lookAt = 0; // and since when he has been looking through them (0: not yet)
    var felt = false; // the man has felt that he is looked at, this time
    var feelAfter = 0; // how long a look through them it takes
    var mouse = null; // the visitor's pointer: where it is, in units, and when it last moved
    var calm = false; // a reading has been chosen
    var seen = true; // the scene is in the window
    var before = 0;
    var watched = false;
    var turnedAt = 0;
    var alert = false;
    var frozenAt = 0;
    var last = 0; // which way the man strolled last
    var strolls = 0; // how many times he has set off by himself
    var wary = 0; // until when the man has his doubts about the detective
    var tour = 0; // the two showing what pointing at them does: 0 not yet, 1 the detective, 2 the man, 3 over
    var tourAt = 0; // when the detective put the binoculars away

    // Hands the binoculars to one of them, or to nobody, and says so.
    function give(a, now) {
      if (holder === a) return;
      // Somebody who has been looked at through binoculars has his doubts for a while afterwards.
      if (holder === detective && lookAt) wary = now + among(7000, 13000);
      holder = a;
      heldAt = now;
      lookAt = 0;
      // Not every look is felt.
      felt = Math.random() < 0.25;
      feelAfter = among(900, 2200);
      // Before he steals up to the letters he looks behind him.
      if (a === detective && cover && a.on && !near(a, cover.spot)) a.glanceUntil = now + 620;
      if (took) took(a === detective ? "a" : a === man ? "b" : null);
    }

    // Whether his weight is on one foot, or on its way there or back: he stands square before he turns or
    // sets off.
    function shifted(a, now) {
      return a.weight.to() !== 0 || a.weight.busy(now);
    }

    function free(a, now) {
      return (
        a.walker.still() &&
        !a.yaw.busy(now) &&
        !a.aside &&
        !a.gesture &&
        !shifted(a, now) &&
        !a.up.busy(now) &&
        a.up.to() === 0 &&
        !a.spy.busy(now) &&
        now >= a.glanceUntil &&
        Math.abs(a.round - a.roundTo) < 0.03
      );
    }

    function todo(a, wait, run) {
      a.queue.push({ wait: wait, run: run });
    }

    // The gait someone goes by, one way (`dir`: 1 to the right) or the other. The detective steals along only
    // when he is closing in on the man; going the other way he just walks.
    function gaitOf(a, dir) {
      return a.walkers ? (dir < 0 ? SNEAK : WALK) : a.gait;
    }

    // So many half-strides the way he faces, at a gait's own rate or faster. With `to`, they end exactly
    // there: the steps are a little longer or shorter for it.
    function go(a, half, tempo, to) {
      if (half < 1 || !a.walker.still()) return;
      a.dir = a.heading === 180 ? -1 : 1;
      var g = gaitOf(a, a.dir);
      if (g !== a.gait) {
        var w = a.walkers[g === SNEAK ? 0 : 1];
        w.like(a.walker);
        a.walker = w;
        a.gait = g;
      }
      var gone = to === undefined ? 0 : Math.abs(to - a.x);
      if (to !== undefined && a.walkers && g !== SNEAK) {
        // The way was counted in the steps he steals along by: he takes as many plain ones as come nearest to it.
        half = 1;
        while (half < 12 && Math.abs(far(g, half + 1) - gone) < Math.abs(far(g, half) - gone)) half++;
      }
      a.from = a.x;
      a.x0 = a.walker.x();
      a.scale = to === undefined ? 1 : Math.max(0.6, Math.min(1.4, gone / far(g, half)));
      a.walking = true;
      a.walker.go(half, tempo);
    }

    function face(a, heading, now, time) {
      if (a.heading === heading) return;
      // If he is looking over his shoulder, his head is most of the way round already.
      a.turning = { from: a.heading, at: now, time: time || TURN, head: (a.round * ROUND) / 180 };
      a.round = a.roundTo = a.roundV = 0;
      a.glanceUntil = 0;
      a.heading = heading;
      a.yaw.send(heading, now, time || TURN);
    }

    function begin(a, kind, hold, now) {
      var time = kind === "ponder" ? 900 : kind === "peer" ? 560 : kind === "shift" ? 760 : kind === "read" || kind === "eye" ? 620 : kind === "sky" ? 520 : 460;
      a.gesture = kind;
      a.g.send(1, now, time);
      a.until = now + time + hold;
      if (kind === "read") {
        readAt = now + time * 0.6;
        readFor = Math.max(600, hold + time * 0.2);
      }
    }

    // He is wanted for something else: whatever he was in the middle of is let go.
    function rouse(a, now) {
      a.queue.length = 0;
      a.act = "";
      a.until = Math.min(a.until, now);
      turnIn(a, now, 380);
    }

    // Where in the sentence the man has got to, reading it: along each line in its turn.
    function place(now) {
      if (!lines || !lines.length || man.gesture !== "read") return null;
      var k = clamp01((now - readAt) / readFor) * lines.length;
      var i = Math.min(lines.length - 1, Math.floor(k));
      var along = smooth(Math.min(1, (k - i) / 0.84));
      return { x: lerp(lines[i].x0, lines[i].x1, along), y: lines[i].y };
    }

    /* Nobody turns only ever right round. He turns part of the way, to whoever is watching, and stands so while
       he looks about him: `looks` is a list of { head, nod, for }, how far his head is turned from his chest
       (further round is positive, in degrees), how far it is raised, and for how long. Then he turns back; or,
       if `end` is the other way, on round to it. While `keep` holds he stays as he is, his head at `kept`. */
    function turnOut(a, looks, end, now, keep, kept) {
      a.aside = { looks: looks, i: -1, at: 0, end: end === undefined ? a.heading : end, phase: "out", keep: keep || null, kept: kept || 0 };
      a.through.set(0);
      a.out.send(1, now, TURN * 0.6);
      // His head is on its way before the rest of him.
      a.faceTo = keep ? kept : looks.length ? looks[0].head : 0;
    }

    // Back into profile: in `time`, if he is needed at once.
    function turnIn(a, now, time) {
      var s = a.aside;
      if (!s || s.phase === "in" || s.phase === "on") return;
      if (s.end !== a.heading && s.phase === "stay" && !time) {
        // He goes on round: first until he faces whoever is watching squarely, looking where he is going.
        s.phase = "on";
        a.through.send(1, now, TURN * 0.34);
        a.faceTo = 64;
        return;
      }
      s.phase = "in";
      a.faceTo = 0;
      a.out.send(0, now, time || TURN * 0.56);
    }

    // The man looks about him: where he is going, perhaps back at what he is leaving, and where he is going
    // again.
    function lookAbout(a, end, now) {
      var on = end !== a.heading;
      var looks = [{ head: 76, nod: among(-3, 8), for: among(520, 1100) }];
      if (Math.random() < (on ? 0.45 : 0.8)) looks.push({ head: -58, nod: among(0, 9), for: among(620, 1300) });
      if (on || Math.random() < 0.35) looks.push({ head: 70, nod: 0, for: among(260, 520) });
      turnOut(a, looks, end, now);
    }

    // The detective half turns his back on the man, and watches him over his shoulder; and looks behind him.
    function lurk(now) {
      var looks = [{ head: -60, for: among(900, 1700) }];
      if (Math.random() < 0.7) looks.push({ head: 76, for: among(480, 900) }, { head: -60, for: among(700, 1500) });
      turnOut(detective, looks, 180, now);
    }

    function show(a) {
      if (a.shown) return;
      a.shown = true;
      a.figure.group.style.display = "";
    }

    // How many steps one way (1 to the right, -1 to the left), up to `most`, keep it inside its own ground.
    function room(a, dir, most) {
      var n = 0;
      for (var k = 1; k <= most; k++) {
        var x = a.x + dir * far(gaitOf(a, dir), k);
        if (x >= a.lo - 0.5 && x <= a.hi + 0.5) n = k;
      }
      return n;
    }

    function near(a, x) {
      return Math.abs(a.x - x) < 1.5;
    }

    /* What the man does next: a stroll, in phrases. Towards the sentence, a stop, and he reads it; then away
       from it, a stop, and perhaps a look at his watch. Where he has room both ways he mostly goes on the
       way he was going. */
    /* The man has his doubts about the one over there. He turns to him, folds his arms and looks; then he lets
       it go, and with his back turned looks round once more. */
    function eye(now) {
      if (man.heading !== 0) face(man, 0, now, 700);
      todo(man, among(150, 360), function (t) {
        begin(man, "eye", among(1900, 2900), t);
      });
      if (room(man, -1, 1) && Math.random() < 0.7) {
        todo(man, among(260, 520), function (t) {
          last = -1;
          face(man, 180, t);
        });
        todo(man, among(120, 300), function () {
          go(man, 1);
        });
        todo(man, among(240, 520), function (t) {
          man.glanceUntil = t + among(1000, 1500);
        });
      }
    }

    function stroll(now) {
      // He came on towards the sentence, reading it: the first thing he does by himself is go away from it,
      // which is when the detective first has his back to look at.
      var first = !strolls++;
      if (!first && detective.on && !calm && Math.random() < (now < wary ? 0.6 : 0.1)) {
        wary = 0;
        return eye(now);
      }
      var right = room(man, 1, 3);
      var left = room(man, -1, 3);
      if (first && !left && man.heading === 0) {
        // With no room to go that way he only turns his back on it, and has a look at the time.
        last = -1;
        face(man, 180, now);
        todo(man, among(300, 700), function (t) {
          begin(man, "watch", among(1000, 1600), t);
        });
        return;
      }
      var dir = !right ? -1 : !left ? 1 : first ? -1 : last && Math.random() < 0.3 ? last : last ? -last : 1;
      var steps = dir > 0 ? right : left;
      if (!steps) {
        // No room to walk: he reads, or looks at the time.
        if (man.heading === 0) begin(man, "read", among(1500, 2600), now);
        else face(man, 0, now);
        return;
      }
      // Now and then he does not go anywhere: he turns half-way and looks about him, or only shifts his weight.
      var stay = Math.random();
      if (last && stay < 0.2) return lookAbout(man, man.heading, now);
      if (last && stay < 0.34) return begin(man, "shift", among(1500, 3600), now);
      last = dir;
      var n = steps < 2 ? steps : 1 + Math.floor(Math.random() * steps);
      var heading = dir > 0 ? 0 : 180;
      // Turning round, he as often stops half-way to look.
      if (man.heading !== heading && Math.random() < 0.5) lookAbout(man, heading, now);
      else face(man, heading, now);
      todo(man, among(160, 520), function () {
        go(man, n);
      });
      var pick = Math.random();
      if (dir > 0)
        todo(man, among(380, 900), function (t) {
          // He reads it, or thinks about it; or something over there catches his eye.
          if (pick < 0.17) begin(man, "peer", among(1300, 2100), t);
          else if (pick < 0.42) begin(man, "ponder", among(1700, 3000), t);
          else begin(man, "read", among(2600, 4200), t);
        });
      else if (pick < 0.45)
        todo(man, among(500, 1200), function (t) {
          begin(man, "watch", among(1000, 1500), t);
        });
      else if (pick < 0.75)
        todo(man, among(400, 1000), function (t) {
          // A look back at it over his shoulder.
          man.glanceUntil = t + among(800, 1400);
        });
    }

    /* What the detective does next while nobody looks his way: a step nearer, or a step back to where he is
       less likely to be seen, and as often nothing. Where the sentence is there to spy from he keeps a step
       or more from the end of it; if he is standing at it he has had his look, and steals back to where he
       keeps. */
    function prowl(now) {
      if (detective.heading === 0) return face(detective, 180, now);
      var roll = Math.random();
      // Whatever else he does, he keeps looking behind him.
      if (roll > 0.42 && roll < 0.6) {
        detective.glanceUntil = now + among(560, 1000);
        return;
      }
      if (roll >= 0.6 && roll < 0.72) return lurk(now);
      if (roll >= 0.72 && roll < 0.78) return begin(detective, "shift", among(1400, 3200), now);
      if (calm) return;
      function back(n, to) {
        face(detective, 0, now);
        todo(detective, among(160, 420), function () {
          go(detective, n, 1, to);
        });
        todo(detective, among(380, 820), function (t) {
          // He does not always turn straight back to the man: half-way round he looks behind him once more.
          if (Math.random() < 0.4) turnOut(detective, [{ head: -52, for: among(420, 800) }, { head: 70, for: among(300, 560) }], 180, t);
          else face(detective, 180, t);
        });
      }
      if (cover) {
        var one = far(SNEAK, 1);
        var away = Math.round((detective.x - cover.spot) / one); // how many steps he is from the end of it
        if (away < 1) back(cover.steps, cover.way);
        else if (away > cover.steps || (away > 1 && roll < 0.42)) go(detective, 1, 1, cover.spot + (away - 1) * one);
        else if (roll > 0.78 && away <= cover.steps && detective.x + one <= detective.hi + 0.5) back(1, cover.spot + (away + 1) * one);
        return;
      }
      var ahead = room(detective, -1, 2);
      if (ahead && roll < 0.42) go(detective, 1 + Math.floor(Math.random() * ahead));
      else if (roll > 0.82 && room(detective, 1, 1)) back(1 + Math.floor(Math.random() * Math.max(1, room(detective, 1, 2))));
    }

    // Where the binoculars point, and how the one who holds them stands: the detective looks at the man, and
    // the man at the bird (or, with no bird, at the sentence).
    function aimOf(a, now) {
      if (a === detective) {
        var eyes = lerp(EYES - a.down.at(now), nook ? nook.eyes : EYES, a.spy.at(now));
        var rise = Math.atan2(EYES - eyes, Math.max(40, a.x - man.x)) / RAD;
        // Looked at in the open, it was only ever the birds he was looking at.
        var sky = a.feint.at(now);
        return { lean: lerp(1.6, -2.3, sky), nod: lerp(-2 + 0.5 * rise, 21, sky), aim: lerp(rise, 42, sky) };
      }
      return { lean: 0.6 - 0.07 * a.aim, nod: 0.5 * a.aim, aim: a.aim };
    }

    // The angle up from the man's eyes to what he looks at. Something behind him, or overhead, is as far up
    // as he can look.
    function riseTo(now) {
      var b = holder === man ? bird.at() : null;
      var to = b || place(now) || sight;
      var ahead = (to.x - man.x) * (man.heading === 0 ? 1 : -1);
      return Math.max(-8, Math.min(50, Math.atan2(-EYES - to.y, Math.max(b ? 6 : 1, ahead)) / RAD));
    }

    /* What has his attention, besides what he is doing: his head goes to it (`to`, a point, or nothing). It
       tips up or down to it, and as the thing goes over him and behind him it goes round with it, the
       shoulders after it, so there is no moment at which it flips: every place the thing can be has one way
       of looking at it, next to the ways of looking at the places beside it. A head does not go as far as
       the eyes do, it sets off and comes to rest gently, and it does not follow a tremble. Not while he
       turns round, or has the binoculars out. */
    function attend(a, to, now, dt) {
      var gaze = 0;
      var round = 0;
      var s = a.aside;
      if (s) {
        // Standing part of the way round he looks where he meant to.
        var look = s.phase === "stay" && !(s.keep && s.keep()) ? s.looks[s.i] : null;
        to = null;
        gaze = (look && look.nod) || 0;
      }
      if (to) {
        var ahead = (to.x - a.x) * (a.heading === 0 ? 1 : -1);
        var above = -EYES - to.y;
        if (ahead * ahead + above * above < 81) {
          // Too near to say where it is: he goes on looking as he was.
          round = a.roundTo;
          gaze = a.gazeTo;
        } else {
          var bearing = Math.abs(Math.atan2(above, ahead)) / RAD; // 0 ahead of him, 90 over or under him, 180 behind
          round = smooth((bearing - OVERHEAD[0]) / (OVERHEAD[1] - OVERHEAD[0]));
          // How far up it is from the way his head then faces. Turned round, a head cannot also tip far.
          var rise = Math.atan2(above, Math.max(10, Math.abs(ahead))) / RAD;
          var most = rise >= 0 ? lerp(46, 28, round) : lerp(28, 18, round);
          gaze = (rise < 0 ? -1 : 1) * most * Math.tanh(Math.abs(rise) / most);
        }
      }
      if (now < a.glanceUntil) round = 1;
      if (a.turning || a.up.to() || s) round = 0;
      a.gazeTo = gaze;
      a.roundTo = round;
      a.looking = false;
      // Sprung, and damped so that it does not overshoot: up and down, round, and from side to side.
      function spring(at, to, vel, time, fine) {
        var off = a[at] - a[to];
        if (Math.abs(off) < fine && Math.abs(a[vel]) < fine / 50) {
          a[at] = a[to];
          a[vel] = 0;
          return;
        }
        var w = 1 / time;
        var e = Math.exp(-w * dt);
        var push = (a[vel] + w * off) * dt;
        a[at] = a[to] + (off + push) * e;
        a[vel] = (a[vel] - w * push) * e;
        a.looking = true;
      }
      spring("gaze", "gazeTo", "gazeV", HEAD, 0.02);
      spring("round", "roundTo", "roundV", HEAD * 1.6, 0.0004);
      spring("face", "faceTo", "faceV", HEAD * 1.35, 0.02);
    }

    function draw(a, now) {
      var row = a.walker.row();
      var how = {
        x: a.x,
        yaw: a.turning ? a.turning.from : a.heading,
        down: a.down.at(now),
        hide: a.hide.at(now),
        lean: a.lean.at(now),
        gait: a.gait,
      };
      var pose = poseOf(a.kind, row, how);
      if (a.turning) {
        // How he will stand when he has turned: on the same feet, the other one ahead.
        var other = row.slice(0, 4).concat(row.slice(7, 10), row.slice(4, 7));
        turnPose(pose, poseOf(a.kind, other, how), clamp01((now - a.turning.at) / a.turning.time), a.turning.from, a.turning.head);
      } else if (a.aside) {
        var out = a.out.at(now);
        var on = clamp01(a.through.at(now));
        var st = !on
          ? QUARTER
          : on >= 1
            ? FRONT
            : { hips: lerp(QUARTER.hips, FRONT.hips, on), chest: lerp(QUARTER.chest, FRONT.chest, on), legs: [lerp(QUARTER.legs[0], FRONT.legs[0], on), lerp(QUARTER.legs[1], FRONT.legs[1], on)] };
        if (out > 0.0005) aside(pose, poseOf(a.kind, row.slice(0, 4).concat(row.slice(7, 10), row.slice(4, 7)), how), out, st, a.heading, a.face);
      }
      var up = clamp01(a.up.at(now));
      // His weight comes off the one foot as he gets going: `row[3]` is how far he stands.
      var weight = a.weight.at(now) * row[3];
      if (weight > 0.002 && !a.turning && !a.aside) shiftWeight(pose, weight);
      if (a.gesture && !a.turning && !a.aside) gesture(pose, a.gesture, a.g.at(now), READ_UP * Math.tanh(a.aim / 45));
      if (a === man) {
        // He sees the bird before the binoculars are up: his head follows it.
        if (holder === man && bird.at()) pose.nod += 0.45 * a.aim * (1 - smooth((up - 0.5) / 0.5)) * clamp01(up * 6 + 0.4);
      }
      var spy = a === detective && nook ? a.spy.at(now) : 0;
      if (spy > 0)
        // The two letters are where he has pressed them to, and he comes down with them a little.
        leanOn(pose, spy, {
          step: { f: a.x - nook.step.x - moved.foot.x / unit, h: nook.step.h - moved.foot.y / unit },
          hand: { f: a.x - nook.hand.x - moved.hand.x / unit, h: nook.hand.h - moved.hand.y / unit },
          hip: { f: nook.hip.f, h: nook.hip.h - (0.35 * moved.foot.y + 0.3 * moved.hand.y) / unit },
          lean: nook.lean + 0.5 * sunk.hand,
          heel: nook.heel,
          nod: -21 * how.hide,
        });
      // His head goes to what has his attention, unless the binoculars are on their way to his eyes.
      var mind = 1 - smooth(up / 0.4);
      pose.nod += a.gaze * mind;
      // Looking up he leans back a little, and forwards to look down.
      pose.lean -= 0.07 * a.gaze * mind;
      var round = a.round * mind;
      if (round > 0.004 && !pose.turn) lookBack(pose, round);
      takeOut(pose, up, aimOf(a, now), a.kind);
      drawFigure(a.figure, pose);
      a.button.style.transform = "translateX(" + (a.lx * unit).toFixed(1) + "px) translateX(-50%)";
      // Leaning in he is wider than his button: it reaches as far as his hand does.
      if (a === detective) {
        var reach = spy > 0.5 && nook ? Math.max(0, (a.x - nook.hand.x + 6 - (a.lx - a.x)) * unit - a.button.offsetWidth / 2) : 0;
        if (reach !== a.reach) {
          a.reach = reach;
          a.button.style.setProperty("--reach", reach.toFixed(0) + "px");
        }
      }
      // His name comes up once all of it is inside the window.
      var fits = a.x - a.half >= edge[0] && a.x + a.half <= edge[1];
      if (fits !== a.named) {
        a.named = fits;
        a.button.classList.toggle("is-on", fits);
      }
    }

    // Where a name goes: under its owner, but never onto the question.
    function nameAt(a) {
      if (!keep) return a.x;
      return a === man ? Math.min(a.x, keep[0] - a.half) : Math.max(a.x, keep[1] + a.half);
    }

    // The detective's ground, which depends on whether the sentence is there for him to go up to.
    function ground() {
      detective.lo = cover && !calm ? cover.spot : out;
      if (detective.hi < detective.lo) detective.hi = detective.lo;
    }

    var cast = {
      /* Fits the scene to its element. All in pixels from the left and top of the element: `look` is what the
         man reads; `clear` the two sides of the ground the figure stands on (without it the two have the
         whole width between them); `nook` the far end of the sentence, as { end, step: { x, t }, rest:
         { x, t } }: where the last line ends, and the places on its last letter and on the last letter of
         the line above where a foot and a hand can rest, each with how far along it is and its top; `keep`
         the two sides of the question; `row` the two ends of the workspace. Returns false while the element
         has no size. */
      fit: function (o) {
        // Its size to a part of a pixel: the feet are to stand exactly on the line the type stands on.
        var box = svg.getBoundingClientRect();
        var w = box.width;
        var h = box.height;
        if (!w || !h) return false;
        unit = h / TALL;
        wide = w / unit;
        var floor = h - 4 * unit;
        svg.setAttribute("viewBox", "0 " + (4 - TALL) + " " + wide.toFixed(3) + " " + TALL);
        edge = [-box.left / unit, (document.documentElement.clientWidth - box.left) / unit];
        sight = { x: o.look.x / unit, y: (o.look.y - floor) / unit };
        lines = o.read
          ? o.read.map(function (l) {
              return { x0: l.x0 / unit, x1: l.x1 / unit, y: (l.y - floor) / unit };
            })
          : null;
        keep = o.keep ? [o.keep[0] / unit - 5, o.keep[1] / unit + 5] : null;
        press = o.press || null;
        gate = o.row ? o.row[1] / unit + 4 : null;
        both.forEach(function (a) {
          a.half = Math.max(14, a.button.offsetWidth / 2 / unit);
        });

        /* The far end of the sentence as somewhere to spy from. He stands beside the end of the last line, puts
           a foot up on its last letter and a hand on the last letter of the line above, and looks over that
           one. He can if the letters are where a man could use them: a step he can take, a letter at about
           the height of his chest, and both near enough. */
        var was = cover && Math.abs(detective.x - cover.spot) < 2;
        cover = null;
        if (o.nook && !calm) {
          var spot = o.nook.end / unit + 17.5; // his toes clear of the end of the line
          var stepH = (floor - o.nook.step.t) / unit;
          var restH = (floor - o.nook.rest.t) / unit;
          var stepF = spot - o.nook.step.x / unit;
          var restF = spot - o.nook.rest.x / unit;
          var steps = STEALS;
          while (steps > 0 && spot + far(SNEAK, steps) + detective.half + 8 / unit > edge[1]) steps--;
          if (steps && stepH > 12 && stepH < 30 && restH > 60 && restH < 82 && stepF > 24 && stepF < 46 && restF > 44 && restF < 72) {
            /* His hips come forward over the foot that is up, and he crouches: as low as brings his eyes just
               over the letter his hand is on, leaning as far as it takes for that arm to reach it, a little
               bent. The farther forward his hips, the more the heel behind him comes off the ground. */
            var hip = { f: Math.max(6, Math.min(16, stepF - 22)), h: 50 };
            var lean = 38;
            var head = 0;
            for (; lean < 60; lean += 0.5) {
              head = -NECK.y * Math.cos(lean * RAD) - NECK.x * Math.sin(lean * RAD) - EYE.y;
              hip.h = Math.max(40, Math.min(51, restH + OVER - head));
              var sh = shoulder(1, lean);
              var dx = restF - hip.f - sh.x;
              var dy = hip.h - (restH + PALM) - sh.y;
              if (dx * dx + dy * dy <= 31 * 31) break;
            }
            cover = { spot: spot, steps: steps, way: spot + far(SNEAK, steps) };
            nook = {
              step: { x: spot - stepF, h: stepH },
              hand: { x: spot - restF, h: restH },
              hip: hip,
              lean: lean,
              heel: Math.max(7, Math.min(20, 7 + 1.5 * (hip.f - 9))),
              eyes: hip.h + head,
            };
          }
        }
        if (!cover && !calm) {
          nook = null;
          detective.spy.set(0);
        }

        // Each has his own ground, from the edge of the window to the figure, and comes to stand where his
        // name is flush with the side of the picture (the detective, a few steps from the end of the sentence).
        var middle = wide / 2;
        var apart = (man.half + detective.half) / 2 + 6;
        var margin = 8 / unit;
        var homes = [man.home, detective.home];
        man.home = man.half;
        man.lo = Math.min(man.home, edge[0] + man.half + margin);
        man.hi = o.clear ? o.clear[0] / unit - man.half : middle - apart;
        out = o.clear ? o.clear[1] / unit + detective.half : middle + apart;
        detective.home = cover ? cover.way : wide - detective.half;
        detective.hi = Math.max(detective.home, edge[1] - detective.half - margin);
        ground();
        both.forEach(function (a) {
          if (a.hi < a.lo) a.hi = a.lo = (a.hi + a.lo) / 2;
          a.home = Math.max(a.lo, Math.min(a.hi, a.home));
          a.stale = true;
          // One who is still coming on now has somewhere else to get to.
          if (!a.on && state !== "off") {
            var by = a.home - homes[a === man ? 0 : 1];
            if (a.walking) a.from += by;
            else a.x += by;
            return;
          }
          // After a change of size, whoever is standing outside their ground is put back on it.
          if (!a.on) return;
          if (a === detective && cover) {
            if (a.walking) {
              a.walker.halt();
              a.walking = false;
            }
            a.x = was ? cover.spot : cover.way + Math.max(0, Math.round((a.x - cover.way) / far(SNEAK, 1))) * far(SNEAK, 1);
          } else if (a === detective && calm) {
            // If he is in the way of the object he walks out of it himself.
            a.x = Math.min(a.hi, a.x);
          } else if (!a.walking) a.x = Math.max(a.lo, Math.min(a.hi, a.x));
          a.lx = nameAt(a);
        });
        return true;
      },

      // Where the bird lands, in pixels from the left and top of the element, and whether it can yet.
      perch: function (point, ready) {
        var h = svg.getBoundingClientRect().height;
        perch = point && h ? { x: point.x / unit, y: (point.y - (h - 4 * unit)) / unit } : null;
        perchReady = !!ready;
      },

      // Whether the detective is out of the way of the object that is to be built.
      clear: function () {
        return gate === null || !detective.shown || (detective.x - 12 >= gate && detective.spy.at(performance.now()) < 0.05);
      },
      // Whether he has let go of the letters, so that they can leave.
      loose: function () {
        return !detective.shown || !nook || detective.spy.at(performance.now()) < 0.3;
      },

      /* They come on: the man from the left, looking up at the sentence as he comes, and the detective, a
         little later, from the right. Each sets off from as many steps beyond the edge of the window as it
         takes to be out of sight there. */
      enter: function (now, later) {
        if (state !== "off") return;
        state = "in";
        before = now;
        function steps(a, home, sign) {
          var from = sign > 0 ? edge[0] - 14 : edge[1] + 14;
          var k = 2;
          while (k < 14 && sign * (home - sign * far(a.gait, k) - from) > 0) k++;
          a.x = home - sign * far(a.gait, k);
          a.lx = a.x;
          return k;
        }
        var n = steps(man, man.home, 1);
        todo(man, 0, function (t) {
          show(man);
          go(man, n);
          // Part of the way there he sees the sentence, and he goes on reading it for a while after he stops.
          man.gesture = "read";
          man.g.send(1, t + Math.max(500, (n - 2) * 0.5 * WALK.stride), 620);
          man.until = t + (n + 1) * 0.5 * WALK.stride + 3300;
        });
        var m = steps(detective, detective.home, -1);
        todo(detective, later, function () {
          show(detective);
          go(detective, m, m > 4 ? 1.3 : 1);
        });
        both.forEach(function (a) {
          a.freeAt = now;
        });
      },

      // They are there at once: for a visitor who wants less motion, or who does not wait for them.
      arrive: function (now) {
        var fresh = state === "off";
        state = "in";
        both.forEach(function (a) {
          if (a.on) return;
          a.queue.length = 0;
          // Where each would have stopped; one who is already on his way stops within his own ground.
          var to = a.home;
          if (!fresh && a.shown && !(a === detective && cover)) to = Math.max(a.lo, Math.min(a.hi, a.x));
          if (a.walking) {
            a.walker.halt();
            a.walking = false;
          }
          a.x = to;
          a.lx = nameAt(a);
          a.on = true;
          a.g.set(0);
          a.weight.set(0);
          a.feint.set(0);
          a.gesture = "";
          show(a);
          a.stale = true;
          a.nextAt = 0;
          landed(a.kind);
        });
        before = now;
      },

      // Who has the binoculars: "a" the detective, "b" the man, or nobody.
      hold: function (id) {
        wanted = id === "a" ? detective : id === "b" ? man : null;
        // A visitor who points at one of them has found out what it does: they need not show it any more.
        if (wanted) tour = 3;
        // Whoever is pointed at gets them at once. One who was, and is no longer, has his look first: `step`
        // sees to that.
        if (wanted) give(wanted, performance.now());
      },
      /* Where the visitor's pointer is, in the window, or nothing when it has gone. Says whether either of them
         could mind it, so that the page knows to keep the scene running. */
      pointer: function (point, now) {
        if (!point || !seen || state === "off") {
          var had = !!mouse;
          mouse = null;
          return had;
        }
        var box = svg.getBoundingClientRect();
        var x = (point.x - box.left) / unit;
        var y = (point.y - box.bottom) / unit + 4;
        // A pointer that is only trembling has not moved.
        if (mouse && Math.abs(mouse.x - x) + Math.abs(mouse.y - y) < STIR) return false;
        mouse = { x: x, y: y, at: now };
        return both.some(function (a) {
          return a.on && (a.minds || (Math.abs(x - a.x) < NEAR * 1.3 && y > -NEAR - 80 && y < NEAR - 40));
        });
      },
      // A reading has been chosen: the sentence is no longer there to hide behind.
      calm: function (on) {
        if (on === calm) return;
        calm = on;
        if (on) {
          cover = null;
          tour = 3;
        }
        ground();
      },
      seen: function (on) {
        seen = on;
      },

      // Everything where it is going, at once.
      settle: function (now) {
        give(wanted, now);
        both.forEach(function (a) {
          if (!a.on) return;
          a.queue.length = 0;
          if (a.walking) {
            a.walker.halt();
            a.walking = false;
          }
          if (a === detective) a.x = Math.max(cover ? cover.way : out, Math.min(a.hi, a.x));
          a.lx = nameAt(a);
          a.up.set(holder === a ? 1 : 0);
          a.down.set(holder === a && a === detective ? WARY : 0);
          a.lean.set(0);
          a.hide.set(0);
          a.g.set(0);
          a.weight.set(0);
          a.feint.set(0);
          a.gesture = "";
          a.heading = a === man ? 0 : 180;
          a.yaw.set(a.heading);
          a.turning = null;
          a.round = a.roundTo = a.roundV = 0;
          a.gaze = a.gazeTo = a.gazeV = 0;
          a.face = a.faceTo = a.faceV = 0;
          a.aside = null;
          a.out.set(0);
          a.through.set(0);
          a.looking = false;
          a.glanceUntil = 0;
          a.minds = null;
          a.behindAt = 0;
        });
        if (holder === man && man.on && perch) bird.send(perch, true, { x: edge[0] - 16, y: -172 });
        else bird.leave();
        bird.place(now);
        man.aim = riseTo(now);
        detective.spy.set(0);
        both.forEach(function (a) {
          if (a.shown) draw(a, now);
        });
      },

      /* Moves everything on to `now` and draws what has changed. Returns how long until there is something
         to do again, in milliseconds: 0 while anything moves, Infinity when nothing is due. */
      step: function (now) {
        if (state === "off") return Infinity;
        var dt = Math.max(0, Math.min(64, now - before));
        before = now;
        var soon = Infinity;
        function due(ms) {
          if (ms < soon) soon = ms;
        }

        both.forEach(function (a) {
          if (a.walking) {
            a.walker.tick(dt);
            a.x = a.from + a.dir * a.scale * (a.walker.x() - a.x0);
            if (a.walker.still()) {
              a.walking = false;
              if (!a.on) {
                a.on = true;
                landed(a.kind);
              }
            }
          }
          if (a.gesture && now >= a.until) {
            a.g.send(0, now, a.gesture === "watch" ? 620 : 480);
            if (!a.g.busy(now)) a.gesture = "";
          }
          // Reading, or with nothing to do, his weight goes on to the foot that is ahead, once he stands.
          var leans =
            (a.gesture === "shift" || a.gesture === "read") && a.g.to() === 1 && now < a.until && a.walker.still() && !a.turning && !a.aside && !a.yaw.busy(now)
              ? a.gesture === "read"
                ? 0.8
                : 1
              : 0;
          if (leans !== a.weight.to()) a.weight.send(leans, now, leans ? 900 : 600);
          // A turn that is over leaves him on the same feet, the other one ahead.
          if (a.turning && now - a.turning.at >= a.turning.time) {
            a.turning = null;
            a.walker.swap();
            a.stale = true;
          }
        });

        // One who stands part of the way round looks where he meant to, one look after another, and turns back
        // or on.
        both.forEach(function (a) {
          var s = a.aside;
          if (!s) return;
          if (s.phase === "out" && !a.out.busy(now)) s.phase = "stay";
          if (s.phase === "stay") {
            if (s.keep && s.keep()) {
              a.faceTo = s.kept;
              return;
            }
            var look = s.looks[s.i];
            if (s.i >= 0 && now - s.at < look.for) return due(look.for - (now - s.at));
            s.i++;
            s.at = now;
            if (s.i < s.looks.length) {
              a.faceTo = s.looks[s.i].head;
              return due(s.looks[s.i].for);
            }
            turnIn(a, now);
          }
          if (s.phase === "on" && !a.through.busy(now)) {
            // Facing them squarely he is as far from one way as from the other: from here he is turning out
            // of the other one, on the same feet.
            a.heading = s.end;
            a.yaw.set(a.heading);
            a.walker.swap();
            a.face = -a.face;
            a.faceV = -a.faceV;
            a.faceTo = 0;
            s.phase = "in";
            a.out.send(0, now, TURN * 0.6);
          }
          if (s.phase === "in" && !a.out.busy(now)) {
            a.aside = null;
            a.out.set(0);
            a.through.set(0);
            a.stale = true;
          }
        });

        // The visitor's pointer: each of them notices it when it comes near, and minds it while it moves.
        both.forEach(function (a) {
          var m = null;
          if (mouse && a.on && holder !== a && now - mouse.at < BORED) {
            var mx = mouse.x - a.x;
            var my = mouse.y + 56;
            if (mx * mx + my * my < NEAR * NEAR * (a.minds ? 1.4 : 1)) m = mouse;
          }
          if (m && !a.minds) a.mindAt = now;
          a.minds = m;
          if (m) due(BORED - (now - mouse.at));
          if (now < a.glanceUntil) due(a.glanceUntil - now);
        });

        // The detective is looked at when the man peers his way, or stands and eyes him, or looks round at him
        // over his shoulder.
        var looked =
          man.on &&
          ((man.heading === 0 && !man.yaw.busy(now) && (man.gesture === "peer" || man.gesture === "eye") && man.g.to() === 1 && man.g.at(now) > 0.5) ||
            (man.heading === 180 && !man.turning && now < man.glanceUntil && man.round > 0.6));
        if (looked !== watched) {
          watched = looked;
          turnedAt = now;
        }
        var wait = watched ? NOTICE : RELAX;
        if (alert !== watched) {
          if (now - turnedAt >= wait) alert = watched;
          else due(wait - (now - turnedAt));
        }

        // One who was pointed at, and is no longer, keeps the binoculars until he has had a look through them:
        // the man at the bird once it has landed, the detective from wherever he looks from.
        if (holder) {
          if (!lookAt && holder.on && holder.up.to() === 1 && !holder.up.busy(now) && (holder !== man || bird.landed())) lookAt = now;
          if (holder !== wanted) {
            var left = lookAt ? LOOK - (now - lookAt) : GIVE_UP - (now - heldAt);
            if (left <= 0) give(null, now);
            else due(left);
          }
        }

        // The first time the man has turned his back on the detective, the detective has his turn with the
        // binoculars, as if a visitor had pointed at him; once he has put them away, the man has his.
        if (tour < 3 && !calm && seen && man.on && detective.on) {
          if (tour === 0 && !holder && man.heading === 180 && !man.turning && !man.aside) {
            tour = 1;
            give(detective, now);
          } else if (tour === 1 && !holder) {
            if (!tourAt) tourAt = now;
            if (now - tourAt >= TOUR_GAP) {
              tour = 2;
              give(man, now);
            } else due(TOUR_GAP - (now - tourAt));
          } else if (tour === 2 && !holder) {
            tour = 3;
          }
        }

        // A man who is looked at through binoculars for long enough feels it, and turns to see.
        if (holder === detective && lookAt && !felt && now - lookAt > feelAfter && man.on && !man.minds && free(man, now)) {
          felt = true;
          man.queue.length = 0;
          if (man.heading !== 0) face(man, 0, now, 640);
          todo(man, among(120, 320), function (t) {
            begin(man, "peer", among(1300, 2000), t);
          });
          // Before a reading is chosen he goes on to stand and eye him; after, a look is all it gets.
          if (!calm)
            todo(man, among(260, 520), function (t) {
              begin(man, "eye", among(1500, 2300), t);
            });
        }

        // The bird comes for the man who has the binoculars, and goes when he has not.
        if (holder === man && man.on && perch) bird.send(perch, perchReady, { x: edge[0] - 16, y: -172 });
        else bird.leave();

        // The man.
        if (holder === man && man.on) {
          rouse(man, now);
          man.walker.stop();
          var b = bird.at();
          // He turns to where it is going, not to where it comes from.
          var toward = perch && perch.x < man.x ? 180 : 0;
          if (man.walker.still() && !man.yaw.busy(now) && !man.aside && !man.gesture && !shifted(man, now) && man.heading !== toward) face(man, toward, now);
          // The binoculars come out as soon as there is a bird to look at, and he faces it.
          if (b && man.heading === toward && !man.yaw.busy(now) && !man.aside) man.up.send(1, now, RAISE * (1 - READY.man));
          else if (man.heading !== toward) man.up.send(0, now, 420);
          man.behindAt = 0;
        } else {
          man.up.send(0, now, LOWER);
          if (man.minds) {
            // He stops to look at the pointer, and turns round to it if it stays behind him.
            rouse(man, now);
            man.walker.stop();
            var behind = man.roundTo > 0.55 && now >= man.glanceUntil;
            if (!behind) man.behindAt = 0;
            else if (!man.behindAt) man.behindAt = now;
            else if (now - man.behindAt < 900) due(900 - (now - man.behindAt));
            else if (man.walker.still() && !man.yaw.busy(now) && !man.turning && !man.aside && !man.gesture && !shifted(man, now)) {
              man.behindAt = 0;
              face(man, man.heading === 0 ? 180 : 0, now);
            }
          } else man.behindAt = 0;
        }
        // What he looks at moves, and his eyes follow it a moment behind.
        var rise = riseTo(now);
        var eyes = false;
        if (Math.abs(rise - man.aim) > 0.02) {
          man.aim += (rise - man.aim) * (1 - Math.exp(-dt / 140));
          eyes = man.up.to() > 0 || man.up.busy(now) || !!man.gesture;
        }

        // The detective.
        var d = detective;
        /* The man has turned to look while the detective has the binoculars: they come down to his chest, and
           his head with them, and there he waits until the man looks away. If he has had something of a look
           by then, and the visitor is no longer pointing at him, that is enough for him. */
        function duck() {
          hideTo = 1;
          heldAt = now;
          if (d.up.to() > 0.45) d.up.send(0.45, now, 320);
          if (lookAt && now - lookAt > 800 && holder !== wanted) give(null, now);
          else lookAt = 0;
        }
        // Caught in the middle of a step towards the man he stops dead, and after a while puts the foot down.
        function caught() {
          if (alert && d.on && d.walking && d.heading === 180 && !frozenAt) frozenAt = now;
          if (!alert || !d.walking) frozenAt = 0;
          var stiff = !!frozenAt && now - frozenAt < FROZEN;
          if (frozenAt && !stiff) d.walker.stop();
          else if (frozenAt) due(FROZEN - (now - frozenAt));
          return stiff;
        }
        var settled = d.walker.still() && !d.yaw.busy(now) && !d.aside && !d.gesture && !shifted(d, now);
        var there = cover && settled && d.heading === 180 && near(d, cover.spot);
        var spying = d.spy.at(now);
        var must = calm && d.on && d.x < out - 0.5;
        var downTo = 0;
        var hideTo = 0;
        var spyTo = 0;
        var feintTo = 0;
        var quick = false;
        var freeze = false;
        if (must) {
          // The words he was leaning on are going to be built with: off them at once, and out of the way.
          rouse(d, now);
          d.up.send(0, now, 420);
          quick = true;
          if (d.walking && d.heading === 180) d.walker.stop();
          if (settled && spying < 0.02) {
            if (d.heading !== 0) face(d, 0, now, 560);
            else {
              var k = 1;
              while (k < 8 && d.x + far(WALK, k) < out) k++;
              go(d, k, SCURRY);
            }
          }
        } else if (holder === d && d.on && cover) {
          // With the sentence there he looks from the end of it: he goes there first, wherever he is, gets a
          // foot up and a hand on the letters, and out come the binoculars.
          rouse(d, now);
          if (there && alert) {
            // Looked at there: he stays as he is, leaning or not.
            spyTo = d.spy.to();
            duck();
          } else if (there) {
            spyTo = 1;
            if (spying > 0.88) d.up.send(1, now, d.up.at(now) > 0.3 ? 720 : RAISE);
          } else {
            d.up.send(0, now, 420);
            hideTo = alert ? 1 : 0;
            freeze = caught();
            if (d.walking) {
              if (d.heading === 180) d.walker.hurry(SCURRY);
              else d.walker.stop();
            } else if (settled) {
              if (d.heading !== 180) face(d, 180, now, 560);
              else if (!alert) go(d, Math.max(1, Math.round((d.x - cover.spot) / far(SNEAK, 1))), SCURRY, cover.spot);
            }
          }
        } else if (holder === d && d.on) {
          // In the open he stops where he is, lowers himself a little and looks.
          rouse(d, now);
          d.walker.stop();
          if (settled && d.heading !== 180) face(d, 180, now);
          if (settled && d.heading === 180) {
            d.up.send(1, now, d.up.at(now) > 0.3 ? 720 : RAISE);
            if (alert) {
              // With nothing to get behind he stands up straight and turns the binoculars on the sky, until
              // the man has looked away. A look he had already had is enough for him, as it is by the letters.
              feintTo = 1;
              heldAt = now;
              if (lookAt && now - lookAt > 800 && holder !== wanted) give(null, now);
              else lookAt = 0;
            } else downTo = WARY;
          }
        } else {
          d.up.send(0, now, LOWER);
          var hides = d.on && alert;
          if (!hides) d.act = "";
          // His hat comes down over his face only when he turns his back, or is caught on the move.
          hideTo = hides && (!d.act || d.act === "away") ? 1 : 0;
          if (spying > 0 || d.spy.to()) {
            // He has had his look. The binoculars are put away before he lets go of the letters; `prowl`
            // takes him back to where he keeps.
            spyTo = d.up.at(now) > 0.4 ? 1 : 0;
            quick = hides;
            frozenAt = 0;
          } else {
            freeze = caught();
            /* Looked at where he stands, he was never looking: he half turns his back, or looks at the time, or
               at the weather, or behind him for whoever it is the man can be looking at; and keeps it up
               until the man has looked away. Then a look to make sure, and he is back at it. */
            if (hides && !d.act && settled && d.heading === 180 && !frozenAt && d.up.at(now) < 0.02) {
              var act = Math.random();
              d.act = act < 0.28 ? "away" : act < 0.52 ? "watch" : act < 0.78 ? "sky" : "behind";
              if (d.act === "away") turnOut(d, [{ head: -58, for: among(420, 760) }], 180, now, function () { return alert; }, 66);
              else if (d.act !== "behind") begin(d, d.act, 700, now);
            }
            if (hides && d.act === "behind") {
              d.glanceUntil = Math.max(d.glanceUntil, now + 600);
              due(200);
            } else if (hides && d.act && d.gesture === d.act) {
              d.until = Math.max(d.until, now + 600);
              due(200);
            }
          }
          if (d.minds) {
            // The pointer: he stops, has a look at it, and then keeps his face out of its way.
            d.queue.length = 0;
            d.walker.stop();
            if (now - d.mindAt >= WARY_LOOK) hideTo = Math.max(hideTo, 0.6);
            else due(WARY_LOOK - (now - d.mindAt));
          }
          if (calm) {
            d.queue.length = 0;
            d.walker.stop();
            if (settled && d.heading !== 180) face(d, 180, now);
          }
        }
        // What each of them has his eyes on, besides what he is doing: the pointer, and the man the bird as it
        // goes.
        var gone = holder !== man && man.on && !man.gesture ? bird.at() : null;
        // It takes each a moment to look at what he has noticed. (Not called `seen`: that is whether the scene
        // is in the window, which the two need to know below.)
        function noticed(a) {
          if (!a.minds) return null;
          if (now - a.mindAt >= REACT) return a.minds;
          due(REACT - (now - a.mindAt));
          return null;
        }
        attend(man, noticed(man) || gone, now, dt);
        attend(d, now - d.mindAt < WARY_LOOK ? noticed(d) : null, now, dt);
        d.walker.hold(freeze);
        if (spyTo !== d.spy.to()) d.spy.send(spyTo, now, spyTo ? LEAN_IN : quick ? 520 : LEAN_OUT);
        // His weight on the letters: on the one under his foot once it is down, on the other once his hand is.
        var leant = nook && d.on ? d.spy.at(now) : 0;
        var gives = sink("foot", smooth((leant - 0.56) / 0.3), dt);
        gives = sink("hand", smooth((leant - 0.95) / 0.05) * (0.82 + 0.18 * clamp01(d.up.at(now))), dt) || gives;
        var sent = sunk.hand.toFixed(4) + " " + sunk.foot.toFixed(4);
        if (press && sent !== sunk.sent) {
          sunk.sent = sent;
          moved = press(sunk.hand, sunk.foot) || moved;
          d.stale = true;
        }
        d.down.send(downTo, now, downTo > d.down.to() ? (alert ? 260 : 520) : 760);
        d.hide.send(hideTo, now, hideTo ? 300 : 520);
        if (feintTo !== d.feint.to()) d.feint.send(feintTo, now, feintTo ? 420 : 640);

        both.forEach(function (a) {
          if (!free(a, now)) {
            a.freeAt = 0;
            a.nextAt = 0;
            return;
          }
          if (!a.freeAt) a.freeAt = now;
          var next = a.queue[0];
          if (next) {
            if (now - a.freeAt >= next.wait) {
              a.queue.shift();
              a.freeAt = 0;
              next.run(now);
              due(0);
            } else due(next.wait - (now - a.freeAt));
            return;
          }
          // With nothing to do, each goes about his business after a while.
          var idle = a.on && seen && holder !== a && !a.minds && !(a === detective && (must || alert || watched));
          if (!idle) {
            a.nextAt = 0;
            return;
          }
          // The man is never long about it. The detective waits, except to get away from the letters.
          if (!a.nextAt) a.nextAt = now + (a === man ? among(600, 1700) : cover && a.x < cover.spot + 2 ? among(260, 560) : among(900, 2800));
          if (now >= a.nextAt) {
            a.nextAt = 0;
            a.freeAt = 0;
            if (a === man) stroll(now);
            else prowl(now);
            // Whatever that was, the next moment sees to what it left to be done.
            due(0);
          }
          if (a.nextAt) due(a.nextAt - now);
        });

        var moving = false;
        both.forEach(function (a) {
          if (!a.shown) return;
          // His name follows him, a little behind.
          var to = nameAt(a);
          if (a.lx === null) a.lx = to;
          var gap = to - a.lx;
          if (Math.abs(gap) > 0.03) a.lx += gap * (1 - Math.exp(-dt / TRAIL));
          else a.lx = to;
          var live =
            a.walker.moving() ||
            a.yaw.busy(now) ||
            a.up.busy(now) ||
            a.g.busy(now) ||
            a.hide.busy(now) ||
            a.lean.busy(now) ||
            a.down.busy(now) ||
            a.spy.busy(now) ||
            a.out.busy(now) ||
            a.through.busy(now) ||
            a.weight.busy(now) ||
            a.feint.busy(now) ||
            (a === detective && gives) ||
            a.looking ||
            (a === man && eyes) ||
            a.lx !== to;
          if (live || a.stale) draw(a, now);
          a.stale = live;
          if (live) moving = true;
          else if (a.gesture) due(a.until - now);
        });
        var fly = bird.step(dt, now);
        if (fly <= 0) moving = true;
        else due(fly);
        return moving ? 0 : Math.max(0, soon);
      },
    };
    return cast;
  }

  function initAmbiguity(fig) {
    var stage = fig.querySelector("[data-stage]");
    var tree = fig.querySelector("[data-tree]");
    var seg = fig.querySelector("[data-seg]");
    var sentence = fig.querySelector("[data-sentence]");
    var source = fig.querySelector("[data-derivation]");
    if (!stage || !tree || !seg || !sentence) return;
    var svg = tree.querySelector("svg");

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
    var caret = tree.querySelector("[data-caret]");
    var ask = fig.querySelector("[data-ask]"); // the question
    var askCaret = fig.querySelector("[data-ask-caret]");
    var picture = seg.querySelector("svg"); // what the two people are drawn in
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
    var rowSpan = [0, 0]; // the two ends of the wider workspace
    var scale = 1; // the size of the sentence over the size of a head
    var y0 = 0; // the middle of the bottom row
    var lift = 0; // how far below the middle of a head the line it is written on lies
    var pad = 0; // how far above the middle of a head its branch stops

    /* The sentence is typed in. `written` holds its words in order: each is an element of the figure and the text
       inside it. `strokes` are the keys in order: each says when it falls, how much of which word is there
       after it, and where the caret then stands. */
    var written = [];
    Array.prototype.slice
      .call(tree.querySelectorAll(".is-said"))
      .sort(function (a, b) {
        return parseFloat(a.style.getPropertyValue("--k")) - parseFloat(b.style.getPropertyValue("--k"));
      })
      .forEach(function (el) {
        var name = el.getAttribute("data-h");
        var holder = name ? el.querySelector(".hb") : el;
        if (!holder || !holder.firstChild) return;
        written.push({
          el: el,
          node: holder.firstChild,
          head: name,
          key: name || el.getAttribute("data-w"),
          tight: el.getAttribute("data-w") === "stop", // the full stop follows its word without a space
          cuts: [],
          shown: -1,
        });
      });
    // Every key of the sentence in order: the word it belongs to and how much of that word is then there
    // (none for the space, or the return, that comes before it). `gaps` are the intervals between them.
    var keys = [];
    var entered = "";
    written.forEach(function (item, w) {
      var ghost = ghosts[item.head ? heads[item.head].from : item.key];
      item.line = ghost ? Array.prototype.indexOf.call(sentence.children, ghost.parentNode) : 0;
      if (w && item.line !== written[w - 1].line) {
        entered += "\n";
        keys.push({ word: w, count: 0 });
      } else if (w && !item.tight) {
        entered += " ";
        keys.push({ word: w, count: 0 });
      }
      for (var i = 1; i <= item.node.length; i++) {
        entered += item.node.data.charAt(i - 1);
        keys.push({ word: w, count: i });
      }
    });
    var gaps = rhythm(entered, STROKE, LINE_BREAKS);
    var strokes = [];
    var rows = []; // the lines of the sentence: where each begins and ends
    var shifts = []; // how far each line stands to the right while it is being typed, to stay centred
    var typeEnd = 0; // when the last letter falls
    var typeClock = -CARET_LEAD;
    var typed = false; // the whole sentence is there
    var cued = false; // the two have been told to come on
    var pointed = null; // the reading of whoever is under the pointer, or in focus

    // The question is typed the same way, once the man has stopped.
    var askNode = ask && ask.firstChild && ask.firstChild.nodeType === 3 ? ask.firstChild : null;
    var askAt = [];
    var askCuts = [];
    var askEnd = 0;
    if (askNode) {
      rhythm(askNode.data, ASK_STROKE, []).forEach(function (gap) {
        askAt.push((askEnd += gap));
      });
    }
    var askClock = null; // null until the caret turns up for it
    var asked = !askNode; // the whole question is there
    var askShown = -1;

    // The two people. The scene tells when each has come on.
    var actors = {};
    buttons.forEach(function (b) {
      actors[b.getAttribute("data-reading")] = b;
    });
    var cast =
      picture && actors.a && actors.b
        ? makeCast(
            picture,
            actors,
            function (kind) {
              if (kind === "man" && !asked && askClock === null) askClock = -ASK_WAIT - ASK_LEAD;
            },
            hint
          )
        : null;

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
    // How tall an element is laid out, to a part of a pixel.
    function tall(el) {
      return parseFloat(getComputedStyle(el).height) || el.offsetHeight;
    }

    // The line an element's text is written on, in the window.
    function baseline(el) {
      var probe = document.createElement("span");
      probe.style.cssText = "display:inline-block;width:0;height:0;vertical-align:baseline";
      el.appendChild(probe);
      var y = probe.getBoundingClientRect().bottom;
      el.removeChild(probe);
      return y;
    }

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
            leaf.h = tall(leaf.head.el);
            if (leaf.enters) return;
            total += leaf.w;
            n += 1;
          });
          R.row = total + GAP * em * (n - 1);
          widest = Math.max(widest, R.row);
        });
        rowSpan = [(w - widest) / 2, (w + widest) / 2];
        // The stylesheet sizes the type so that the wider workspace fits; with another typeface it may not.
        var room = w - 0.5 * em;
        if (pass || widest <= room) break;
        tree.style.setProperty("--fit", (room / widest).toFixed(4));
      }

      y0 = h - 0.95 * em;
      pad = 0.56 * em;
      /* Where a head's text stands in its box. A browser sets type on whole pixels of ascent, so this is not
         quite what the typeface says, and a word of the sentence is a head shown several times its size: it
         is measured, as a part of the box (which holds whatever size the head is shown at), not worked out. */
      var one = heads[readings[cur].leaves[0].base];
      var around = one.el.getBoundingClientRect();
      lift = around.height ? ((baseline(one.base) - around.top) / around.height - 0.5) * tall(one.el) : 0.3 * em;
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
        word.h = tall(word.el);
      });
      return true;
    }

    // Where each word is while the figure is a sentence: on its twin in the hidden paragraph, written on the
    // same line as it to a part of a pixel. The lines of that paragraph also give the order of leaving: the
    // last line first, and a line all at once, so that no word has to pass through another.
    function place() {
      var box = tree.getBoundingClientRect();
      scale = parseFloat(getComputedStyle(sentence).fontSize) / em;
      var spots = {};
      var tops = [];
      var bases = [];
      rows = [];
      Object.keys(ghosts).forEach(function (key) {
        var r = ghosts[key].getBoundingClientRect();
        var top = Math.round(r.top);
        var line = Array.prototype.indexOf.call(sentence.children, ghosts[key].parentNode);
        if (bases[line] === undefined) bases[line] = baseline(ghosts[key].parentNode);
        spots[key] = { x: r.left + r.width / 2 - box.left, y: bases[line] - scale * lift - box.top, top: top, line: line };
        if (tops.indexOf(top) === -1) tops.push(top);
        var row = rows[line] || (rows[line] = { left: Infinity, right: -Infinity, y: spots[key].y });
        row.left = Math.min(row.left, r.left - box.left);
        row.right = Math.max(row.right, r.right - box.left);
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

      // Where the caret stands after each key. The times are the typist's; only the places depend on the page.
      written.forEach(function (item) {
        var spot = spots[item.head ? heads[item.head].from : item.key];
        var width = textWidth(item) * scale;
        var range = document.createRange();
        var count = item.node.length;
        range.setStart(item.node, 0);
        range.setEnd(item.node, count);
        var full = range.getBoundingClientRect().width || 1;
        item.cuts = [];
        for (var i = 1; i <= count; i++) {
          range.setEnd(item.node, i);
          item.cuts.push(range.getBoundingClientRect().width / full);
        }
        item.left = spot ? spot.x - width / 2 : 0;
        item.wide = width;
        item.shown = -1;
      });
      strokes = [];
      var at = 0;
      keys.forEach(function (key, i) {
        var item = written[key.word];
        at += gaps[i];
        strokes.push({ at: at, word: key.word, count: key.count, line: item.line, x: item.left + (key.count ? item.cuts[key.count - 1] * item.wide : 0) });
      });
      typeEnd = at;
      shifts = [];
    }

    // Where a word of the sentence is while the figure is a sentence: on its twin, and, while its line is being
    // typed, as far to the right as keeps what is typed of the line in the middle.
    function home(spot) {
      return spot.x + (state === "ask" ? shifts[spot.line] || 0 : 0);
    }

    // How wide the text of a word of the sentence is, and how wide its element (a head has its subscript).
    function textWidth(item) {
      return item.head ? readings[cur].leaf[item.head].bw : wordOf(item).w;
    }
    function boxWidth(item) {
      return item.head ? readings[cur].leaf[item.head].w : wordOf(item).w;
    }
    function wordOf(item) {
      for (var i = 0; i < words.length; i++) if (words[i].el === item.el) return words[i];
      return { w: 0 };
    }

    // Shows as much of the sentence as has been typed at `typeClock`, and puts the caret after it. A line is
    // centred, so what is typed of it stays in the middle and moves over as it grows.
    function type() {
      var stroke = null;
      var counts = [];
      for (var i = 0; i < strokes.length && strokes[i].at <= typeClock; i++) {
        stroke = strokes[i];
        counts[stroke.word] = stroke.count;
      }
      written.forEach(function (item, w) {
        var c = typed ? item.node.length : counts[w] || 0;
        if (c === item.shown) return;
        item.shown = c;
        var style = item.el.style;
        if (c >= item.node.length) style.clipPath = "";
        else if (!c) style.clipPath = "inset(50%)";
        else {
          // Cut off after the last letter typed; nothing is cut off above, below or before the first.
          var keep = (item.cuts[c - 1] * textWidth(item)) / (boxWidth(item) || 1);
          style.clipPath = "inset(-50% " + ((1 - keep) * 100).toFixed(2) + "% -50% -20%)";
        }
      });
      // The line being typed stands half of what is still to come to the right.
      var line = typed ? -1 : stroke ? stroke.line : 0;
      var row = rows[line];
      var at = row ? (stroke ? stroke.x : row.left) : 0;
      var shift = row ? (row.right - at) / 2 : 0;
      var moved = false;
      for (var l = 0; l < rows.length; l++) {
        var to = l === line ? shift : 0;
        if ((shifts[l] || 0) !== to) moved = true;
        shifts[l] = to;
      }
      if (caret) {
        // It blinks while it waits, stays while the letters come, and goes a little after the last.
        var there;
        if (state !== "ask" || !row) there = typeClock < typeEnd + CARET_STAY && state === "ask" && !typed;
        else if (typeClock < 0) there = (typeClock + CARET_LEAD) % (CARET_ON + CARET_OFF) < CARET_ON;
        else {
          var idle = typeClock - (stroke ? stroke.at : 0);
          there = idle < CARET_IDLE || (idle - CARET_IDLE) % (CARET_ON + CARET_OFF) >= CARET_OFF;
        }
        if (typed && state === "ask" && rows.length) {
          // After the last letter it stays where it is for a moment.
          var last = rows[rows.length - 1];
          there = typeClock < typeEnd + CARET_STAY;
          row = last;
          at = last.right;
          shift = 0;
        }
        if (row) {
          var tall = em * scale;
          caret.style.height = tall.toFixed(1) + "px";
          caret.style.transform = "translate(" + (at + shift + 0.045 * tall).toFixed(1) + "px," + (row.y - tall / 2).toFixed(1) + "px)";
        }
        caret.style.opacity = there && row ? "1" : "0";
      }
      return moved;
    }

    // The same for the question, at `askClock`.
    function typeAsk() {
      if (!askNode) return;
      var n = askNode.length;
      var c = 0;
      if (asked) c = n;
      else if (askClock !== null) while (c < n && askAt[c] <= askClock) c += 1;
      var cut = c ? askCuts[c - 1] || 1 : 0;
      var wide = ask.offsetWidth;
      if (c !== askShown) {
        askShown = c;
        ask.style.clipPath = c >= n ? "" : !c ? "inset(50%)" : "inset(-30% " + ((1 - cut) * 100).toFixed(2) + "% -30% -10%)";
        ask.style.transform = c >= n ? "" : "translateX(" + (((1 - cut) * wide) / 2).toFixed(1) + "px)";
      }
      if (!askCaret) return;
      var there = false;
      if (!asked && askClock !== null && askClock >= -ASK_LEAD && state === "ask") {
        var idle = askClock - (c ? askAt[c - 1] : -ASK_LEAD);
        there = idle < CARET_IDLE || (idle - CARET_IDLE) % (CARET_ON + CARET_OFF) >= CARET_OFF;
        if (c >= n) there = askClock < askEnd + CARET_STAY;
      }
      askCaret.style.transform = "translateX(" + (ask.offsetLeft + cut * wide + ((1 - cut) * wide) / 2 + 2).toFixed(1) + "px)";
      askCaret.style.opacity = there ? "1" : "0";
    }

    // Tells the two who has the binoculars: before a choice whoever is pointed at, after it whoever was chosen.
    function sync() {
      if (!cast) return;
      cast.hold(goal || pointed);
      cast.calm(!!goal);
      if (reduce.matches) cast.settle(performance.now());
      else wake();
    }

    var live = 0;
    var nap = 0;
    var liveBefore = 0;

    // Runs the typing and the two people, for as long as any of them has something to do; then sleeps until
    // one of them has.
    function liveTick() {
      var now = performance.now();
      var dt = Math.max(0, Math.min(50, now - liveBefore));
      liveBefore = now;
      var busy = false;
      if (state === "ask" && typeClock < typeEnd + Math.max(CUE, CARET_STAY) + 60) {
        typeClock += dt;
        if (!typed && typeClock >= typeEnd) typed = true;
        if (type()) render();
        busy = true;
      }
      if (typed && !cued && typeClock >= typeEnd + CUE) {
        cued = true;
        if (cast) cast.enter(now, FOLLOW);
      }
      if (askClock !== null && !asked) {
        askClock += dt;
        typeAsk();
        if (askClock >= askEnd + CARET_STAY) {
          asked = true;
          typeAsk();
        }
        busy = true;
      }
      var wait = cast ? cast.step(now) : Infinity;
      if (busy || wait <= 0) live = requestAnimationFrame(liveTick);
      else {
        live = 0;
        if (wait < Infinity) nap = setTimeout(wake, Math.min(wait, 4000));
      }
    }

    function wake() {
      clearTimeout(nap);
      nap = 0;
      if (live) return;
      liveBefore = performance.now();
      live = requestAnimationFrame(liveTick);
    }

    // The sentence and the question at once, in full, and the two already there: for a visitor who chooses
    // before they are, or wants less motion.
    function finishTyping() {
      typed = true;
      typeClock = Math.max(typeClock, typeEnd + Math.max(CUE, CARET_STAY) + 60);
      if (type()) render();
      asked = true;
      typeAsk();
      if (!cued) {
        cued = true;
        if (cast) cast.arrive(performance.now());
      }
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
        var hx = head.ghost ? home(head.ghost) : x;
        head.cx = head.ghost ? hx + (x - hx) * e : x;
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
          var wx = home(word.ghost);
          x = wx + (to - wx) * e;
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
        var on = Math.min(rowAt + R.length, clock + dt);
        // The words wait until the detective has let go of them, and the first Merge until he is out of the
        // way of the object.
        if (clock <= 0 && cast && !cast.loose()) on = 0;
        if (clock <= rowAt && on > rowAt && cast && !cast.clear()) on = rowAt;
        clock = on;
      } else {
        busy = false;
      }
      render();
      roost();
      frame = busy ? requestAnimationFrame(tick) : 0;
    }

    function choose(reading) {
      if (!readings[reading]) return;
      mark(reading);
      finishTyping();
      if (state === "ask") {
        state = "tree";
        cur = reading;
        clock = 0;
        stage.setAttribute("data-state", "tree");
      } else if (reading === goal) {
        again = true;
      }
      goal = reading;
      if (caret) caret.style.opacity = "0";
      if (reduce.matches) {
        cancelAnimationFrame(frame);
        frame = 0;
        cur = goal;
        next = null;
        turn = 0;
        again = false;
        clock = rowAt + readings[cur].length;
        render();
      }
      // The sentence is no longer there to stand behind, or to land on.
      if (cast) cast.calm(true);
      ground();
      sync();
      if (reduce.matches) return;
      if (!frame) {
        before = performance.now();
        frame = requestAnimationFrame(tick);
      }
    }

    /* Whoever comes under the pointer, or into focus, takes out the binoculars, and for as long as he has
       them the sentence shows what that would group (the stylesheet colours the words by [data-hint]). That
       is set going by the pointer, not held by it: one who is pointed at walks from under it (the detective
       steals up to the end of the sentence to look, the man takes another step), and does what he does to
       its end. He goes on looking for as long as the pointer stays where he was (`pin`), and a click there
       is a click on him. */
    var pin = null; // { reading, zone }
    var letGo = 0;

    // Called by the scene as the binoculars change hands; with no scene, by the pointer.
    function hint(reading) {
      if (reading) stage.setAttribute("data-hint", reading);
      else stage.removeAttribute("data-hint");
      // The name of whoever has them is shown as it is when it is pointed at, also when nobody points.
      buttons.forEach(function (b) {
        b.classList.toggle("is-holding", b.getAttribute("data-reading") === reading);
      });
    }

    function point(reading) {
      clearTimeout(letGo);
      pin = null;
      pointed = reading;
      if (!cast) hint(reading);
      sync();
    }

    function unpoint(reading) {
      if (pin && pin.reading === reading) pin = null;
      if (pointed === reading) pointed = null;
      if (!cast) hint(pointed);
      sync();
    }

    function within(zone, event) {
      return event.clientX >= zone.left && event.clientX <= zone.right && event.clientY >= zone.top && event.clientY <= zone.bottom;
    }

    buttons.forEach(function (b) {
      var reading = b.getAttribute("data-reading");
      var zone = null; // where the button was when the pointer last moved on it
      b.addEventListener("click", function () {
        choose(reading);
      });
      b.addEventListener("pointerenter", function () {
        zone = b.getBoundingClientRect();
        point(reading);
      });
      b.addEventListener("pointermove", function () {
        zone = b.getBoundingClientRect();
      });
      b.addEventListener("pointerleave", function (event) {
        if (event.pointerType === "mouse" && zone && pointed === reading && within(zone, event)) {
          pin = { reading: reading, zone: zone };
          return;
        }
        unpoint(reading);
      });
      b.addEventListener("focus", function () {
        // The keyboard does not wait for the opening.
        if (state === "ask" && !(typed && asked)) finishTyping();
        point(reading);
      });
      b.addEventListener("blur", function () {
        unpoint(reading);
      });
    });

    document.addEventListener("pointermove", function (event) {
      if (!pin || within(pin.zone, event)) return;
      // The pointer has left where he was. It may be on its way to where he is now, so he is let go a
      // moment later, unless it gets there.
      var who = pin.reading;
      pin = null;
      clearTimeout(letGo);
      letGo = setTimeout(function () {
        unpoint(who);
      }, 420);
    });
    // The two notice the pointer when it comes near them.
    if (cast) {
      document.addEventListener(
        "pointermove",
        function (event) {
          if (event.pointerType !== "mouse" || reduce.matches || !ready) return;
          if (cast.pointer({ x: event.clientX, y: event.clientY }, performance.now())) wake();
        },
        { passive: true }
      );
      document.documentElement.addEventListener("pointerleave", function () {
        if (cast.pointer(null) && ready && !reduce.matches) wake();
      });
    }
    document.addEventListener("click", function (event) {
      if (!pin || !within(pin.zone, event)) return;
      if (event.target.closest && event.target.closest("a, button, input, summary, label")) return;
      choose(pin.reading);
    });
    window.addEventListener(
      "scroll",
      function () {
        if (pin) unpoint(pin.reading);
      },
      { passive: true }
    );

    /* The letters of the sentence, a line at a time, in pixels from the left and top of `box`: the two sides
       of each, the top of its ink and the line it stands on. The detective puts a foot on one and a hand on
       another, and a bird lands on one. A letter's box comes from the page and the height of its ink from the
       typeface. */
    var crests = {};
    var CREST = 160; // the size a letter is drawn at to be looked at, in pixels
    // How far a letter gives under the detective's weight: the one under his hand sinks (a part of the size of
    // the type) and tips (degrees), the one under his foot is pressed flatter (a part of its height).
    var GIVES = { dip: 0.027, tip: 2, flat: 0.066 };

    /* Where something could rest on a letter: its highest ink between two parts of its width (0 at its left
       side, 1 at its right). A browser tells the box of a letter and how high its ink goes, but not where;
       so the letter is drawn, once, and looked at. Gives how far along the box that place is (the middle of
       it, where it is flat) and how far above the line, as a part of the size of the type. */
    function crest(ch, style, from, to) {
      var key = [style.fontStyle, style.fontWeight, style.fontFamily, ch, from, to].join("|");
      if (crests[key]) return crests[key];
      var font = style.fontStyle + " " + style.fontWeight + " " + CREST + "px " + style.fontFamily;
      var canvas = document.createElement("canvas");
      var g = canvas.getContext("2d");
      g.font = font;
      var wide = g.measureText(ch).width;
      var whole = g.measureText(ch).actualBoundingBoxAscent / CREST; // how high its ink goes at all
      var pad = Math.round(CREST / 4);
      var base = Math.round(CREST * 1.1);
      canvas.width = Math.ceil(wide) + 2 * pad;
      canvas.height = base;
      g = canvas.getContext("2d");
      g.font = font;
      g.fillText(ch, pad, base);
      var x0 = Math.floor(pad + from * wide);
      var w = Math.max(1, Math.ceil(pad + to * wide) - x0);
      var data = g.getImageData(x0, 0, w, base).data;
      function inked(x, y) {
        return data[4 * (y * w + x) + 3] > 127;
      }
      var top = -1;
      for (var y = 0; y < base && top < 0; y++) for (var x = 0; x < w; x++) if (inked(x, y)) top = y;
      var found = { at: (from + to) / 2, up: 0 };
      if (top >= 0) {
        // What is within a hundredth of the size of the top is the flat of it.
        var left = w;
        var right = -1;
        for (y = top; y < Math.min(base, top + Math.max(1, Math.round(CREST / 100))); y++)
          for (x = 0; x < w; x++)
            if (inked(x, y)) {
              left = Math.min(left, x);
              right = Math.max(right, x);
            }
        // Looking tells the height to a pixel of the drawing. Where the place is the top of the letter
        // itself, the browser knows it better.
        var up = (base - top) / CREST;
        found = { at: (x0 + (left + right + 1) / 2 - pad) / (wide || 1), up: Math.abs(up - whole) < 0.012 ? whole : up };
      }
      // Before the typeface has come, what was drawn was another one.
      if (ready) crests[key] = found;
      return found;
    }

    // The place on a letter of the sentence, as `skyline` gives them, where something can rest: in pixels.
    function restOn(gl, from, to) {
      var style = getComputedStyle(sentence);
      var c = crest(gl.ch, style, from, to);
      return { x: gl.l + c.at * (gl.r - gl.l), t: gl.b - c.up * parseFloat(style.fontSize) };
    }

    var ink = null;
    function skyline(box) {
      var style = getComputedStyle(sentence);
      if (!ink) ink = document.createElement("canvas").getContext("2d");
      ink.font = style.fontStyle + " " + style.fontWeight + " " + style.fontSize + " " + style.fontFamily;
      var range = document.createRange();
      return Array.prototype.map.call(sentence.children, function (line) {
        var base = baseline(line) - box.top;
        var glyphs = [];
        var walk = document.createTreeWalker(line, NodeFilter.SHOW_TEXT, null);
        for (var node = walk.nextNode(); node; node = walk.nextNode()) {
          for (var i = 0; i < node.length; i++) {
            var ch = node.data.charAt(i);
            if (!ch.trim()) continue;
            range.setStart(node, i);
            range.setEnd(node, i + 1);
            var r = range.getBoundingClientRect();
            if (r.width)
              glyphs.push({
                ch: ch,
                l: r.left - box.left,
                r: r.right - box.left,
                t: base - ink.measureText(ch).actualBoundingBoxAscent,
                b: base,
                // Which word it is in, and where in it: for a letter that has to be moved by itself.
                word: node.parentNode.getAttribute("data-g"),
                at: i,
              });
          }
        }
        return glyphs;
      });
    }

    /* The far end of the sentence, for the detective: where the last line ends, where a foot can go on the
       last letter of it that is tall enough (so not the full stop), and where a hand can go on the last
       letter of the line above, towards his side of it. */
    function nookOf(lines) {
      var last = lines[lines.length - 1];
      var above = lines[lines.length - 2];
      if (!last || !above || !last.length || !above.length) return null;
      var tall = 0;
      last.forEach(function (gl) {
        tall = Math.max(tall, gl.b - gl.t);
      });
      var step = null;
      last.forEach(function (gl) {
        if (gl.b - gl.t >= 0.45 * tall) step = gl;
      });
      if (!step) return null;
      var hand = above[above.length - 1];
      leant = { foot: { gl: step, on: restOn(step, 0.15, 0.85) }, hand: { gl: hand, on: restOn(hand, 0.4, 1) } };
      return { end: last[last.length - 1].r, step: leant.foot.on, rest: leant.hand.on };
    }

    /* The two letters the detective leans on give under him: the page is told how far each is pressed (0 not
       at all, 1 by his weight) and says how far the place he touches on each has moved, in pixels. The one
       under his hand sinks and tips towards him, about the near end of its foot; the one under his foot is
       pressed flatter. A letter that moves is taken out of its word, into an element of its own: the text
       before it stays the node it was, which is what the typing of the sentence holds on to. */
    var leant = null;
    function letterOf(gl) {
      if (!gl.word) return null;
      var host = tree.querySelector('[data-h="' + gl.word + '"] .hb') || tree.querySelector('[data-w="' + gl.word + '"]');
      if (!host) return null;
      var el = host.querySelector(".lt");
      if (el) return +el.getAttribute("data-at") === gl.at ? el : null;
      var text = host.firstChild;
      if (!text || text.nodeType !== 3 || host.childNodes.length !== 1 || gl.at >= text.length) return null;
      var rest = gl.at ? text.splitText(gl.at) : text;
      if (rest.length > 1) rest.splitText(1);
      el = document.createElement("span");
      el.className = "lt";
      el.setAttribute("data-at", gl.at);
      host.insertBefore(el, rest);
      el.appendChild(rest);
      return el;
    }
    function press(hand, foot) {
      var moved = { hand: { x: 0, y: 0 }, foot: { x: 0, y: 0 } };
      if (!leant || state !== "ask") {
        Array.prototype.forEach.call(tree.querySelectorAll(".lt"), function (el) {
          el.style.transform = "";
        });
        return moved;
      }
      var em = parseFloat(getComputedStyle(sentence).fontSize);
      [
        ["hand", hand],
        ["foot", foot],
      ].forEach(function (pair) {
        var it = leant[pair[0]];
        var by = pair[1];
        var el = Math.abs(by) > 0.0005 || it.el ? it.el || (it.el = letterOf(it.gl)) : null;
        if (!el) return;
        if (Math.abs(by) <= 0.0005) {
          el.style.transform = "";
          return;
        }
        /* The line the letter stands on, from the top of its own box: what it turns about, or is pressed to.
           A word of the sentence is a head drawn larger, so a length inside it is not the length that is
           seen: `size` is how many times larger. */
        if (it.base === undefined) {
          el.style.transform = "";
          it.size = em / (parseFloat(getComputedStyle(el).fontSize) || em);
          it.base = (baseline(el) - el.getBoundingClientRect().top) / it.size;
        }
        var high = it.gl.b - it.on.t; // how far above that line he touches it
        if (pair[0] === "hand") {
          var dip = GIVES.dip * em * by;
          var tip = GIVES.tip * by;
          var c = Math.cos(tip * RAD);
          var n = Math.sin(tip * RAD);
          var along = it.on.x - it.gl.l;
          el.style.transformOrigin = "0 " + it.base.toFixed(2) + "px";
          el.style.transform = "translateY(" + (dip / it.size).toFixed(3) + "px) rotate(" + tip.toFixed(3) + "deg)";
          moved.hand = { x: along * (c - 1) + high * n, y: dip + along * n + high * (1 - c) };
        } else {
          var flat = GIVES.flat * by;
          el.style.transformOrigin = "50% " + it.base.toFixed(2) + "px";
          el.style.transform = "scaleY(" + (1 - flat).toFixed(4) + ")";
          moved.foot = { x: 0, y: flat * high };
        }
      });
      return moved;
    }

    var origin = { x: 0, y: 0 }; // the corner of the figure, from the corner of the picture of the two
    var letter = null; // where a bird can land on the sentence

    // Puts the scene where it belongs and tells it what is around it. In the wide layout the scene lies over
    // the stage: the two stand either side of the figure, on the floor the workspace rests on, and while the
    // figure is a sentence the detective can spy from the far end of it.
    function ground() {
      if (!cast) return;
      var over = getComputedStyle(seg).position === "absolute";
      var room = tree.getBoundingClientRect();
      if (over) {
        var floor = (picture.getBoundingClientRect().height * (TALL - 4)) / TALL;
        seg.style.top = (room.top - stage.getBoundingClientRect().top + y0 + lift - floor).toFixed(2) + "px";
      } else seg.style.top = "";
      var box = picture.getBoundingClientRect();
      origin = { x: room.left - box.left, y: room.top - box.top };
      var lines = state === "ask" ? skyline(box) : null;
      var first = lines && lines[0] ? lines[0][0] : null;
      var on = first ? restOn(first, 0.05, 0.6) : null;
      letter = on ? { x: on.x, y: on.t } : null;
      // What the man reads: the line the sentence begins with.
      var text = sentence.firstElementChild.getBoundingClientRect();
      var pad = 0.75 * parseFloat(getComputedStyle(seg).fontSize);
      var q = over && ask ? ask.parentNode.getBoundingClientRect().left + ask.offsetLeft - box.left : null;
      cast.fit({
        look: { x: text.left + text.width / 2 - box.left, y: text.top + text.height / 2 - box.top },
        read:
          state === "ask"
            ? Array.prototype.map.call(sentence.children, function (line) {
                var r = line.getBoundingClientRect();
                return { x0: r.left - box.left, x1: r.right - box.left, y: r.top + r.height / 2 - box.top };
              })
            : null,
        clear: over ? [origin.x - pad, origin.x + room.width + pad] : null,
        nook: over && lines ? nookOf(lines) : (leant = null),
        press: press,
        keep: q === null ? null : [q, q + ask.offsetWidth],
        row: over ? [origin.x + rowSpan[0], origin.x + rowSpan[1]] : null,
      });
      roost();
    }

    // Where the bird the man looks at can land: on the first letter of the sentence, and, when the object for
    // the man's reading has been built, on top of it. Until then it has nowhere to land there.
    function roost() {
      if (!cast) return;
      var R = readings.b;
      if (state === "ask" || !R) return cast.perch(state === "ask" ? letter : null, true);
      cast.perch(
        { x: origin.x + R.root.x, y: origin.y + y0 - R.root.lv[R.made.length] * R.dy },
        cur === "b" && !next && !again && clock >= rowAt + R.length - 150
      );
    }

    // In the wide layout the sentence stands on the floor the two people stand on. The stylesheet puts it
    // there for the typeface it expects; this seats the last line on the floor whatever the typeface.
    function seat() {
      sentence.style.translate = "";
      if (!cast || getComputedStyle(seg).position !== "absolute" || !sentence.lastElementChild) return;
      var off = tree.getBoundingClientRect().top + y0 + lift - baseline(sentence.lastElementChild);
      if (Math.abs(off) > 0.02) sentence.style.translate = "0 " + off.toFixed(2) + "px";
    }

    function refresh() {
      if (!measure()) return;
      seat();
      if (askNode) {
        var range = document.createRange();
        range.setStart(askNode, 0);
        range.setEnd(askNode, askNode.length);
        var full = range.getBoundingClientRect().width || 1;
        askCuts = [];
        for (var i = 1; i <= askNode.length; i++) {
          range.setEnd(askNode, i);
          askCuts.push(range.getBoundingClientRect().width / full);
        }
        askShown = -1;
        typeAsk();
      }
      if (state === "ask") {
        place();
        type();
      }
      render();
      ground();
      if (cast && reduce.matches) cast.settle(performance.now());
      else if (cast && ready) wake();
    }

    stage.setAttribute("data-state", "ask");
    // Nothing has been chosen yet, so neither caption is there to be read out.
    sets.forEach(function (s) {
      s.hidden = true;
    });
    tree.classList.add("is-live");
    var ready = false;
    refresh();
    if ("ResizeObserver" in window) new ResizeObserver(refresh).observe(stage);
    window.addEventListener("resize", refresh);

    // The two go about their business only while they can be seen.
    if (cast && "IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        cast.seen(entries[entries.length - 1].isIntersecting);
        if (ready && !reduce.matches) wake();
      }).observe(stage);
    }

    // A visitor who does not want to wait clicks on the sentence, and everything is there.
    tree.parentNode.addEventListener("click", function () {
      if (state !== "ask" || (typed && asked)) return;
      finishTyping();
      if (!reduce.matches) wake();
    });

    // The words are placed by their measured size, so they wait for the typefaces (but not for long).
    function begin() {
      if (ready) return;
      ready = true;
      refresh();
      stage.classList.add("is-ready");
      if (reduce.matches) {
        finishTyping();
        sync();
      } else wake();
    }
    // If the typefaces arrive after the wait, the words are measured again.
    if (document.fonts && document.fonts.ready)
      document.fonts.ready.then(function () {
        if (ready) refresh();
        else begin();
      });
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

  /* ---------- 4. The pictures beside the papers ---------- */

  /* A picture is drawn when it comes into view, and what it is about plays again when its entry is pointed at,
     reached with the keyboard, or when the picture itself is touched. The moments are written on the parts of
     each drawing (--t, in seconds) and the stylesheet does the drawing; this only says when, and counts a number up
     while it arrives. Under reduced motion a picture is simply there. */
  function initPictures(figs) {
    if (reduce.matches || !("IntersectionObserver" in window)) {
      // The stylesheet keeps a picture out of sight until it has a state; this one says it stays as it is.
      figs.forEach(function (fig) {
        fig.classList.add("is-still");
      });
      return;
    }
    var LEAD = 0.25; // seconds a second showing takes to clear what it draws again (the stylesheet has the same)
    var COUNT = 0.7; // seconds a number takes to count up
    var TURN = 380; // pictures that come into view together start this many milliseconds apart, from the top
    var next = 0;

    var shows = figs.map(function (fig) {
      var art = fig.firstElementChild;
      var entry = fig.closest(".pub") || fig;
      var idea = (art && parseFloat(art.style.getPropertyValue("--i"))) || 0;
      var end = (art && parseFloat(art.style.getPropertyValue("--n"))) || 2;
      var counts = [].slice.call(fig.querySelectorAll("[data-count]")).map(function (el) {
        return {
          el: el,
          to: Number(el.getAttribute("data-count")),
          unit: el.getAttribute("data-unit") || "",
          at: parseFloat(el.style.getPropertyValue("--t")) || 0
        };
      });
      var busy = Infinity; // until when the picture is playing; nothing starts it again before that
      var run = 0;

      // The numbers follow the same clock as the drawing: `from` is where on it this showing starts.
      function count(from) {
        var mine = ++run;
        var began = performance.now();
        (function tick(now) {
          if (mine !== run) return;
          var clock = from + (now - began) / 1000;
          var live = false;
          counts.forEach(function (c) {
            var p = Math.min(1, (clock - c.at) / COUNT);
            if (p < 1) live = true;
            if (p < 0) return; // not its moment yet: it is out of sight, or on its way out with the old figure
            c.el.textContent = Math.round(c.to * (1 - Math.pow(1 - p, 3))) + c.unit;
          });
          if (live) requestAnimationFrame(tick);
        })(began);
      }

      function show(again) {
        var from = again ? idea - LEAD : 0;
        fig.classList.remove("is-wait", "is-play", "is-again");
        void fig.offsetWidth; // the drawing starts over only once the browser has seen the state gone
        fig.classList.add(again ? "is-again" : "is-play");
        busy = performance.now() + (end - from) * 1000;
        if (counts.length) count(from);
      }

      function again() {
        if (performance.now() > busy) show(true);
      }

      fig.classList.add("is-wait");
      entry.addEventListener("pointerenter", function (event) {
        if (event.pointerType !== "touch") again();
      });
      entry.addEventListener("focusin", function (event) {
        if (!entry.contains(event.relatedTarget)) again();
      });
      fig.addEventListener("click", again);
      return show;
    });

    // One observer for all of them: a browser reports several observers in no order one can count on.
    var seen = new IntersectionObserver(
      function (entries) {
        entries
          .filter(function (e) {
            return e.isIntersecting;
          })
          .sort(function (a, b) {
            return a.boundingClientRect.top - b.boundingClientRect.top;
          })
          .forEach(function (e) {
            seen.unobserve(e.target);
            var now = performance.now();
            var wait = Math.max(0, next - now);
            next = now + wait + TURN;
            setTimeout(shows[figs.indexOf(e.target)], wait, false);
          });
      },
      { threshold: 0.5 }
    );
    figs.forEach(function (fig) {
      seen.observe(fig);
    });
  }

  function init() {
    document.querySelectorAll("[data-ambiguity]").forEach(initAmbiguity);
    document.querySelectorAll("[data-signature]").forEach(initSignature);
    document.querySelectorAll("a[data-video]").forEach(initVideo);
    initPictures([].slice.call(document.querySelectorAll(".pub-fig")));
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
