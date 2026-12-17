#!/usr/bin/env python3
"""Writes two of the drawings beside the papers: _includes/visuals/trees.html and ranker.html.

    python3 _src/visuals/make.py

A drawing is an SVG 160 units wide. Each part carries its moment in seconds (--t) and how long it takes (--s), and
a class that says how it arrives: a-draw (along its length) or a-pop. The parts marked "re" play again when the
entry is pointed at; on the drawing, --i is the moment that second showing starts from and --n the moment the
picture is done. The stylesheet and initPictures (assets/js/site.js) do the rest.

trees.html is made from the two finished objects of the home page. object-a.txt and object-b.txt are what
_src/derivation/static-coordinates.js prints with "The detective" chosen and with "The man" chosen; the order the
branches are drawn in is the order of the Merge steps in _data/derivation.json, and the script stops if an object
and its steps do not agree. The third drawing, attack.html, is words and is written by hand.
"""
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(REPO, "_includes", "visuals")

# The heads of a finished object from left to right. C is not in the workspace: it comes with the last step.
HEADS = ["C", "INFL", "detective", "v", "see", "man", "with", "binoculars"]
PHRASE = ("with", "binoculars")  # the phrase the two readings disagree about


# ---------- the markup ----------

def n(v):
    s = "%.1f" % v
    return s[:-2] if s.endswith(".0") else s


def sec(v):
    return ("%.2f" % v).rstrip("0").rstrip(".") or "0"


def classes(*names):
    return ' class="' + " ".join(x for x in names if x) + '"'


def moment(t, s):
    return ' style="--t:%s;--s:%s"' % (sec(t), sec(s))


def line(a, b, t, s=0.36, hot=False, re_=False, quiet=False):
    """A stroke drawn from a to b."""
    names = classes("is-quiet" if quiet else "", "a-draw", "re" if re_ else "", "is-hot" if hot else "")
    return '<path%s%s pathLength="1" d="M%s %sL%s %s" />' % (names, moment(t, s), n(a[0]), n(a[1]), n(b[0]), n(b[1]))


def stroke(d, t, s, re_=False, quiet=False):
    """A stroke along any path."""
    names = classes("is-quiet" if quiet else "", "a-draw", "re" if re_ else "")
    return '<path%s%s pathLength="1" d="%s" />' % (names, moment(t, s), d)


def dot(p, t, r=1.6, hot=False, re_=False, kind="dot"):
    names = classes(kind, "a-pop", "re" if re_ else "", "is-hot" if hot else "")
    return '<circle%s%s cx="%s" cy="%s" r="%s" />' % (names, moment(t, 0.3), n(p[0]), n(p[1]), n(r))


def write(name, comment, parts, height, idea, end):
    head = "{%%- comment -%%}\n%s\n{%%- endcomment -%%}\n" % comment.strip("\n")
    svg = '<svg viewBox="0 0 160 %s" style="--i:%s;--n:%s" aria-hidden="true" focusable="false">\n' % (n(height), sec(idea), sec(end))
    svg += "".join("  " + part + "\n" for part in parts) + "</svg>\n"
    with open(os.path.join(OUT, name + ".html"), "w") as f:
        f.write(head + svg)
    print("%s.html: %d parts, %s units high, done at %ss" % (name, len(parts), n(height), sec(end)))


# ---------- 1. The two objects of "Processing Structural Ambiguity in Minimalist Grammar" ----------

def read_object(path):
    """The branches of a finished object: (in the phrase?, parent, child), each a point of the 100 x 68 box."""
    branches = []
    for row in open(path):
        m = re.match(r'<line( class="is-pp")? x1="([\d.]+)" y1="([\d.]+)" x2="([\d.]+)" y2="([\d.]+)"', row)
        if m:
            x1, y1, x2, y2 = (float(v) for v in m.groups()[1:])
            branches.append((bool(m.group(1)), (x1, y1), (x2, y2)))
    return branches


def merge_steps(reading):
    """The heads in the set each Merge step forms, in the parser's order."""
    data = json.load(open(os.path.join(REPO, "_data", "derivation.json")))
    return [frozenset(item.split("_")[0] for item in re.findall(r"[^{},\s]+", step["merge"])) for step in data["readings"][reading]["steps"]]


