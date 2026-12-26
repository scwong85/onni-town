#!/usr/bin/env python3
"""Compile the stories in story/<id>/*.txt to src/data/story/<id>.json. The format: docs/story-writing.md.

  python3 tools/story.py            write every story
  python3 tools/story.py --check    only say whether the files are up to date (CI)
  python3 tools/story.py --src DIR --out DIR   somewhere else (tests)

Mistakes are listed as `file:line: what is wrong`; nothing is written while there are any.
"""
import json
import math
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "src" / "data"

SHAPES = ["round", "climb", "storm", "handover", "question", "quiet", "follow", "town"]
TASK_SHAPES = ["climb", "storm", "handover"]
TIMES = ["morning", "midday", "afternoon", "evening"]
CARD = ["door", "table", "two", "letter", "cat", "bench", "awning", "bunting", "rose", "lamp", "kite", "jetty", "marit", "albin", "steam", "sunflower", "flies", "bottle"]
SKIES = ["rain"]  # what a day in town can have besides
WEATHERS = ["clear", "fog", "snow", "gale"]
LOOKS = ["letterbox", "flower", "shell", "feather", "herb", "mark", "beacon", "letter"]
PROPS = ["van", "boat", "box", "gull", "envelope", "lantern", "wall", "hole", "mail", "flash", "lens", "sack", "table", "chair", "rowboat", "ledger", "urn", "plaque", "suitcase", "goat", "gate", "opengate", "stove", "board", "barn", "fullbarn", "bluedoor", "tin", "kite"]
HAIR = ["short", "crop", "bald", "swept", "spiky", "bob", "long", "ponytail", "braids", "curly", "bun"]
# What `bonus` in src/sim/living.ts is asked for.
PERKS = ["bites", "rare", "finds", "double", "flies", "pots", "pick", "quick", "soak", "wet", "tray", "bake", "pot", "cup", "talk", "gift", "supper", "mail", "pay", "pay_drink"]
BLOCKS = ["crate", "raft", "skiff", "pole", "plank", "stone", "tide", "slot", "wetslot", "backwall", "backdoor", "openback", "nook", "seat", "awning", "greenlamp", "rosepot", "rosebell", "kite", "cuptable", "bunting", "nestbox", "lanterns", "glasshouse", "bandstand"]
SOUNDS = ["van", "horn", "bell", "catch", "paper", "heart", "gull", "splash"]
ACTS = ["idle", "sweep", "knit", "read", "chat", "eat", "work", "look", "doze"]
MOODS = ["calm", "warm", "happy", "sad", "crying", "angry", "worried", "shocked", "stern", "sly", "thinking", "shy", "brave", "tired", "doubt", "wince"]
WALK, RUN, DRIVE = 1.9, 5.5, 11
LETTER_IS = ["bag", "held", "opened", "delivered", "returned"]
CHOICES = ["deliver", "return", "open", "hold"]
RESERVED = {"you", "day", "if", "priority", "again", "time", "weather", "big", "from", "to", "on", "goal", "place", "start", "task", "until", "elsewhere", "cover", "ready", "say", "look", "coat", "more", "van", "boat", "box", "gull", "envelope", "lantern", "wall", "hole", "mail", "flash", "lens", "sack", "table", "chair", "rowboat", "ledger", "urn", "plaque", "suitcase", "goat", "block", "question", "trail", "deed", "so", "recap"}
MAX_LINE, MAX_REPLY, MAX_REPLIES = 180, 70, 3
ID = r"[a-z][a-z0-9_]*"


def load(name):
    return json.loads((DATA / name).read_text(encoding="utf-8"))


class Mistake(Exception):
    def __init__(self, at, text):
        super().__init__(f"{at}: {text}")


class Line:
    def __init__(self, at, indent, text):
        self.at, self.indent, self.text = at, indent, text


