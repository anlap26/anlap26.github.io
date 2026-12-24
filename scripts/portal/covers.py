"""Cover images from each game's existing art. No third-party images."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "games/play/portal-builds/listing"
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"

GAMES = {
    "pava-frost-rush": {
        "title": "PAVA FROST RUSH",
        "art": ROOT / "games/play/pava-frost-rush/og-pava-frost-rush.jpg",
        "focus": (0.55, 0.48),
    },
    "pava-run": {
        "title": "PAVA RUN",
        "art": ROOT / "games/play/pava-run/og-pava-run.jpg",
        "focus": (0.22, 0.52),
    },
    "dragon-maze": {
        "title": "DRAGON MAZE",
        "art": ROOT / "games/play/dragon-maze/og-dragon-maze.jpg",
        "focus": (0.38, 0.45),
    },
}

# GamePix sizes come from the public dashboard bundle at my.gamepix.com:
# cover at least 1360x850, icon at least 256x256. The picker also labels
# max file size as 1.5 MB for the cover and 1 MB for the icon.
SIZES = {
    "gamedistribution": [(512, 512), (512, 384), (200, 120), (1280, 550), (1280, 720)],
    "crazygames": [(1920, 1080), (800, 1200), (800, 800)],
    "gamepix": [(1360, 850), (256, 256)],
}


def cover_crop(im, w, h, focus):
    src_w, src_h = im.size
    scale = max(w / src_w, h / src_h)
    nw, nh = int(src_w * scale + 0.5), int(src_h * scale + 0.5)
    im = im.resize((nw, nh), Image.Resampling.LANCZOS)
    cx, cy = int(focus[0] * nw), int(focus[1] * nh)
    left = min(max(0, cx - w // 2), max(0, nw - w))
    top = min(max(0, cy - h // 2), max(0, nh - h))
    return im.crop((left, top, left + w, top + h))


def draw_title(im, title):
    draw = ImageDraw.Draw(im)
    w, h = im.size
    size = max(14, min(w, h) // 9)
    font = ImageFont.truetype(FONT, size)
    # shrink until the title fits with a margin
    while size > 12:
        font = ImageFont.truetype(FONT, size)
        box = draw.textbbox((0, 0), title, font=font)
        if box[2] - box[0] <= w * 0.9:
            break
        size -= 1
    box = draw.textbbox((0, 0), title, font=font)
    tw, th = box[2] - box[0], box[3] - box[1]
    x = (w - tw) // 2
    y = h - th - max(8, h // 16)
    for dx, dy in ((-2, 0), (2, 0), (0, -2), (0, 2), (-2, -2), (2, 2)):
        draw.text((x + dx, y + dy), title, font=font, fill=(10, 12, 24))
    draw.text((x, y), title, font=font, fill=(255, 236, 170))
    return im


def main():
    for game, spec in GAMES.items():
        art = Image.open(spec["art"]).convert("RGB")
        if game == "pava-run":
            # The source banner already has a title card on the right. Keep the character and sea.
            art = art.crop((0, 0, int(art.size[0] * 0.50), art.size[1]))
        for portal, sizes in SIZES.items():
            dest = OUT / portal / game
            dest.mkdir(parents=True, exist_ok=True)
            for w, h in sizes:
                im = draw_title(cover_crop(art, w, h, spec["focus"]), spec["title"])
                kind = "icon" if portal == "gamepix" and (w, h) == (256, 256) else "cover"
                name = f"{kind}-{w}x{h}.jpg"
                im.save(dest / name, quality=88, optimize=True)
                print(dest / name)


if __name__ == "__main__":
    main()