def trees():
    K, GAP, LEFT, TOP, R = 0.945, 8.0, 2.0, 2.5, 1.7  # scale, room between the two, margins, a head's radius
    FIRST, STEP, DRAW = 0.5, 0.21, 0.36  # when the first Merge is drawn, the time between steps, one step
    objects = {r: read_object(os.path.join(HERE, "object-%s.txt" % r)) for r in "ab"}

    def box(branches):
        xs = [p[0] for _, a, b in branches for p in (a, b)]
        ys = [p[1] for _, a, b in branches for p in (a, b)]
        return min(xs), max(xs), min(ys), max(ys)

    ax0, ax1, ay0, _ = box(objects["a"])
    bx0, _, by0, _ = box(objects["b"])
    origin = {"a": (LEFT - ax0 * K, TOP - ay0 * K), "b": (LEFT + (ax1 - ax0) * K + GAP - bx0 * K, TOP - by0 * K)}

    strokes, dots = [], []
    end = bottom = 0
    for r in "ab":
        ox, oy = origin[r]

        def at(p):
            return ox + p[0] * K, oy + p[1] * K

        kids = {}
        for in_phrase, parent, child in objects[r]:
            kids.setdefault(parent, []).append((child, in_phrase))
        below = {child for pairs in kids.values() for child, _ in pairs}
        leaves = sorted(p for p in below if p not in kids)
        assert len(leaves) == len(HEADS), "object %s: %d heads, expected %d" % (r, len(leaves), len(HEADS))
        name = dict(zip(leaves, HEADS))

        def heads_under(node):
            if node in name:
                return frozenset([name[node]])
            return frozenset().union(*[heads_under(child) for child, _ in kids[node]])

        node_of = {heads_under(node): node for node in kids}
        for i, leaf in enumerate(p for p in leaves if name[p] != "C"):
            x, y = at(leaf)
            bottom = max(bottom, y + R)
            dots.append(dot((x, y), 0.05 * i, R, hot=name[leaf] in PHRASE))
        for j, heads in enumerate(merge_steps(r)):
            assert heads in node_of, "object %s has no set for step %d of the derivation" % (r, j + 1)
            node = node_of[heads]
            t = FIRST + STEP * j
            end = max(end, t + DRAW)
            for child, in_phrase in kids[node]:
                strokes.append(line(at(child), at(node), t, DRAW, hot=in_phrase, re_=True))
            if "C" in heads:
                dots.append(dot(at(leaves[0]), t + 0.1, R, re_=True))
    comment = """
  The two objects the parser builds for "The detective saw the man with binoculars", as on the home page: on the
  left the phrase is merged with the verb phrase, on the right with the noun. The dots are the heads; the branches
  are drawn a Merge at a time, in the order of _data/derivation.json, so the phrase (in the accent) joins late on
  the left and first on the right. C comes with the last step. Written by _src/visuals/make.py.
"""
    write("trees", comment, strokes + dots, bottom + 0.9, FIRST, end + 0.1)


# ---------- 2. The model of the ICAART paper ----------

def ranker():
    strokes, dots = [], []
    # The derivations the parser hands over, here two: ((a b) c) and (a (b c)), the leaves in the same columns.
    a, b, c = 2.0, 13.0, 24.0

    def with_the_one_before(top, t):
        low, mid = top + 20, top + 10
        pair = ((a + b) / 2, mid)
        root = ((pair[0] + c) / 2, top)
        return ([line((a, low), pair, t + 0.2), line((b, low), pair, t + 0.2), line(pair, root, t + 0.38), line((c, mid), root, t + 0.38)],
                [dot((a, low), t), dot((b, low), t + 0.05), dot((c, mid), t + 0.1)])

    def with_the_one_after(top, t):
        low, mid = top + 20, top + 10
        pair = ((b + c) / 2, mid)
        root = ((a + pair[0]) / 2, top)
        return ([line((b, low), pair, t + 0.2), line((c, low), pair, t + 0.2), line((a, mid), root, t + 0.38), line(pair, root, t + 0.38)],
                [dot((a, mid), t), dot((b, low), t + 0.05), dot((c, low), t + 0.1)])

    for part, ds in (with_the_one_before(3, 0.0), with_the_one_after(39, 0.1)):
        strokes += part
        dots += ds

    # The wires into the network, and the network: two cells in, three between, one out.
    IN, MID, LAST = 50.0, 66.0, 82.0
    ins, mids, out = [13.0, 49.0], [11.0, 31.0, 51.0], 31.0
    wires = [line((30, y), (IN - 2.6, y), 0.72, 0.3, quiet=True) for y in ins]
    net = [line((IN, y), (MID, m), 1.0, 0.32, re_=True, quiet=True) for y in ins for m in mids]
    net += [line((MID, m), (LAST, out), 1.32, 0.32, re_=True, quiet=True) for m in mids]
    cells = [dot((IN, y), 0.92, 2.0, kind="cell") for y in ins] + [dot((MID, m), 0.98 + 0.04 * i, 2.0, kind="cell") for i, m in enumerate(mids)]
    cells.append(dot((LAST, out), 1.6, 2.2, re_=True))
    arrow = [stroke("M87 31H104", 1.72, 0.26, re_=True), stroke("M100.4 27.6 104 31 100.4 34.4", 1.9, 0.18, re_=True)]

    # The one that is chosen, large and in the accent: the first of the two.
    A, B, C, top, T = 114.0, 136.0, 158.0, 11.0, 2.05
    pair = ((A + B) / 2, top + 20)
    root = ((pair[0] + C) / 2, top)
    chosen = [line((A, top + 40), pair, T + 0.15, hot=True, re_=True), line((B, top + 40), pair, T + 0.15, hot=True, re_=True),
              line(pair, root, T + 0.36, hot=True, re_=True), line((C, top + 20), root, T + 0.36, hot=True, re_=True)]
    chosen_dots = [dot((A, top + 40), T, 2.0, hot=True, re_=True), dot((B, top + 40), T + 0.05, 2.0, hot=True, re_=True), dot((C, top + 20), T + 0.1, 2.0, hot=True, re_=True)]
    comment = """
  The model of "A Cognitively Plausible Neural-Symbolic Model for Syntactic Disambiguation in Minimalist Grammar":
  the parser hands over the derivations of a sentence (here two, which differ in where the middle word goes), a
  network scores them, and one is chosen. A sketch of the model, not a result. The choice (the wires of the network,
  the arrow and the chosen object) plays again when the entry is pointed at. Written by _src/visuals/make.py.
"""
    write("ranker", comment, strokes + wires + net + arrow + chosen + dots + cells + chosen_dots, 62.5, 1.0, T + 0.36 + 0.36 + 0.1)


if __name__ == "__main__":
    trees()
    ranker()