class Story:
    def __init__(self, sid, files, known, shelf=None, life=None):
        self.known, self.errors, self.late = known, [], []
        self.cast, self.defs, self.blurb = {}, {}, ""
        # `use: ronja`: the people and places of another story (`shelf`: its files by id), and the things in the way on its days.
        self.shelf, self.lent, self.runs = shelf or {}, set(), {}
        self.out = {"id": sid, "title": "", "courier": "", "facts": {}, "clocks": {}, "sides": {}, "days": [], "scenes": [], "letters": [], "endings": []}
        # Town life (`life.json` beside the text): what there is to find, make, cook, build and show (src/sim/town.ts).
        self.life = life
        if life:
            self.out["life"] = life
            self.lives()
        blocks = self.split(sid, files)
        self.known["blocks"], self.known["laid"] = {}, {}
        for line, _ in list(blocks):
            if m := re.fullmatch(r"use:\s*(.+)", line.text):
                self.guard(lambda: self.borrow(line.at, m[1], blocks))
        blocks = [b for b in blocks if not b[0].text.startswith("use:")]
        blocks = [x for b in blocks for x in (self.course(*b) if re.match(r"run\s", b[0].text) else [b])]
        # Names first, so that anything may be used before (or in another file than) the line that makes it.
        for pass_ in (self.head, self.block):
            for line, body in blocks:
                self.guard(lambda: pass_(line, body))
        for check in self.late:
            self.guard(check)
        if self.lent:
            self.tidy()
        first = blocks[0][0].at if blocks else f"{sid}"
        for key in ("title", "courier"):
            if not self.out[key]:
                self.errors.append(f"{first}: the story has no `{'story' if key == 'title' else key}:` line")
        if not self.out["days"]:
            self.errors.append(f"{first}: the story has no days")
        if not self.out["endings"]:
            self.errors.append(f"{first}: the story has no endings")

    def lives(self):
        """Is everything life.json speaks of in it?"""
        at, things = f"{self.out['id']}/life.json", [t["id"] for t in self.life["things"]]
        used = [(t["id"], x) for t in self.life["things"] + self.life["dishes"] for x in [*t.get("from", {}), *([t["after"]] if "after" in t else [])]]
        used += [("sunk", q["thing"]) for q in self.life["sunk"]] + [("water", x) for x in self.life["water"]] + [("finds", x) for x in self.life["finds"]["kinds"]]
        used += [(o["id"], x) for o in self.life.get("opens", []) for x in o.get("gives", {})]
        for g in self.life.get("garden", {}).get("plants", []):
            used += [(g["id"], x) for x in [g["seed"], *g["gives"]]]
        used += [(j["kind"], x) for j in self.life.get("work", {}).get("jobs", []) for got in j["gives"].values() for x in got]
        used += [(who, x) for who, q in self.life.get("post", {}).get("people", {}).items() for x in [q["likes"], *q["sends"]]]
        flowers = [f["id"] for f in self.life.get("work", {}).get("flowers", [])]
        for w in self.life.get("work", {}).get("wishes", []):
            for x in w["want"]:
                if x not in flowers:
                    self.errors.append(f"{at}: a bouquet wants `{x}`, which is not among the flowers" + self.near(x, flowers))
        used += self.lived()
        self.late.append(lambda: [self.need(at, "scene", x) for x in [q[k] for q in self.life["sunk"] for k in ("scene", "after") if k in q] + [j["then"] for j in self.life.get("work", {}).get("jobs", [])]])
        for what, x in used:
            if x not in things:
                self.errors.append(f"{at}: `{what}` speaks of `{x}`, which is not among the things" + self.near(x, things))

    def lived(self):
        """Life without an end (`living.json`): the things it speaks of; its people, parcels and lessons have to be there too."""
        v, at = self.life.get("living"), f"{self.out['id']}/living.json"
        if not v:
            return []
        def there(what, x, options):
            if x not in options:
                self.errors.append(f"{at}: {what} `{x}` is not there" + self.near(x, list(options)))
        people = [s["teacher"] for s in v["skills"]] + [g["npc"] for g in v["shop"]] + [a["npc"] for a in v["asks"]] + list(v["folk"])
        for x in people:
            there("the townsperson", x, self.known["npcs"])
        for x in v["mail"]:
            there("the parcel", x, self.known["parcels"])
        for x in [q["keeper"] for q in v.get("places", [])] + list(v.get("chat", {})):
            there("the townsperson", x, self.known["npcs"])
        for x in [t["need"][0] for t in self.life["things"] if "need" in t]:
            there("the skill", x, [s["id"] for s in v["skills"]])
        helps = [(t["id"], h) for t in self.life["things"] for h in (t.get("gear"), t.get("use")) if h] + [(b["id"], b) for b in self.life["builds"]]
        helps += [(g["id"], g["tool"]) for g in v["shop"] if "tool" in g] + [(m["id"], m) for q in v.get("places", []) for m in q.get("menu", [])]
        helps += [(q.get("id", q["name"]), q) for k in ("works", "treats", "ranks") for q in v.get(k, [])]
        works = [q["id"] for q in v.get("works", [])]
        for x in [q["after"] for q in v.get("works", []) if "after" in q] + [q["work"] for q in self.life["slots"] if "work" in q]:
            there("the work on the house", x, works)
        for x in [f["npc"] for q in v.get("treats", []) for f in q.get("folk", [])]:
            there("the townsperson", x, self.known["npcs"])
        for who, h in helps:
            for x in h.get("perks", {}):
                if x not in PERKS:
                    self.errors.append(f"{at}: `{who}` has a perk `{x}`, which nothing in the game listens to" + self.near(x, PERKS))
        for x in [g["level"][0] for g in v["shop"] + v["asks"] if "level" in g]:
            there("the skill", x, [s["id"] for s in v["skills"]])
        def lessons():
            for s in v["skills"]:
                for i, q in enumerate(s["levels"], 1):
                    if not any(x["at"] == "lesson" and x["item"] == f"{s['id']}:{i}" and x["id"] == q["lesson"] for x in self.out["scenes"]):
                        self.errors.append(f"{at}: `{s['id']}` level {i} has no `scene {q['lesson']} with … at lesson {s['id']} {i}`")
            for q in v.get("quests", []):
                for i, step in enumerate(q["steps"], 1):
                    if not any(x["at"] == "quest" and x["item"] == f"{q['id']}:{i}" and x["npc"] == step["with"] for x in self.out["scenes"]):
                        self.errors.append(f"{at}: the errand `{q['id']}` has no `scene {q['id']}_{i} with {step['with']} at quest {q['id']} {i}`")
            known = {f"{q['id']}:{i}" for q in v.get("quests", []) for i in range(1, len(q["steps"]) + 1)}
            for x in self.out["scenes"]:
                if x["at"] == "quest" and x["item"] not in known:
                    self.errors.append(f"{x['src']}: scene `{x['id']}` is step `{x['item']}` of an errand that is not in living.json")
        self.late.append(lessons)
        for q in v.get("quests", []):
            for step in q["steps"]:
                there("the townsperson", step["with"], v["folk"])
                for x in [*step.get("needs", {}), *step.get("gives", {})]:
                    there("the thing", x, [t["id"] for t in self.life["things"]])
                if "lays" in step:
                    there("the project", step["lays"], [b["id"] for b in self.life["builds"]])
            if "quest" in q.get("after", {}):
                there("the errand", q["after"]["quest"], [x["id"] for x in v["quests"]])
        for x in [s["behind"] for s in v.get("bus", []) if "behind" in s]:
            there("the project", x, [b["id"] for b in self.life["builds"]])
        for s in v["skills"]:
            for q in s["levels"]:
                if "need" in q:
                    there("the skill", q["need"][0], [x["id"] for x in v["skills"]])
        used = [(b["id"], x) for b in v["bakes"] + v["brews"] for x in [b["id"], *b["from"]]] + [(g["id"], g["id"]) for g in v["shop"] if "tool" not in g] + [(g["id"], g["id"]) for g in v.get("catalogue", [])]
        used += [(f["id"], f["id"]) for f in v["fish"] if not f.get("back")] + [(a["id"], a["item"]) for a in v["asks"]]
        used += [(who, x) for who, h in helps for x in [*h.get("daily", {}), *h.get("gives", {}), *h.get("parcel", {}).get("from", {})]] + [(b["id"], x) for b in self.life["builds"] for x in b.get("cost", {})]
        return used + [(who, x) for who, q in v["folk"].items() for x in q["likes"] + q["loves"]]

    def thing(self, at, tid, kind="things"):
        if not self.life:
            raise Mistake(at, "this needs a life.json beside the story's text")
        return self.one_of(at, {"things": "thing", "dishes": "dish", "builds": "thing to build"}[kind] + " (life.json)", tid, [t["id"] for t in self.life[kind]] + (["invite"] if kind == "things" else []))

    def split(self, sid, files):
        """The files as blocks: a line at the edge, and what is indented under it."""
        blocks = []
        for f in files:
            for n, raw in enumerate(f.read_text(encoding="utf-8").splitlines(), 1):
                at = f"{f.parent.name}/{f.name}:{n}"
                text = re.sub(r"(^|\s)#(\s.*)?$", "", raw).rstrip()
                if not text.strip():
                    continue
                if "\t" in raw[: len(raw) - len(raw.lstrip())]:
                    self.errors.append(f"{at}: indent with spaces, not tabs")
                    continue
                line = Line(at, len(text) - len(text.lstrip()), text.strip())
                if line.indent == 0:
                    blocks.append((line, []))
                elif blocks:
                    blocks[-1][1].append(line)
                else:
                    self.errors.append(f"{at}: this is indented, but nothing comes before it")
        return blocks

    def borrow(self, at, other, blocks):
        if other not in self.shelf or other == self.out["id"]:
            raise Mistake(at, f"there is no other story called `{other}`")
        mine = {tuple(line.text.replace(":", " ").split()[:2]) for line, _ in blocks if re.match(r"(cast|person|stand)\s", line.text)}
        mine |= {("person" if k == "cast" else "cast", n) for k, n in mine if k != "stand"}
        lent = []
        for line, body in self.split(other, self.shelf[other]):
            if re.match(r"(cast|person|stand)\s", line.text) and tuple(line.text.replace(":", " ").split()[:2]) not in mine:
                lent.append((line, body))
                self.lent.add(line.text.replace(":", " ").split()[1])
            if m := re.match(rf"day\s+({ID})\s", line.text):
                self.known["blocks"][m[1]] = [(x.at, *y.groups()) for x in body if (y := re.fullmatch(r"block\s+([a-z]+):\s*(.+)", x.text))]
        blocks[:0] = lent

    def course(self, line, body):
        """`run catch like map`: a course that is known to work (story/courses.json), as one scene for each stretch of it."""
        m = re.fullmatch(rf"run\s+({ID})\s+like\s+({ID})", line.text)
        try:
            if not m:
                raise Mistake(line.at, "write it like this: `run catch like map`, with `day:`, `if:`, `late:`, `go:`, `leg:` and `then:` under it")
            name, like = m.groups()
            c = self.known["courses"][self.one_of(line.at, "course (story/courses.json)", like, self.known["courses"])]
            got, legs = {}, []
            for x in body:
                y = re.fullmatch(r"(day|if|late|go|leg|then|pace):\s*(.+)", x.text)
                if not y:
                    raise Mistake(x.at, "under a run come `day:`, `if:`, `late:`, `go:`, `leg:`, `then:` and `pace:`")
                if y[1] == "leg":
                    legs.append((x.at, y[2]))
                else:
                    got[y[1]] = y[2]
            for key in ("day", "if", "late", "go", "then"):
                if key not in got:
                    raise Mistake(line.at, f"the run needs a `{key}:` line")
            if len(legs) != len(c["legs"]) - 1:
                raise Mistake(line.at, f"`{like}` has {len(c['legs'])} stretches: `go:` and {len(c['legs']) - 1} `leg:` lines")
        except Mistake as e:
            self.errors.append(str(e))
            return []
        secs = [round(x * float(got.get("pace", 1))) for x in c["secs"]]
        self.runs[name] = {"s": secs[0], "id": got["late"], "text": got["go"]}
        self.out.setdefault("runs", []).append({"id": name, "course": like, "day": got["day"], "late": got["late"], "if": got["if"], "secs": secs})
        self.known["laid"].setdefault(got["day"], []).extend(b for b in self.known["blocks"].get(c["day"], []))
        made = []
        for k, leg in enumerate(c["legs"], 1):
            at, text = legs[k - 1] if k <= len(legs) else (line.at, "")
            where = " ".join(str(v) for v in leg["at"])
            head = [f"day: {got['day']}", f"if: {got['if']}, not seen {got['late']}" + (f", seen {name}_{k - 1}" if k > 1 else ""), f"priority: {4 + k}"]
            do = [f"! xp 10 {['Off you go', 'Keep going', 'Nearly there', 'Nearly there'][k - 1]}", f"! timer {secs[k]} {got['late']}: {text}"] if text else ["! timer off", "! xp 50 In time", f"! then {got['then']}"]
            made.append((Line(line.at, 0, f"scene {name}_{k} at {'air' if leg.get('air') else 'spot'} {where} beacon"), [Line(at, 2, t) for t in head + do]))
        return made

    def tidy(self):
        """Of what was lent, only what this story uses."""
        used = json.dumps({k: v for k, v in self.out.items() if k not in ("people", "stands")})
        ids = {self.cast[n] for n in self.lent if n in self.cast}
        if "people" in self.out:
            self.out["people"] = [p for p in self.out["people"] if p["id"] not in ids or f'"{p["id"]}"' in used]
        if "stands" in self.out:
            self.out["stands"] = {k: v for k, v in self.out["stands"].items() if k not in self.lent or f'"{k}"' in used}

    def guard(self, fn):
        try:
            fn()
        except Mistake as e:
            self.errors.append(str(e))

    # ---- names ----

    def name(self, at, kind, name):
        if name in self.defs.setdefault(kind, {}):
            raise Mistake(at, f"there is already a {kind} called `{name}` ({self.defs[kind][name]})")
        self.defs[kind][name] = at

    def need(self, at, kind, name):
        if name not in self.defs.get(kind, {}):
            raise Mistake(at, f"there is no {kind} called `{name}`" + self.near(name, self.defs.get(kind, {})))
        return name

    @staticmethod
    def near(name, options):
        import difflib
        m = difflib.get_close_matches(name, list(options), 1)
        return f" (did you mean `{m[0]}`?)" if m else ""

    def one_of(self, at, what, value, options):
        if value not in options:
            raise Mistake(at, f"`{value}` is not a {what}" + (self.near(value, options) or f": use one of {', '.join(list(options)[:12])}"))
        return value

    def person(self, at, alias):
        if alias not in self.cast:
            raise Mistake(at, f"nobody in the cast is called `{alias}`" + self.near(alias, self.cast))
        return self.cast[alias]

    def head(self, line, body):
        t, at = line.text, line.at
        if m := re.fullmatch(r"(story|courier|animal|town|blurb):\s*(.+)", t):
            key, value = m.groups()
            if key == "story":
                if self.out["title"]:
                    raise Mistake(at, "the story already has a title")
                self.out["title"] = value
            elif key == "blurb":
                self.blurb = self.short(at, value)
            elif key == "courier":
                self.out["courier"] = self.one_of(at, "courier", value, self.known["couriers"] + (["self"] if self.life else []))
            elif key == "animal":
                self.out["animal"] = self.one_of(at, "kind of animal", value, self.known["animals"])
            else:
                self.out["town"] = [self.one_of(at, "place that can be restored", x.strip(), self.known["restored"]) for x in value.split(",")]
        elif m := re.fullmatch(rf"cast\s+({ID})\s*=\s*({ID})", t):
            alias, npc = m.groups()
            if alias in RESERVED:
                raise Mistake(at, f"`{alias}` means something else here: choose another name")
            self.name(at, "cast member", alias)
            self.cast[alias] = self.one_of(at, "townsperson", npc, self.known["npcs"])
        elif m := re.fullmatch(rf"person\s+({ID}):\s*([^,]+),\s*(.+)", t):
            self.name(at, "cast member", m[1])
            if m[1] in RESERVED:
                raise Mistake(at, f"`{m[1]}` means something else here: choose another name")
            self.cast[m[1]] = f"{self.out['id']}_{m[1]}"
        elif m := re.fullmatch(rf"stand\s+({ID})\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?\d+):\s*(.+)", t):
            self.name(at, "place to stand", m[1])
            if m[1] in self.known["haunts"] or m[1] in self.known["districts"]:
                raise Mistake(at, f"the town already has a place called `{m[1]}`")
            self.out.setdefault("stands", {})[m[1]] = {"pos": [float(m[k]) if "." in m[k] else int(m[k]) for k in (2, 3, 4)], "yaw": round(math.radians(int(m[5])), 4), "name": m[6]}
        elif m := re.fullmatch(rf"fact\s+({ID}):\s*(.+)", t):
            self.name(at, "fact", m[1])
            self.out["facts"][m[1]] = m[2]
        elif m := re.fullmatch(rf"flag\s+({ID})", t):
            self.name(at, "fact", m[1])
            self.out["facts"][m[1]] = ""
        elif m := re.fullmatch(rf"side\s+({ID}):\s*(.+)", t):
            self.name(at, "side", m[1])
            self.out["sides"][m[1]] = m[2]
        elif m := re.fullmatch(rf"question\s+by\s+({ID}|\d+)\s+([^:]+?)(?:\s+if\s+([^:]+))?:\s*(.+)", t):
            q = {"text": m[4], "by": 0, "when": m[2], "trail": []}
            self.out.setdefault("questions", []).append(q)
            def late(m=m, q=q):
                # A day that isn't written yet goes by its number.
                q["by"] = int(m[1]) if m[1].isdigit() else [d["id"] for d in self.out["days"]].index(self.need(at, "day", m[1])) + 1
                if m[3]:
                    q["if"] = self.cond(at, m[3])
            self.late.append(late)
        elif m := re.fullmatch(r"count\s+(\d+)\s+(\w+)(?:\s+if\s+([^:]+))?:", t):
            if not self.out.get("questions"):
                raise Mistake(at, "a count comes after the question that it stands beside")
            count = {"of": int(m[1]), "word": m[2], "parts": []}
            self.out["questions"][-1]["count"] = count
            def counted(m=m, count=count):
                if m[3]:
                    count["if"] = self.cond(at, m[3])
                for x in body:
                    y = re.fullmatch(r"(\d+)\s+if\s+(.+)", x.text)
                    if not y:
                        raise Mistake(x.at, "under a count come lines like `8 if fact w_hilda`")
                    count["parts"].append({"n": int(y[1]), "if": self.cond(x.at, y[2])})
            self.late.append(counted)
        elif m := re.fullmatch(r"trail:\s*([^=]+\?)", t):
            # Its answer comes in a part that isn't written yet.
            if not self.out.get("questions"):
                raise Mistake(at, "a trail comes after the question that it answers")
            self.out["questions"][-1]["trail"].append({"ask": m[1]})
        elif m := re.fullmatch(r"trail\s+if\s+([^:]+):\s*([^=]+\?)\s*=\s*(.+)", t):
            step = {"ask": m[2], "told": m[3]}
            if not self.out.get("questions"):
                raise Mistake(at, "a trail comes after the question that it answers")
            self.out["questions"][-1]["trail"].append(step)
            self.late.append(lambda m=m: step.update({"if": self.cond(at, m[1])}))
        elif m := re.fullmatch(r"deed\s+if\s+([^:]+):\s*(.+)", t):
            deed = {"text": m[2], "so": []}
            self.out.setdefault("deeds", []).append(deed)
            def later(m=m):
                deed["if"] = self.cond(at, m[1])
                for x in body:
                    y = re.fullmatch(r"so(?:\s+if\s+([^:]+))?:\s*(.+)", x.text)
                    if not y:
                        raise Mistake(x.at, "under a deed come lines like `so if seen halla_noon: What came of it.`")
                    deed["so"].append({"text": y[2], **({"if": self.cond(x.at, y[1])} if y[1] else {})})
            self.late.append(later)
        elif m := re.fullmatch(rf"clock\s+({ID})\s+(\d+):\s*(.+)", t):
            self.name(at, "clock", m[1])
            self.out["clocks"][m[1]] = {"name": m[3], "size": int(m[2])}
        elif re.match(r"scenery\s", t):
            pass  # laid out once everything has a name
        elif m := re.fullmatch(rf"day\s+({ID})\s+({ID}):\s*(.+)", t):
            self.name(at, "day", m[1])
            self.one_of(at, "kind of day", m[2], SHAPES)
            if m[2] == "town" and not self.life:
                raise Mistake(at, "a day in town needs a life.json beside the story's text")
            for x in body:
                if q := re.match(rf"mail\s+({ID}):", x.text):
                    self.name(x.at, "piece of mail", q[1])
        elif m := re.fullmatch(rf"(letter|ending)\s+({ID}):\s*(.+)", t):
            self.name(at, m[1], m[2])
        elif m := re.fullmatch(rf"scene\s+({ID})\s+(?:with\s+{ID}(?:\s+at\s+(?:supper|(?:show|mail)\s+{ID}|(?:lesson|quest)\s+{ID}\s+\d))?|at\s+(?:dawn|dusk|call|(?:spot|air)\s+.+))", t):
            self.name(at, "scene", m[1])
        else:
            word = t.split()[0].rstrip(":")
            hint = {"story": "`story: Title`", "use": "`use: ronja`", "run": "`run catch like map`", "blurb": "`blurb: Why did the post stop?` (one line for the title's list)", "courier": "`courier: ronja`", "animal": "`animal: corgi`", "town": "`town: lighthouse`", "cast": "`cast aino = aino_baker`", "person": "`person aatos: Aatos, the old postman`", "stand": "`stand gate -66 0 -308 180: the gate` (x, y, z, and the way they face in degrees)", "fact": "`fact id: What you know.`",
                    "flag": "`flag id`", "question": "`question by friday noon if fact asked: Why did it stop?`", "trail": "`trail if fact a: What broke? = Nothing did.`", "deed": "`deed if chose who friend: You stood by her.`", "side": "`side id: Name`", "clock": "`clock id 4: Name`", "day": "`day id quiet: Title`", "letter": "`letter id: Name`", "ending": "`ending id: Title`",
                    "scene": "`scene id with aino` (and `at show thing`, `at mail name`, `at supper`), `scene id at dawn`, `scene id at dusk`, `scene id at call`, `scene id at spot x y z shell` or `scene id at air x y z beacon`"}.get(word)
            raise Mistake(at, f"write it like this: {hint}" if hint else f"I don't know what `{t[:40]}` is" + (" (should it be indented?)" if re.match(rf"({ID}:|[>*!=@\[]|->)", t) else ""))
        if body and not re.match(r"(day|letter|ending|scene|person|deed|count)\b", t):
            raise Mistake(body[0].at, f"nothing belongs under `{t.split()[0]}`")

    # ---- conditions and effects ----

    def cond(self, at, text):
        parts = []
        for part in text.split(","):
            any_ = [self.atom(at, x.strip()) for x in re.split(r"\s+or\s+", part.strip())]
            parts.append(any_[0] if len(any_) == 1 else {"k": "any", "of": any_})
        return parts[0] if len(parts) == 1 else {"k": "all", "of": parts}

    def atom(self, at, t):
        if m := re.fullmatch(r"not\s+(.+)", t):
            return {"k": "not", "c": self.atom(at, m[1])}
        if m := re.fullmatch(rf"fact\s+({ID})", t):
            return {"k": "fact", "id": self.need(at, "fact", m[1])}
        if m := re.fullmatch(rf"seen\s+({ID})", t):
            return {"k": "seen", "id": self.need(at, "scene", m[1])}
        if m := re.fullmatch(rf"skill\s+({ID})(?:\s+([1-3]))?", t):
            return {"k": "skill", "id": self.skill(at, m[1]), **({"min": int(m[2])} if m[2] and m[2] != "1" else {})}
        if m := re.fullmatch(rf"animal\s+({ID})", t):
            return {"k": "animal", "id": self.one_of(at, "kind of animal", m[1], self.known["animals"])}
        if m := re.fullmatch(rf"(trust|side|clock)\s+({ID})\s+(?:(at least|at most|over|under)\s+)?([+-]?\d+)", t):
            n = int(m[4]) + {"over": 1, "under": -1}.get(m[3], 0)
            return {"k": m[1], "id": self.meter(at, m[1], m[2]), ("max" if m[3] in ("at most", "under") else "min"): n}
        if m := re.fullmatch(r"work\s+([1-3])", t):
            return {"k": "work", "min": int(m[1])}
        if m := re.fullmatch(r"mail\s+(\d+)", t):
            return {"k": "mail", "min": int(m[1])}
        if m := re.fullmatch(rf"letter\s+({ID})\s+({ID})", t):
            return {"k": "letter", "id": self.need(at, "letter", m[1]), "is": self.one_of(at, "thing a letter can be", m[2], LETTER_IS)}
        if m := re.fullmatch(rf"chose\s+({ID})\s+({ID})", t):
            self.late.append(lambda: self.chosen(at, m[1], m[2]))
            return {"k": "chose", "id": m[1], "is": m[2]}
        if m := re.fullmatch(rf"(passed|failed)(?:\s+({ID}))?", t):
            return {"k": "task", "is": m[1], **({"day": self.need(at, "day", m[2])} if m[2] else {})}
        if m := re.fullmatch(rf"have\s+({ID})(?:\s+(\d+))?", t):
            return {"k": "have", "id": self.thing(at, m[1]), **({"min": int(m[2])} if m[2] else {})}
        if m := re.fullmatch(rf"(had|room|dish|built)\s+({ID})", t):
            return {"k": m[1], "id": self.thing(at, m[2], {"dish": "dishes", "built": "builds"}.get(m[1], "things"))}
        if m := re.fullmatch(rf"guest\s+({ID})", t):
            return {"k": "guest", "id": self.person(at, m[1])}
        if m := re.fullmatch(rf"posted\s+({ID})", t):
            return {"k": "posted", "id": self.need(at, "piece of mail", m[1])}
        raise Mistake(at, f"I can't read the condition `{t}`")

    def chosen(self, at, cid, option):
        opts = self.defs.get("big", {})
        if cid not in opts:
            raise Mistake(at, f"no reply makes the big choice `{cid}`" + self.near(cid, opts))
        self.one_of(at, f"way to answer `{cid}`", option, opts[cid])

    def skill(self, at, sid):
        return self.one_of(at, "skill", sid, self.known["skills"].get(self.out["courier"], []))

    def meter(self, at, kind, name):
        return self.person(at, name) if kind == "trust" else self.need(at, kind, name)

    def big(self, cid, option):
        opts = self.defs.setdefault("big", {}).setdefault(cid, [])
        if option not in opts:
            opts.append(option)
        return {"id": cid, "is": option}

    def effect(self, at, t):
        if m := re.fullmatch(rf"fact\s+({ID})", t):
            return {"k": "fact", "id": self.need(at, "fact", m[1])}
        if m := re.fullmatch(rf"(trust|side|clock)\s+({ID})\s+([+-]\d+)", t):
            return {"k": m[1], "id": self.meter(at, m[1], m[2]), "by": int(m[3])}
        if m := re.fullmatch(rf"(letter|decide|post)\s+({ID})", t):
            return {"k": m[1], "id": self.need(at, "letter", m[2])}
        if m := re.fullmatch(rf"big\s+({ID})\s*=\s*({ID})", t):
            return {"k": "big", **self.big(m[1], m[2])}
        if m := re.fullmatch(r"point(?:\s+(\d))?", t):
            return {"k": "point", "by": int(m[1] or 1)}
        if m := re.fullmatch(r"xp\s+(\d+)\s+(.+)", t):
            return {"k": "xp", "by": int(m[1]), "why": m[2]}
        if m := re.fullmatch(rf"(teach|learn)\s+({ID})", t):
            return {"k": m[1], "id": self.skill(at, m[2])}
        if t == "evening":
            return {"k": "evening"}
        if m := re.fullmatch(rf"animal\s+({ID})", t):
            return {"k": "animal", "id": "" if m[1] == "none" else self.one_of(at, "kind of animal", m[1], self.known["animals"])}
        if m := re.fullmatch(rf"then\s+({ID})", t):
            return {"k": "then", "id": self.need(at, "scene", m[1])}
        if t == "again":
            return {"k": "again"}
        if m := re.fullmatch(rf"run\s+({ID})", t):
            run = self.runs[self.one_of(at, "run", m[1], self.runs)]
            return {"k": "timer", "s": run["s"], "id": self.need(at, "scene", run["id"]), "text": run["text"]}
        if t == "timer off":
            return {"k": "timerOff"}
        if m := re.fullmatch(rf"timer\s+(\d+)\s+({ID}):\s*(.+)", t):
            return {"k": "timer", "s": int(m[1]), "id": self.need(at, "scene", m[2]), "text": m[3]}
        if m := re.fullmatch(rf"work\s+({ID})", t):
            return {"k": "work", "id": self.one_of(at, "kind of work (life.json)", m[1], [j["kind"] for j in (self.life or {}).get("work", {}).get("jobs", [])])}
        if t == "right" and self.life and "living" in self.life:
            return {"k": "right"}
        if m := re.fullmatch(rf"way\s+({ID})\s+({ID})", t):
            skills = {s["id"]: [w["id"] for w in s.get("ways", [])] for s in (self.life or {}).get("living", {}).get("skills", [])}
            return {"k": "way", "id": self.one_of(at, "skill (living.json)", m[1], skills), "is": self.one_of(at, "way", m[2], skills[m[1]])}
        if t == "end day":
            return {"k": "endDay"}
        if t == "end story":
            return {"k": "endStory"}
        if m := re.fullmatch(rf"(give|take)\s+({ID})(?:\s+(\d+))?", t):
            return {"k": m[1], "id": self.thing(at, m[2]), **({"n": int(m[3])} if m[3] else {})}
        if m := re.fullmatch(rf"(dish|build)\s+({ID})", t):
            return {"k": m[1], "id": self.thing(at, m[2], m[1] + ("es" if m[1] == "dish" else "s"))}
        if m := re.fullmatch(rf"guest\s+({ID})", t):
            return {"k": "guest", "id": self.person(at, m[1])}
        raise Mistake(at, f"I can't read the effect `{t}`")

    # ---- cut scenes ----

    def actor(self, at, who):
        return who if who == "you" or who in PROPS else self.person(at, who)

    def place(self, at, name):
        return self.one_of(at, "place to stand", name, list(self.out.get("stands", {})) + self.known["haunts"])

    def cue(self, at, t):
        num = r"(-?\d+(?:\.\d+)?)"
        n = lambda x: float(x) if "." in x else int(x)
        if m := re.fullmatch(rf"show\s+({ID})", t):
            return {"c": "show", "what": self.one_of(at, "model (living.json)", m[1], (self.life or {}).get("living", {}).get("models", []))}
        if t in ("film", "live"):
            return {"c": t}
        if m := re.fullmatch(rf"shot\s+{num}\s+{num}\s+{num}\s+look\s+{num}\s+{num}\s+{num}(?:\s+over\s+{num})?", t):
            return {"c": "shot", "from": [n(m[k]) for k in (1, 2, 3)], "look": [n(m[k]) for k in (4, 5, 6)], **({"over": n(m[7])} if m[7] else {})}
        if m := re.fullmatch(rf"close\s+({ID})", t):
            return {"c": "close", "who": self.actor(at, m[1])}
        if m := re.fullmatch(rf"two\s+({ID})\s+({ID})", t):
            return {"c": "two", "a": self.actor(at, m[1]), "b": self.actor(at, m[2])}
        if m := re.fullmatch(rf"put\s+({ID})\s+({ID})", t):
            return {"c": "put", "who": self.actor(at, m[1]), "at": self.place(at, m[2])}
        if m := re.fullmatch(rf"(go|run|throw)\s+({ID})\s+(.+)", t):
            who = self.actor(at, m[2])
            to = [self.place(at, x) for x in m[3].split()]
            speed = DRIVE if m[1] == "throw" or who in ("van", "gull", "envelope", "mail") else 3.2 if who == "boat" else RUN if m[1] == "run" else WALK
            return {"c": "go", "who": who, "to": to, "speed": speed, **({"hop": 3} if m[1] == "throw" else {})}
        if m := re.fullmatch(rf"face\s+({ID})\s+({ID})", t):
            to = m[2] if m[2] in self.out.get("stands", {}) or m[2] in self.known["haunts"] else self.actor(at, m[2])
            return {"c": "face", "who": self.actor(at, m[1]), "to": to}
        if m := re.fullmatch(rf"do\s+({ID})\s+({ID})", t):
            return {"c": "do", "who": self.actor(at, m[1]), "act": self.one_of(at, "gesture", m[2], ACTS)}
        if m := re.fullmatch(rf"feel\s+({ID})\s+({ID})", t):
            return {"c": "feel", "who": "you" if m[1] == "you" else self.person(at, m[1]), "mood": self.one_of(at, "mood", m[2], MOODS)}
        if m := re.fullmatch(rf"gone\s+({ID})", t):
            return {"c": "gone", "who": self.actor(at, m[1])}
        if m := re.fullmatch(rf"light\s+(off|{num})", t):
            return {"c": "light", "at": None if m[1] == "off" else n(m[1])}
        if m := re.fullmatch(r"black\s+(on|off)", t):
            return {"c": "black", "on": m[1] == "on"}
        if m := re.fullmatch(rf"sound\s+({ID})", t):
            return {"c": "sound", "id": self.one_of(at, "sound", m[1], SOUNDS)}
        if m := re.fullmatch(rf"wait\s+{num}", t):
            return {"c": "wait", "s": n(m[1])}
        if m := re.fullmatch(rf"wait\s+({ID})", t):
            return {"c": "wait", "who": self.actor(at, m[1])}
        if m := re.fullmatch(r"title\s+(.+)", t):
            return {"c": "title", "text": m[1]}
        raise Mistake(at, f"I can't read the cue `@ {t}`")

    # ---- conversations ----

    def body(self, lines, end_at):
        """Nodes of a conversation: each has steps, then replies (`ask`) or the node that comes `next` (-1: the end)."""
        if not lines:
            raise Mistake(end_at, "nothing is said here")
        nodes, labels, jumps = [], {}, []

        def new(nxt):
            nodes.append({"steps": [], "next": nxt})
            return len(nodes) - 1

        def said(at, text, most, what):
            if len(text) > most:
                raise Mistake(at, f"this {what} is {len(text)} letters long: keep it to {most} (split it into two)")
            return text

        def marks(at, t, reply):
            """The `[if …]` and `[big …]` in front of a line."""
            t, cond, big = t.strip(), None, None
            while m := re.match(r"\[(if|big)\s+([^\]]*)\]\s*", t):
                if m[1] == "if":
                    cond = self.cond(at, m[2])
                else:
                    b = re.fullmatch(rf"({ID})\s*=\s*({ID})", m[2].strip())
                    if not b or not reply:
                        raise Mistake(at, "a big choice is written on a reply: `* [big who=friend] text`")
                    big = self.big(b[1], b[2])
                t = t[m.end():]
            return t, cond, big

        def run(block, start, after):
            """Lay `block` out from node `start`, ending at node `after`."""
            cur, i, jumped = start, 0, None
            indent = block[0].indent
            nodes[cur]["next"] = after
            while i < len(block):
                line, at = block[i], block[i].at
                if line.indent != indent:
                    raise Mistake(at, "this line is indented differently from the ones around it")
                star = line.text.startswith("*")
                t, cond, big = marks(at, line.text[1:] if star else line.text, star)
                given = {"if": cond} if cond else {}
                if jumped and not (t.startswith("=") and not star):
                    raise Mistake(at, f"this can never be reached: the line before it jumps away ({jumped})")
                if star:
                    group = []
                    after_all = new(after)
                    while True:
                        if not t:
                            raise Mistake(at, "a reply needs words")
                        j = i + 1
                        while j < len(block) and block[j].indent > indent:
                            j += 1
                        to = new(after_all)
                        if big:
                            nodes[to]["steps"].append({"do": {"k": "big", **big}})
                        group.append({"text": said(at, t, MAX_REPLY, "reply"), **given, "to": to, **({"big": big} if big else {})})
                        if j > i + 1:
                            run(block[i + 1:j], to, after_all)
                        i = j
                        if i >= len(block) or not block[i].text.startswith("*"):
                            break
                        at = block[i].at
                        if block[i].indent != indent:
                            raise Mistake(at, "this line is indented differently from the ones around it")
                        t, cond, big = marks(at, block[i].text[1:], True)
                        given = {"if": cond} if cond else {}
                    nodes[cur]["ask"] = group
                    cur = after_all
                    continue
                if t.startswith("->"):
                    jumps.append((at, nodes[cur]["steps"], len(nodes[cur]["steps"]), t[2:].strip()))
                    nodes[cur]["steps"].append({**given, "go": None})
                    jumped = None if cond else at
                elif t.startswith("="):
                    label = t[1:].strip()
                    if not re.fullmatch(ID, label) or label == "end":
                        raise Mistake(at, "a label is one word: `= name`")
                    if label in labels:
                        raise Mistake(at, f"there are two labels called `{label}` here")
                    nxt = new(after)
                    nodes[cur]["next"] = nxt
                    labels[label], cur, jumped = nxt, nxt, None
                elif t.startswith("!"):
                    nodes[cur]["steps"].append({**given, "do": self.effect(at, t[1:].strip())})
                elif t.startswith("@"):
                    nodes[cur]["steps"].append({**given, "cue": self.cue(at, t[1:].strip())})
                elif t.startswith(">"):
                    nodes[cur]["steps"].append({**given, "who": "", "text": said(at, t[1:].strip(), MAX_LINE, "line")})
                elif m := re.fullmatch(rf"({ID})(?:\s+\(([a-z, ]+)\))?:\s*(.+)", t):
                    notes = re.split(r"[ ,]+", m[2].strip()) if m[2] else []
                    moods = [self.one_of(at, "mood", x, MOODS) for x in notes if x != "hides"]
                    if len(moods) > 1:
                        raise Mistake(at, "one mood for a line: split it into two")
                    who = "you" if m[1] == "you" else self.person(at, m[1])
                    nodes[cur]["steps"].append({**given, "who": who, "text": said(at, m[3], MAX_LINE, "line"), **({"hides": True} if "hides" in notes else {}), **({"mood": moods[0]} if moods else {})})
                else:
                    raise Mistake(at, f"I can't read `{t[:40]}`: a line starts with a name and a colon, or with > * ! @ = or ->")
                i += 1

        run(lines, new(-1), -1)
        for at, steps, k, label in jumps:
            if label != "end" and label not in labels:
                raise Mistake(at, f"there is no label `= {label}` in this conversation" + self.near(label, labels))
            steps[k]["go"] = -1 if label == "end" else labels[label]
        return nodes

    def props(self, body, keys):
        """The `key: value` lines a block begins with, and the rest of it."""
        got = {}
        for i, line in enumerate(body):
            if "goal" in keys and line.indent == body[0].indent and (g := re.fullmatch(r"goal\s+if\s+([^:]+):\s*(.+)", line.text)):
                got.setdefault("goals", []).append((line.at, g[1], g[2]))
                continue
            m = re.fullmatch(r"([a-z]+)(?:\s+(" + ID + r"))?(?::\s*(.*))?", line.text)
            if not m or m[1] not in keys or line.indent != body[0].indent or (m[3] is None and m[1] not in ("big", "more")):
                return got, body[i:]
            if m[1] in got and m[1] not in ("place", "say", "block", "route", "mail", "night"):
                raise Mistake(line.at, f"`{m[1]}` is here twice")
            got.setdefault(m[1], []).append((line.at, m[2], (m[3] or "").strip()))
        return got, []

    @staticmethod
    def short(at, words):
        if not words or len(words) > MAX_REPLY:
            raise Mistake(at, f"a choice has 1 to {MAX_REPLY} letters")
        return words

    def listed(self, got, key, what, options):
        at, _, value = got[key][0]
        return [self.one_of(at, what, x.strip(), options) for x in value.split(",")]

    # ---- blocks ----

    def thing_in_town(self, at, kind, where):
        """`raft: 26 0 -326 4 0.5 4`, and if you like ` if built bench` after it."""
        where, _, cond = where.partition(" if ")
        if not re.fullmatch(r"(-?\d+(\.\d+)?\s+){5}\d+(\.\d+)?", where.strip()):
            raise Mistake(at, "write it like this: `block raft: 26 0 -326 4 0.5 4` (the middle of its top: x y z, then how wide, high and deep)")
        v = [float(x) if "." in x else int(x) for x in where.split()]
        return {"kind": self.one_of(at, "thing to put in the way", kind or "", BLOCKS), "pos": v[:3], "size": v[3:], **({"if": self.cond(at, cond)} if cond else {})}

    def block(self, line, body):
        t, at = line.text, line.at
        if m := re.fullmatch(r"scenery\s+([a-z]+):\s*(.+)", t):
            self.out.setdefault("scenery", []).append(self.thing_in_town(at, m[1], m[2]))
            return
        if m := re.fullmatch(rf"person\s+({ID}):\s*([^,]+),\s*(.+)", t):
            got, rest = self.props(body, ["look", "coat", "size", "hair"])
            if rest or "look" not in got:
                raise Mistake(rest[0].at if rest else at, "a person has `look:` (whose looks from npcs.json they borrow) and, if you like, `coat:` a colour, `hair:` a cut (short, braids…) and `size:` how tall (0.6 to 1.2)")
            look = dict(self.known["looks"][self.one_of(got["look"][0][0], "townsperson", got["look"][0][2], self.known["looks"])])
            if "coat" in got:
                if not re.fullmatch(r"[0-9a-f]{6}", got["coat"][0][2]):
                    raise Mistake(got["coat"][0][0], "a colour is six letters and digits, like 8a3f36")
                look["coat"] = "#" + got["coat"][0][2]
            if "hair" in got:
                look["hairStyle"] = self.one_of(got["hair"][0][0], "haircut", got["hair"][0][2], HAIR)
                if look.get("hat", {}).get("id") in ("pigtails", "bun"):  # these are hair too
                    del look["hat"]
            if "size" in got:
                if not re.fullmatch(r"(0\.[6-9]|1|1\.[01])\d?|1\.2", got["size"][0][2]):
                    raise Mistake(got["size"][0][0], "a size is between 0.6 (a small child) and 1.2 (very tall)")
                look["height"] = float(got["size"][0][2])
            self.out.setdefault("people", []).append({"id": self.cast[m[1]], "name": m[2], "title": m[3], "look": look})
        elif m := re.fullmatch(rf"day\s+({ID})\s+({ID}):\s*(.+)", t):
            if m[2] not in SHAPES:
                return
            got, rest = self.props(body, ["goal", "recap", "weather", "start", "task", "if", "until", "place", "elsewhere", "block", "blocks", "route", "absent", "mail", "evening", "night"])
            if rest:
                raise Mistake(rest[0].at, f"a day has no `{rest[0].text[:30]}`: it has goal, recap, weather, start, task, if, until, place, block and elsewhere, and a day in town route, absent, mail and evening")
            day = {"id": m[1], "shape": m[2], "title": m[3], "src": at}
            if "goal" in got:
                day["goal"] = got["goal"][0][2]
            if "evening" in got:
                day["evening"] = got["evening"][0][2]
            if "recap" in got:
                day["recap"] = got["recap"][0][2]
            if "goals" in got:
                day["goals"] = [{"if": self.cond(pat, c), "text": text} for pat, c, text in got["goals"]]
            if "elsewhere" in got:
                pat, district, name = got["elsewhere"][0]
                if not name:
                    raise Mistake(pat, "write it like this: `elsewhere fogpoint: Koivu Bay`")
                day["away"] = {"district": self.one_of(pat, "district", district or "", self.known["districts"]), "name": name}
            if "weather" in got:
                if got["weather"][0][2] in SKIES:
                    day["weather"], day["rain"] = "clear", True
                else:
                    day["weather"] = self.one_of(got["weather"][0][0], "kind of weather", got["weather"][0][2], WEATHERS)
            if "start" in got:
                day["start"] = self.one_of(got["start"][0][0], "district", got["start"][0][2], self.known["districts"] + list(self.out.get("stands", {})))
            if "task" in got:
                if m[2] not in TASK_SHAPES:
                    raise Mistake(got["task"][0][0], f"only a climb, a storm or a hand-over has a task, and this is a {m[2]} day")
                day["task"] = self.one_of(got["task"][0][0], f"{m[2]} (tasks.json)", got["task"][0][2], self.known["tasks"][m[2]] + ["none"])
            for key in ("if", "until"):
                if key in got:
                    day[key] = self.cond(got[key][0][0], got[key][0][2])
            for pat, alias, haunt in got.get("place", []):
                day.setdefault("places", {})[self.person(pat, alias or "")] = self.one_of(pat, "place to stand (routines.json)", haunt, self.known["haunts"] + list(self.out.get("stands", {})))
            for pat, alias, stops in got.get("route", []):
                way = []
                for x in stops.split(","):
                    q = re.fullmatch(rf"([01](?:\.\d+)?)\s+({ID})(?:\s+(.+))?", x.strip())
                    if not q or (way and float(q[1]) <= way[-1]["at"]):
                        raise Mistake(pat, "write it like this: `route saga: 0 home tying bows, 0.3 flowerbeds` (when, as a fraction of the day, where, and what they do there), in order")
                    way.append({"at": float(q[1]), "haunt": self.one_of(pat, "place to stand (routines.json)", q[2], ["home"] + self.known["haunts"] + list(self.out.get("stands", {}))), **({"doing": q[3]} if q[3] else {})})
                day.setdefault("routes", {})[self.person(pat, alias or "")] = way
            for pat, alias, what in got.get("night", []):
                q = re.fullmatch(rf"({ID})\s+(.+)", what)
                if not q:
                    raise Mistake(pat, "write it like this: `night lumi: clock_square_e counting the lamps` (where they are after dark, and what they do)")
                day.setdefault("night", {})[self.person(pat, alias or "")] = {"haunt": self.one_of(pat, "place to stand (routines.json)", q[1], ["home"] + self.known["haunts"] + list(self.out.get("stands", {}))), "doing": q[2]}
            if "absent" in got:
                day["absent"] = [self.person(got["absent"][0][0], x.strip()) for x in got["absent"][0][2].split(",")]
            for pat, mid, what in got.get("mail", []):
                q = re.fullmatch(rf"({ID})\s+to\s+({ID})", what)
                if not q or not mid:
                    raise Mistake(pat, "write it like this: `mail glasses: glasses_case to elsa` (your name for it, the parcel's id, who gets it)")
                day.setdefault("mail", []).append({"id": mid, "def": self.one_of(pat, "parcel (parcels.json)", q[1], self.known["parcels"]), "to": self.person(pat, q[2])})
            if "blocks" in got:
                pat, _, other = got["blocks"][0]
                got.setdefault("block", [])[:0] = self.known["blocks"][self.one_of(pat, "day of the story that is used", other, self.known["blocks"])]
            for x in self.known["laid"].get(m[1], []):
                got.setdefault("block", []).append(x)
            for x in got.get("block", []):
                day.setdefault("blocks", []).append(self.thing_in_town(*x))
            self.out["days"].append(day)
        elif m := re.fullmatch(rf"letter\s+({ID}):\s*(.+)", t):
            got, rest = self.props(body, ["from", "to", "big", "cover", "ready", "say"])
            for key in ("from", "to"):
                if key not in got:
                    raise Mistake(at, f"who is the letter {key}? Add a `{key}:` line")
            letter = {"id": m[1], "name": m[2], "from": self.person(got["from"][0][0], got["from"][0][2]), "to": self.person(got["to"][0][0], got["to"][0][2]),
                      **({"big": True} if "big" in got else {}), **({"cover": got["cover"][0][2]} if "cover" in got else {}),
                      **({"ready": self.cond(got["ready"][0][0], got["ready"][0][2])} if "ready" in got else {}),
                      **({"say": {self.one_of(pat, "thing to do with a letter", what or "", CHOICES): self.short(pat, words) for pat, what, words in got["say"]}} if "say" in got else {}), "on": {}, "src": at}
            i = 0
            while i < len(rest):
                o = re.fullmatch(r"on\s+(\w+):", rest[i].text)
                if not o:
                    raise Mistake(rest[i].at, "here comes `on deliver:`, `on return:`, `on open:` or `on hold:`, with its lines indented under it")
                what = self.one_of(rest[i].at, "thing to do with a letter", o[1], CHOICES)
                if what in letter["on"]:
                    raise Mistake(rest[i].at, f"`on {what}` is here twice")
                j = i + 1
                while j < len(rest) and rest[j].indent > rest[i].indent:
                    j += 1
                letter["on"][what] = self.body(rest[i + 1:j], rest[i].at)
                i = j
            for what in ("deliver", "return", "open"):
                if what not in letter["on"]:
                    raise Mistake(at, f"the letter needs `on {what}:`")
            self.out["letters"].append(letter)
        elif m := re.fullmatch(rf"ending\s+({ID}):\s*(.+)", t):
            got, rest = self.props(body, ["if", "more", "card"])
            card = []
            for x in (got["card"][0][2].split(";") if "card" in got else []):
                what, _, when = x.strip().partition(" if ")
                card.append({"show": self.one_of(got["card"][0][0], "thing to draw on a postcard", what, CARD), **({"if": self.cond(got["card"][0][0], when)} if when else {})})
            told = []
            for x in rest:
                e = re.fullmatch(r"(?:\[if\s+([^\]]*)\]\s*)?>\s*(.+)", x.text)
                if not e:
                    raise Mistake(x.at, "an ending is told in lines that start with > (or `[if …] >`)")
                told.append({"if": self.cond(x.at, e[1]), "text": e[2]} if e[1] else e[2])
            if not rest:
                raise Mistake(at, "the ending has no words")
            self.out["endings"].append({"id": m[1], "title": m[2], "text": told, **({"more": True} if "more" in got else {}), **({"card": card} if card else {}), **({"if": self.cond(got["if"][0][0], got["if"][0][2])} if "if" in got else {}), "src": at})
        elif m := re.fullmatch(rf"scene\s+({ID})\s+(with|at)\s+(.+)", t):
            got, rest = self.props(body, ["day", "if", "priority", "again", "time", "weather"])
            scene = {"id": m[1], "npc": "", "at": "talk", "src": at}
            if m[2] == "with":
                who, *how = m[3].split()
                scene["npc"] = self.person(at, who)
                if how:
                    scene["at"] = how[1]
                    if how[1] == "show":
                        scene["item"] = "any" if how[2] == "any" else self.thing(at, how[2])
                    elif how[1] in ("lesson", "quest"):
                        scene["item"] = f"{how[2]}:{how[3]}"
                    elif how[1] == "mail":
                        scene["item"] = self.need(at, "piece of mail", how[2])
            else:
                where = m[3].split()
                scene["at"] = "spot" if where[0] == "air" else where[0]
                if where[0] == "air":
                    scene["air"] = True
                if scene["at"] == "spot":
                    try:
                        scene["spot"] = [float(x) if "." in x else int(x) for x in where[1:4]]
                        look, = where[4:] or ["flower"]
                    except ValueError:
                        raise Mistake(at, "a spot is written `at spot x y z shell`")
                    if len(scene["spot"]) != 3:
                        raise Mistake(at, "a spot is written `at spot x y z shell`")
                    scene["look"] = self.one_of(at, "look for a spot", look, LOOKS)
            if "day" in got:
                scene["days"] = [self.need(got["day"][0][0], "day", x.strip()) for x in got["day"][0][2].split(",")]
            if "if" in got:
                scene["if"] = self.cond(got["if"][0][0], got["if"][0][2])
            if "priority" in got:
                if not re.fullmatch(r"-?\d+", got["priority"][0][2]):
                    raise Mistake(got["priority"][0][0], "priority is a whole number")
                scene["priority"] = int(got["priority"][0][2])
            if "again" in got:
                self.one_of(got["again"][0][0], "way to repeat", got["again"][0][2], ["daily"])
                scene["repeat"] = True
            when = {}
            if "time" in got and got["time"][0][2] == "night":
                scene["night"] = True
            elif "time" in got:
                when["time"] = self.listed(got, "time", "time of day", TIMES)
            if "weather" in got:
                when["weather"] = self.listed(got, "weather", "kind of weather", WEATHERS)
            if when:
                scene["when"] = when
            scene["body"] = self.body(rest, at)
            self.out["scenes"].append(scene)


