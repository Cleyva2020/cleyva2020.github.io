"""Turns the SMT parser's HTML report (write_html_output/1) into JSON.

The report lists, for each starting workspace, every derivation the parser tried: the workspace after each
structure-building operation, and what became of the result at externalization.

    python3 report2json.py report.html report.json
"""
import html
import json
import re
import sys


def clean(fragment):
    t = fragment
    t = re.sub(r"<button onclick=show\(\[.*?\]\)>.*?</button>", "", t, flags=re.S)
    # FormSet is printed with green braces and a green comma.
    t = re.sub(r"<span style=color:green><b>\{</b></span>", "⦃", t)
    t = re.sub(r"<span style=color:green><b>\}</b></span>", "⦄", t)
    t = re.sub(r"<span style=color:green><b>,</b></span>", ", ", t)
    t = re.sub(r"<sub>(.*?)</sub>", lambda m: m.group(1) if m.group(1).startswith("_") else "_" + m.group(1), t)
    t = re.sub(r"<[^>]+>", "", t)
    # The items of a workspace are set apart by em spaces (U+2003).
    return html.unescape(t).replace(chr(0x2003), "\t")


def features(text):
    """v_see:_θ:_pst -> v_see:θ:pst (the report puts each feature in a <sub> of its own)."""
    return re.sub(r":_", ":", text)


def items(text):
    return [features(p.strip()) for p in text.split("\t") if p.strip() and p.strip() != "[gray]"]


KEYS = {"INT/EXT": "so", "EXT": "ext", "Spellout": "spellout", "Parse found": "found", "Blocked": "blocked",
        "Error": "error"}


def parse(path):
    s = open(path, encoding="utf-8").read()
    body = s[s.index("<div class=chunk><br><b>Words:"):]
    lines = []
    for m in re.finditer(r"<summary>(.*?)</summary>|<div class=chunk>(.*?)</div>", body, flags=re.S):
        raw = m.group(1) if m.group(1) is not None else m.group(2)
        lines.append((m.group(1) is not None, clean(raw).strip()))

    out = {"words": None, "workspaces": []}
    ws = None
    cur = None
    for is_summary, text in lines:
        if text.startswith("Words:"):
            out["words"] = text[len("Words:"):].split()
            continue
        m = re.match(r"Initial WS (\d+):(.*)", text, flags=re.S)
        if m:
            ws = {"n": int(m.group(1)), "heads": items(m.group(2)), "derivations": []}
            out["workspaces"].append(ws)
            cur = None
            continue
        m = re.match(r"(WS (\d+)|Final WS):(.*)", text, flags=re.S)
        if m:
            # A derivation opens with a <summary> line, or after the one before it has reached its outcome.
            if is_summary or cur is None or cur["closed"]:
                cur = {"steps": [], "closed": False}
                ws["derivations"].append(cur)
            cur["steps"].append({"ws": m.group(1), "items": items(m.group(3))})
            continue
        m = re.match(r"(INT/EXT|EXT|Spellout|Parse found|Blocked|Error):(.*)", text, flags=re.S)
        if m and cur is not None:
            cur[KEYS[m.group(1)]] = features(" ".join(m.group(2).split()))
            cur["closed"] = True
            continue
        if text:
            sys.stderr.write("not understood: %r\n" % text[:80])
    for w in out["workspaces"]:
        for d in w["derivations"]:
            del d["closed"]
    return out


if __name__ == "__main__":
    with open(sys.argv[2], "w", encoding="utf-8") as f:
        json.dump(parse(sys.argv[1]), f, ensure_ascii=False, indent=1)
