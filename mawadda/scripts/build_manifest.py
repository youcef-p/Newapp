#!/usr/bin/env python3
"""Build www/data/positions.json and optimised assets from the raw positions folder.

Usage: python3 scripts/build_manifest.py /path/to/extracted/positions [--out www]
Skips the duplicate 'All_Sex' folder and the empty '_extra_old_partial' folder.
Images are converted to WebP (max 960px wide); videos are copied as-is.
"""
import json, re, shutil, sys, pathlib
from PIL import Image

SKIP = {"All_Sex", "_extra_old_partial"}

# category folder -> (id, English, Arabic noun, gender, base tokens (alternatives), enabled by default)
CATS = {
 "Amazon":      ("amazon",      "Amazon",      "الأمازونية",     "f", [["amazon"]], True),
 "Bodyguard":   ("bodyguard",   "Bodyguard",   "الحارس الشخصي",  "m", [["bodyguard"]], True),
 "Bull":        ("bull",        "Bull",        "الثور",          "m", [["bull"]], True),
 "Bumpers":     ("bumpers",     "Bumpers",     "المصدّات",       "f", [["bumpers"]], True),
 "Butterfly":   ("butterfly",   "Butterfly",   "الفراشة",        "f", [["butterfly"]], True),
 "Cowgirl":     ("cowgirl",     "Cowgirl",     "الفارسة",        "f", [["cowgirl"]], True),
 "Crab":        ("crab",        "Crab",        "السلطعون",       "m", [["crab"]], True),
 "Cradle":      ("cradle",      "Cradle",      "المهد",          "m", [["cradle"]], True),
 "Dancer":      ("dancer",      "Dancer",      "الراقصة",        "f", [["dancer"]], True),
 "Doggy_Style": ("doggy",       "Doggy Style", "الوضع الخلفي",   "m", [["doggy"]], True),
 "Groundhog":   ("groundhog",   "Groundhog",   "المرموط",        "m", [["groundhog"]], True),
 "Guard":       ("guard",       "Guard",       "الحارس",         "m", [["guard"]], True),
 "Hanger":      ("hanger",      "Hanger",      "المعلاق",        "m", [["hanger"]], True),
 "In_a_Car":    ("car",         "In a Car",    "في السيارة",     "f", [], False),
 "Lap_Dance":   ("lap-dance",   "Lap Dance",   "رقصة الحضن",     "f", [["lap", "dance"]], True),
 "Lotus":       ("lotus",       "Lotus",       "اللوتس",         "m", [["lotus"]], True),
 "Missionary":  ("missionary",  "Missionary",  "الوضع التقليدي", "m", [["missionary"]], True),
 "Pile_Driver": ("pile-driver", "Pile Driver", "الحفّار",        "m", [["pile", "driver"]], True),
 "Rodeo":       ("rodeo",       "Rodeo",       "الروديو",        "m", [["rodeo"]], True),
 "Saint":       ("saint",       "Saint",       "القديس",         "m", [["saint"]], True),
 "Scissors":    ("scissors",    "Scissors",    "المقص",          "m", [["scissors"]], True),
 "Sinner":      ("sinner",      "Sinner",      "الخاطئ",         "m", [["sinner"]], True),
 "Spoons":      ("spoons",      "Spoons",      "الملعقة",        "f", [["spoon"], ["spoons"]], True),
 "Wheelbarrow": ("wheelbarrow", "Wheelbarrow", "عربة اليد",      "f", [["wheelbarrow"]], True),
}