def known():
    npcs, tasks, regions = load("npcs.json"), load("tasks.json"), load("regions.json")
    restored = {x["requires"] for name in ("npcs.json", "parcels.json", "testIsland.json", "regions.json") for x in walk(load(name)) if isinstance(x.get("requires"), str) and not x["requires"].startswith("visitor:")}
    rounds = load("rounds.json") if (DATA / "rounds.json").exists() else {}
    couriers = load("couriers.json") if (DATA / "couriers.json").exists() else rounds.get("couriers", [])
    skills, courses = load("storyskills.json"), ROOT / "story" / "courses.json"
    return {
        "courses": json.loads(courses.read_text(encoding="utf-8")) if courses.exists() else {},
        "npcs": [n["id"] for n in npcs], "looks": {**{n["id"]: n["look"] for n in npcs}, **{c["id"]: c["look"] for c in (couriers if isinstance(couriers, list) else couriers.get("couriers", [])) if "look" in c}}, "couriers": [c["id"] for c in (couriers if isinstance(couriers, list) else couriers.get("couriers", []))],
        "restored": sorted(restored), "districts": [d["id"] for d in regions["districts"]],
        "haunts": list(load("routines.json")["haunts"]), "animals": [p["id"] for p in load("pets.json")],
        "parcels": [p["id"] for p in load("parcels.json")],
        "tasks": {k: [t["id"] for t in tasks if t["kind"] == k] for k in TASK_SHAPES},
        "skills": {c: [s["id"] for s in t["skills"]] for c, t in skills.items()},
    }


