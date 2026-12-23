#!/usr/bin/env python3
"""Fill the generated catalogue sections of docs/HELP.md from src/data/*.json.

Sections sit between `<!-- BEGIN:name -->` and `<!-- END:name -->`; everything
else in the file is hand-written. Run: python3 tools/gen_help.py
Add `--check` to fail if the file is out of date (for CI or a pre-commit).
"""
import json, re, sys, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA = ROOT / "src" / "data"
OUT = ROOT / "docs" / "HELP.md"


def J(n):
    return json.load(open(DATA / f"{n}.json", encoding="utf-8"))


def esc(s):
    return str(s).replace("|", "\\|").replace("\n", " ")


def table(head, rows):
    out = ["| " + " | ".join(head) + " |", "|" + "|".join("---" for _ in head) + "|"]
    out += ["| " + " | ".join(esc(c) for c in r) + " |" for r in rows]
    return "\n".join(out)


ST = J("stamps")
STAMPS = ST["stamps"]
LOCKS = ST["locks"]
COURIERS = {c["id"]: c for c in J("couriers")["couriers"]}
STYLE = {(s["courier"], s["id"]): s for s in ST["styles"]}
NAME = {s["id"]: s["name"] for s in STAMPS}
RARITY_ORDER = {"common": 0, "uncommon": 1, "rare": 2, "legendary": 3}


def unlock_note(s):
    for k, ids in LOCKS.items():
        if s["id"] in ids:
            who = {"common": "any round finished",
                   "legendary": "reach Ascension 5",
                   "courier_legendary": "reach Ascension 6 (that courier only)",
                   "courier_legendary2": "reach Ascension 15 (that courier only)",
                   "badges": "reach Ascension 8",
                   "skerries": "finish Ilse's story on the Skerries", "fell": "finish Mei's story in Chinatown"}.get(k, f"win a round as {COURIERS[k]['name']}" if k in COURIERS else k)
            return f"locked: {who}"
    return ""


def stamp_rows(items):
    rows = []
    for s in sorted(items, key=lambda s: (RARITY_ORDER[s["rarity"]], s["name"])):
        notes = []
        if s.get("style"):
            sub = STYLE.get((s.get("courier"), s["style"]))
            if sub:
                notes.append(f"{sub['name']} style")
        if s.get("requires"):
            notes.append(f"needs the {s['requires']} skill")
        if s.get("needs"):
            notes.append(f"works with {s['needs']}")
        if s.get("role"):
            notes.insert(0, f"role: {s['role']}")
        u = unlock_note(s)
        if u:
            notes.append(u)
        rows.append([s["name"], s["rarity"], ", ".join(s["tags"]), s["blurb"], "; ".join(notes)])
    return rows


HEAD = ["Stamp", "Rarity", "Tags", "What it does", "Notes"]


def sec_stamps():
    parts = []
    special = lambda s: any(s.get(k) for k in ("keepsake", "skill", "innate", "subclass", "bargain"))
    shared = [s for s in STAMPS if not s.get("courier") and not special(s)]
    parts.append(f"### Shared Stamps ({len(shared)})\n\nAny courier can take these.\n\n" + table(HEAD, stamp_rows(shared)))
    for cid, c in COURIERS.items():
        mine = [s for s in STAMPS if s.get("courier") == cid and not special(s)]
        parts.append(f"### {c['name']} {c['title']} ({len(mine)})\n\n" + table(HEAD, stamp_rows(mine)))
    for key, title, blurb in (
        ("bargain", "Bargains", "Each changes a rule and costs something. The round's shop always has one; a book holds two at most."),
        ("keepsake", "Keepsakes", "Found, not bought. They cost no book pages."),
        ("skill", "Skill Stamps", "Teach a movement skill. Other Stamps may need one."),
        ("innate", "Innate and subclass Stamps", "Granted by a courier or a subclass; never sold."),
    ):
        items = [s for s in STAMPS if s.get(key)]
        if key == "innate":
            items = [s for s in STAMPS if s.get("innate") or s.get("subclass")]
        parts.append(f"### {title} ({len(items)})\n\n{blurb}\n\n" + table(HEAD, stamp_rows(items)))
    return "\n\n".join(parts)


def effects_text(blurb):
    return blurb


def sec_synergies():
    rows = []
    for s in ST["synergies"]:
        if s.get("courier"):
            kind, key = "courier set (3 of that courier's Stamps)", COURIERS[s["courier"]]["name"]
        else:
            kind, key = f"tag set ({s.get('count', 3)} Stamps)", s["tag"]
        rows.append([s["name"], kind, key, s["blurb"]])
    return table(["Synergy", "Kind", "Tag / courier", "Effect"], rows)


def sec_combos():
    rows = []
    for c in ST["combos"]:
        rows.append([c["name"], " + ".join(NAME.get(n, n) for n in c["needs"]), c["blurb"], c.get("hint", "")])
    return table(["Combo", "Needs", "Effect", "Hint shown in game"], rows)


def sec_subclasses():
    parts = []
    for cid, c in COURIERS.items():
        rows = []
        for (cc, sid), s in STYLE.items():
            if cc != cid:
                continue
            rows.append([f"{s['name']} (style {sid})", s["blurb"], s["bonus"]["blurb"], s["cost"]["blurb"],
                         s["capstone"]["blurb"], s["mastery"]["blurb"]])
        hyb = [s["hybrid"] for (cc, _), s in STYLE.items() if cc == cid and s.get("hybrid")]
        parts.append(f"#### {c['name']}\n\n" + table(["Style", "Idea", "Bonus (3 Stamps)", "Cost", "Capstone (5)", "Mastery (7)"], rows))
        # one hybrid per subclass pair
        if hyb:
            parts.append("Hybrid set (2 Stamps of each style): " + "; ".join(f"**{h['name']}** — {h['blurb']}" for h in hyb))
    return "\n\n".join(parts)


