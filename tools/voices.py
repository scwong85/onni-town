#!/usr/bin/env python3
"""Every person's lines in a story, together, so that you can hear whether they sound like one person.
   python3 tools/voices.py [ronja] [who]     without `who`: only the counts."""
import re, sys
from collections import defaultdict
from pathlib import Path

story, who = (sys.argv[1:] + ["ronja", ""][len(sys.argv) - 1:])[:2]
said = defaultdict(list)
for f in sorted((Path(__file__).parent.parent / "story" / story).glob("*.txt"), key=lambda f: (int((re.match(r"\d+", f.stem) or [0])[0]), f.stem)):
    for line in f.read_text(encoding="utf-8").splitlines():
        s = re.sub(r"^\s*(\[[^\]]*\]\s*)*", "", line)
        m = re.match(r"([a-z]+)(?: \([a-z, ]+\))?: (.+)", s)
        if m and line.startswith(" ") and m[1] not in ("goal", "from", "to", "if", "day", "again", "look", "coat", "size", "until", "cover", "ready", "start", "weather", "task", "priority"): said[m[1]].append(m[2])
        elif s.startswith("> "): said["(narrator)"].append(s[2:])
if who: print("\n".join(said[who]))
else:
    print(f"{'who':12}{'lines':>6}{'words':>7}{'asks':>6}{'shouts':>8}{'short forms':>13}   (a line; the rest in % of lines)")
    for k, v in sorted(said.items(), key=lambda x: -len(x[1])):
        pc = lambda rx: f"{100 * sum(bool(re.search(rx, x)) for x in v) // len(v)}%"
        print(f"{k:12}{len(v):>6}{sum(len(x.split()) for x in v) / len(v):>7.1f}{pc(r'[?]'):>6}{pc(r'!|[A-Z]{3}'):>8}{pc(chr(39) + '(t|s|m|re|ve|ll|d)' + chr(92) + 'b'):>13}")
