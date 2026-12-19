"""Desert Delivery asset setup (Windows / Mac / Linux).

Usage, from the game folder (where index.html and style.css are):
    python setup_assets.py                 # zips are in this same folder
    python setup_assets.py "C:\\path\\to\\zips"
"""
import os
import sys
import shutil
import zipfile

SRC = sys.argv[1] if len(sys.argv) > 1 else "."
OUT = os.getcwd()
os.makedirs(os.path.join(OUT, "models"), exist_ok=True)

MODELS = {
    "kenney_watercraft-pack": ("wc", [
        "boat-speed-a", "boat-speed-b", "boat-speed-c", "boat-speed-d",
        "boat-sail-a", "boat-sail-b", "boat-fishing-small", "boat-row-small",
        "ship-small", "ship-cargo-a", "buoy", "buoy-flag", "ramp", "gate-finish"]),
    "kenney_castle-kit": ("castle", [
        "bridge-straight", "bridge-straight-pillar", "bridge-draw",
        "tree-large", "tree-small", "rocks-large", "flag"]),
    "kenney_survival-kit": ("sv", [
        "tree", "tree-tall", "tree-autumn", "grass-large", "patch-grass",
        "rock-a", "rock-b", "rock-sand-a", "rock-sand-b", "tent",
        "campfire-pit", "fence", "signpost"]),
    "kenney_fantasy-town-kit_2_0": ("ft", [
        "tree-high-round", "tree-crooked", "hedge", "windmill", "watermill",
        "lantern", "rock-large", "fence"]),
    "kenney_cube-pets_1_0": ("pet", [
        "animal-deer", "animal-cow", "animal-giraffe", "animal-elephant",
        "animal-monkey", "animal-parrot", "animal-tiger", "animal-fish",
        "animal-crab", "animal-penguin", "animal-bunny"]),
}


def open_zip(name):
    p = os.path.join(SRC, name + ".zip")
    if not os.path.isfile(p):
        # 2_0 and 2.0 are both used in zip names
        alt = os.path.join(SRC, name.replace("_2_0", "_2.0").replace("_1_0", "_1.0") + ".zip")
        if os.path.isfile(alt):
            p = alt
    if not os.path.isfile(p):
        print("SKIP (zip not found):", name + ".zip")
        return None
    return zipfile.ZipFile(p)


def find(z, filename):
    for n in z.namelist():
        if n.lower().endswith("/" + filename.lower()) or n.lower() == filename.lower():
            if filename.endswith(".glb") and "glb" not in n.lower():
                continue
            return n
    return None


def extract(z, member, dest):
    with z.open(member) as s, open(dest, "wb") as d:
        shutil.copyfileobj(s, d)


for zipname, (prefix, names) in MODELS.items():
    z = open_zip(zipname)
    if not z:
        continue
    for m in names:
        member = find(z, m + ".glb")
        if member:
            extract(z, member, os.path.join(OUT, "models", "%s_%s.glb" % (prefix, m)))
        else:
            print("  missing:", zipname, m)
    print("OK ", zipname)

print("Done. models/: %d files" % len(os.listdir(os.path.join(OUT, "models"))))
print("NOTE: car models (hatchback-sports, race, delivery, van, sedan, taxi, suv, cone) must already be in models/.")