def sec_couriers():
    rows = []
    for c in COURIERS.values():
        rows.append([f"{c['icon']} {c['name']} {c['title']}", c["blurb"], c["signature"], c["drawback"],
                     ", ".join(c.get("kit", [])), c["challenge"]["goal"]])
    return table(["Courier", "Pitch", "Signature", "Drawback", "Kit", "Challenge"], rows)


def sec_ascension():
    A = J("ascension")
    rows = [[f"A{l['level']}", l["name"], l["blurb"]] for l in A["levels"]]
    return table(["Level", "Name", "Rule added"], rows)


def sec_cards():
    D = J("daycards")
    rows = []
    for c in D["cards"]:
        rows.append([c["name"], "gentle" if c.get("gentle") else "hard", c["weather"], c["event"],
                     ", ".join(c["focus"]), c["blurb"]])
    t1 = table(["Day card", "Kind", "Weather", "Event", "Districts", "Blurb"], rows)
    fr = []
    for f in D["festivals"]:
        fr.append([f["name"], f"A{f['minAscension']}+" if f.get("minAscension") else "always", f["target"], f["blurb"]])
    t2 = table(["Festival (day 5)", "Joins", "Target", "Blurb"], fr)
    return t1 + "\n\n" + t2


def sec_gear_pets():
    g = table(["Gear", "Cost (Coins)", "Effect"], [[x["name"], x["cost"], x["blurb"]] for x in J("gear")])
    p = table(["Pet", "Cost (Coins)", "Carries", "Ability"],
              [[x["name"], x["cost"], x.get("carry", 0), x["blurb"]] for x in J("pets")])
    return g + "\n\n" + p


def sec_cosmetics():
    rows = []
    for c in J("cosmetics"):
        how = f"commission `{c['commission']}`" if c.get("commission") else (f"{c['cost']} Coins" if c.get("cost") else "reward")
        rows.append([c["name"], c["slot"], how])
    return table(["Item", "Slot", "How to get it"], rows)


def sec_badges():
    rows = [[f"{b['icon']} {b['name']}", b["blurb"], "★" * b["rarity"]] for b in J("badges")]
    return table(["Badge", "Earned by", "Rarity"], rows)


def sec_commissions():
    rows = []
    for c in J("commissions"):
        r = c["reward"]
        reward = f"{r.get('postStamps', 0)} post stamps" + (f" + {r['cosmetic']}" if r.get("cosmetic") else "")
        rows.append([c["name"], f"A{c['minAscension']}+" if c["minAscension"] else "always", c["blurb"], reward])
    return table(["Commission", "Appears", "Goal", "Reward"], rows)


def sec_trophies():
    rows = [[t["name"], f"A{t['level']}", t["where"]] for t in J("trophies")["trophies"]]
    return table(["Trophy", "Built by the first win at", "Where"], rows)


def sec_flourishes():
    F = J("flourishes")
    rows = [[f["id"], f["text"]] for f in F["flourishes"]]
    return f"Each flourish adds {int(F['bonus'] * 100)}% of the base tip.\n\n" + table(["Flourish", "Text"], rows)


def sec_parcels():
    P = J("parcels")
    items = P if isinstance(P, list) else next(v for v in P.values() if isinstance(v, list))
    import collections
    tr = collections.Counter(t for p in items for t in p.get("traits", []))
    sz = collections.Counter(p.get("size", "small") for p in items)
    return (f"{len(items)} parcel definitions. Sizes: " + ", ".join(f"{k} {v}" for k, v in sz.most_common()) +
            ". Traits: " + ", ".join(f"{k} {v}" for k, v in tr.most_common()) + ".")


def sec_counts():
    import collections
    r = collections.Counter(s["rarity"] for s in STAMPS)
    return (f"{len(STAMPS)} Stamps ({r['common']} common, {r['uncommon']} uncommon, {r['rare']} rare, "
            f"{r['legendary']} legendary), {len(ST['synergies'])} synergies (tag sets and courier sets), {len(ST['combos'])} combos, "
            f"{len(ST['styles'])} subclasses.")


SECTIONS = {
    "counts": sec_counts, "couriers": sec_couriers, "subclasses": sec_subclasses, "stamps": sec_stamps,
    "synergies": sec_synergies, "combos": sec_combos, "ascension": sec_ascension, "cards": sec_cards,
    "gearpets": sec_gear_pets, "cosmetics": sec_cosmetics, "badges": sec_badges,
    "commissions": sec_commissions, "trophies": sec_trophies, "flourishes": sec_flourishes,
    "parcels": sec_parcels,
}


def main():
    text = OUT.read_text(encoding="utf-8")
    for name, fn in SECTIONS.items():
        pat = re.compile(rf"(<!-- BEGIN:{name} -->\n).*?(<!-- END:{name} -->)", re.S)
        if not pat.search(text):
            print(f"warning: no markers for {name}", file=sys.stderr)
            continue
        text = pat.sub(lambda m: m.group(1) + fn() + "\n" + m.group(2), text)
    if "--check" in sys.argv:
        if text != OUT.read_text(encoding="utf-8"):
            sys.exit("docs/HELP.md is out of date: run python3 tools/gen_help.py")
        return
    OUT.write_text(text, encoding="utf-8")
    print("wrote", OUT)


if __name__ == "__main__":
    main()