# modifier -> Arabic masculine adjective (feminine = + ة)
MODS = {
 "aerial":"الهوائي","collapsed":"المنهار","lazy":"الكسول","lunging":"المندفع","lying":"المستلقي",
 "planted":"الثابت","pressed":"المضغوط","scissored":"المتقاطع","squatting":"المتقرفص","standing":"الواقف",
 "kneeling":"الراكع","sitting":"الجالس","closed":"المغلق","open":"المفتوح","downward":"المنخفض",
 "facedown":"المنكفئ","froggy":"الضفدعي","inverted":"المقلوب","raised":"المرتفع","restrained":"المقيّد",
 "supported":"المدعوم","twisted":"الملتوي","tilted":"المائل","wrapped":"الملتف","folded":"المطوي",
 "mixed":"المختلط","split":"المنفرج","tucked":"المنكمش","crabby":"السلطعوني","reclined":"المتكئ",
 "bridged":"الجسري","arched":"المقوّس","bent":"المنحني","bipolar":"المتعاكس","crossed":"المتشابك",
 "mounted":"المعتلي","snared":"المحاصر","grounded":"الأرضي","oystered":"المحاري","upright":"المنتصب",
 "dipping":"الهابط","tilted":"المائل",
}
# irregular variant slugs: (category folder, slug) -> (English, Arabic)
SPECIAL = {
 ("Bull","bulldog"): ("Bulldog","البولدوغ"),
 ("Bumpers","bumper-battle"): ("Bumper Battle","معركة المصدّات"),
 ("Bumpers","bumper-tower"): ("Bumper Tower","برج المصدّات"),
 ("Doggy_Style","fire-hydrant"): ("Fire Hydrant","صنبور الإطفاء"),
 ("Doggy_Style","standing-fire-hydrant"): ("Standing Fire Hydrant","صنبور الإطفاء الواقف"),
 ("Scissors","scissored-flagpole"): ("Scissored Flagpole","السارية المتقاطعة"),
}

def title(tokens): return " ".join(t.capitalize() for t in tokens)

def parse(cat_folder, slug):
    cid, cen, car, gender, bases, _ = CATS[cat_folder]
    if (cat_folder, slug) in SPECIAL:
        return SPECIAL[(cat_folder, slug)] + (False,)
    toks = slug.split("-")
    rotated = toks[-1] == "180"
    if rotated: toks = toks[:-1]
    if cat_folder == "In_a_Car":
        en = title(toks).replace("Drivers", "Driver's")
        return (en, None, rotated)
    for b in bases:
        if toks[-len(b):] == b:
            mods = toks[:-len(b)]
            break
    else:
        raise SystemExit(f"cannot find base for {cat_folder}/{slug}")
    missing = [m for m in mods if m not in MODS]
    if missing: raise SystemExit(f"unmapped modifier(s) {missing} in {cat_folder}/{slug}")
    en = " ".join([title(mods), cen]).strip()
    ar = " ".join([car] + [MODS[m] + ("ة" if gender == "f" else "") for m in mods])
    if rotated:
        en += " (180°)"; ar += " (180°)"
    return (en, ar, rotated)

def main():
    src = pathlib.Path(sys.argv[1])
    out = pathlib.Path(sys.argv[sys.argv.index("--out")+1]) if "--out" in sys.argv else pathlib.Path("www")
    adir = out / "assets" / "positions"
    if adir.exists(): shutil.rmtree(adir)
    adir.mkdir(parents=True)
    cats, items = [], []
    for cat_folder in sorted(p.name for p in src.iterdir() if p.is_dir() and p.name not in SKIP):
        cid, cen, car, gender, bases, enabled = CATS[cat_folder]
        cats.append({"id": cid, "name": {"en": cen, "ar": car}, "enabled": enabled})
        car_n = 0
        for vdir in sorted((src/cat_folder).iterdir()):
            if not vdir.is_dir(): continue
            pngs, mp4s = sorted(vdir.glob("*.png")), sorted(vdir.glob("*.mp4"))
            if len(pngs) != 1: raise SystemExit(f"{vdir}: expected exactly 1 png, got {len(pngs)}")
            en, ar, rot = parse(cat_folder, vdir.name)
            car_n += 1
            if ar is None: ar = f"{car} {car_n}"
            pid = f"{cid}--{vdir.name}"
            im = Image.open(pngs[0]).convert("RGBA")
            if im.width > 960: im = im.resize((960, round(im.height*960/im.width)), Image.LANCZOS)
            im.save(adir/f"{pid}.webp", "WEBP", quality=80, method=4)
            vid = None
            if mp4s:
                shutil.copy(mp4s[0], adir/f"{pid}.mp4"); vid = f"assets/positions/{pid}.mp4"
            items.append({"id": pid, "category": cid, "name": {"en": en, "ar": ar},
                          "image": f"assets/positions/{pid}.webp", "video": vid, "rotated": rot})
    (out/"data").mkdir(exist_ok=True)
    (out/"data"/"positions.json").write_text(json.dumps({"version": 1, "categories": cats, "positions": items}, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{len(cats)} categories, {len(items)} positions, {sum(1 for i in items if i['video'])} with video")

if __name__ == "__main__": main()