def walk(x):
    if isinstance(x, dict):
        yield x
        for v in x.values():
            yield from walk(v)
    elif isinstance(x, list):
        for v in x:
            yield from walk(v)


def main():
    args = sys.argv[1:]

    def option(name, default):
        return Path(args[args.index(name) + 1]) if name in args else default

    src, out = option("--src", ROOT / "story"), option("--out", DATA / "story")
    facts, errors, made, shown = known(), [], {}, []
    shelf = {folder.name: sorted(folder.glob("*.txt"), key=lambda f: (int((re.match(r"\d+", f.stem) or [0])[0]), f.stem)) for folder in sorted(p for p in src.iterdir() if p.is_dir())}
    for name, files in shelf.items():
        if not files:
            continue
        beside = src / name / "life.json"
        life = json.loads(beside.read_text(encoding="utf-8")) if beside.exists() else None
        if life and (src / name / "letters.json").exists():
            life["post"] = json.loads((src / name / "letters.json").read_text(encoding="utf-8"))
        if life and (src / name / "living.json").exists():
            life["living"] = json.loads((src / name / "living.json").read_text(encoding="utf-8"))
        s = Story(name, files, dict(facts), shelf, life)
        errors += s.errors
        if s.blurb:
            # On the title's list, without its text having to be fetched.
            shown.append({"id": name, "title": s.out["title"], "courier": s.out["courier"], "days": len(s.out["days"]), "blurb": s.blurb})
        made[name] = json.dumps(s.out, ensure_ascii=False, indent=1) + "\n"
    if errors:
        sys.exit("\n".join(errors))
    shown.sort(key=lambda x: facts["couriers"].index(x["courier"]) if x["courier"] in facts["couriers"] else 99)
    listed, index = json.dumps(shown, ensure_ascii=False, indent=1) + "\n", out.parent / "stories.json"
    if "--check" in args:
        if shown and (not index.exists() or index.read_text(encoding="utf-8") != listed):
            sys.exit("src/data/stories.json is out of date: run python3 tools/story.py")
        stale = [k for k, v in made.items() if not (out / f"{k}.json").exists() or (out / f"{k}.json").read_text(encoding="utf-8") != v]
        extra = [f.stem for f in out.glob("*.json") if f.stem not in made] if out.exists() else []
        if stale or extra:
            sys.exit(f"src/data/story is out of date ({', '.join(stale + extra)}): run python3 tools/story.py")
        return
    out.mkdir(parents=True, exist_ok=True)
    if shown:
        index.write_text(listed, encoding="utf-8")
    for f in out.glob("*.json"):
        if f.stem not in made:
            f.unlink()
    for k, v in made.items():
        (out / f"{k}.json").write_text(v, encoding="utf-8")
        print("wrote", out / f"{k}.json")


if __name__ == "__main__":
    main()
