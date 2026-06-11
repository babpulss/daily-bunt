# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow"]
# ///
"""상번제 PWA 아이콘 생성 — watv 블루 바탕, 아침/저녁 태양과 제단을 상징하는 형상."""
from PIL import Image, ImageDraw


def make(size: int, path: str) -> None:
    img = Image.new("RGB", (size, size), "#4978f4")
    d = ImageDraw.Draw(img)
    s = size / 512
    # 태양 (흰 원)
    d.ellipse([200 * s, 130 * s, 312 * s, 242 * s], fill="#ffffff")
    # 햇살 세 줄
    w = max(1, int(14 * s))
    for x1, y1, x2, y2 in [(256, 60, 256, 100), (150, 100, 175, 130), (362, 100, 337, 130)]:
        d.line([x1 * s, y1 * s, x2 * s, y2 * s], fill="#ffffff", width=w)
    # 제단을 암시하는 두 단
    d.rounded_rectangle([110 * s, 300 * s, 402 * s, 330 * s], radius=15 * s, fill="#ffffff")
    d.rounded_rectangle([150 * s, 360 * s, 362 * s, 388 * s], radius=14 * s, fill="#cdd9fb")
    img.save(path)


make(192, "public/icons/icon-192.png")
make(512, "public/icons/icon-512.png")
print("icons generated")
