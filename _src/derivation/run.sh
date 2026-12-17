#!/usr/bin/env bash
# Runs Sandiway Fong's SMT parser on the sentence of the home page and rewrites _data/derivation.json from
# what it reports. The parser is not part of this repository: give the folder that holds its three files
# (code_English.prolog, core.qlf, lex.prolog). Needs Docker and Python 3.
#   _src/derivation/run.sh "/path/to/english parser"
set -euo pipefail
PARSER=${1:?give the folder that holds the parser}
HERE=$(cd "$(dirname "$0")" && pwd)
ROOT=$(cd "$HERE/../.." && pwd)
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT
cp "$PARSER/code_English.prolog" "$PARSER/core.qlf" "$PARSER/lex.prolog" "$WORK/"

docker build -q -t smtparser-env:10.0.2 "$HERE" >/dev/null

# "detective" and "binoculars" are not in the parser's lexicon; addNoun/1 is its own way of adding a noun for
# one session. retract(no_fill) asks for the long report, which lists every step of every derivation.
GOAL="retract(no_fill),addNoun(detective),addNoun(binoculars)"
GOAL="$GOAL,forall(parse([the,detective,saw,the,man,with,binoculars],_,_),true),write_html_output('report.html')"
docker run --rm -v "$WORK":/work -w /work smtparser-env:10.0.2 \
  swipl -s code_English.prolog -g "$GOAL" -t halt >"$HERE/record.log" 2>&1

python3 "$HERE/report2json.py" "$WORK/report.html" "$WORK/report.json"
python3 "$HERE/pick.py" "$WORK/report.json" "$ROOT/_data/derivation.json"
