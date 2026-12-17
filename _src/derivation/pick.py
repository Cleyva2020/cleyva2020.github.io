"""Keeps the derivations that converge and writes them as _data/derivation.json.

For each one: the starting workspace, then the set that Merge formed at each step (the item of the workspace
that was not there the step before), and the externalization. Nothing is added or reordered.

    python3 pick.py report.json ../../_data/derivation.json
"""
import json
import sys

# Which reading of the sentence a derivation is, by the entry of "with" it starts from: the one that goes with
# a verb phrase, or the one that goes with a noun.
READINGS = {"with_θ:v": "a", "with_θ:θRnoun": "b"}


def main(src, dst):
    report = json.load(open(src, encoding="utf-8"))
    tally = {"workspaces": len(report["workspaces"]), "derivations": 0, "found": 0, "blocked": 0, "errors": 0}
    readings = {}
    for ws in report["workspaces"]:
        for d in ws["derivations"]:
            tally["derivations"] += 1
            if "blocked" in d:
                tally["blocked"] += 1
            if "error" in d:
                tally["errors"] += 1
            if "found" not in d:
                continue
            tally["found"] += 1
            name = next(READINGS[h] for h in ws["heads"] if h in READINGS)
            if name in readings:
                raise SystemExit("two derivations converge for reading " + name)
            steps = []
            before = set(ws["heads"])
            for step in d["steps"]:
                new = [i for i in step["items"] if i not in before]
                if len(new) != 1:
                    raise SystemExit("%s: expected one new item, found %r" % (step["ws"], new))
                steps.append({"ws": step["ws"], "merge": new[0]})
                before = set(step["items"])
            if steps[-1]["merge"] != d["so"]:
                raise SystemExit("the last step is not the object that was externalized")
            readings[name] = {
                "initial": ws["heads"],
                "steps": steps,
                "ext": d["ext"],
                "spellout": d["spellout"],
            }
    out = {
        "sentence": " ".join(report["words"]),
        "parser": "SMT parser, Sandiway Fong, https://sandiway.arizona.edu/smtparser/index.html",
        "tally": tally,
        "readings": dict(sorted(readings.items())),
    }
    with open(dst, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)
        f.write("\n")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
