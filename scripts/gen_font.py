# /// script
# requires-python = ">=3.11"
# dependencies = ["fonttools[woff]", "brotli"]
# ///
"""Pretendard Variable(watv.org와 동일)을 페이지에서 실제 쓰는 글자만 서브셋해 셀프호스팅.

CDN 의존 없이 동일 출처에서 서빙하고 오프라인에서도 동작하게 한다.
public/index.html의 텍스트가 바뀌면 다시 실행: `bun run font`
"""
import re
import urllib.request
from pathlib import Path

from fontTools import subset

ROOT = Path(__file__).resolve().parent.parent
SRC_URL = (
    "https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/"
    "packages/pretendard/dist/web/variable/woff2/PretendardVariable.woff2"
)
OUT = ROOT / "public/fonts/pretendard-subset.woff2"

# app.js가 런타임에 그리는 동적 한글(절기/시간/상태/안내 메시지)도 빠짐없이 포함
DYNAMIC = (
    "하절기동절기켜짐꺼짐확인중연결실패홈화면추가필요이브라우저는알림미지원"
    "오전오후시분알림이켜졌어요기도시간에만나요등록에실패했어요잠시후다시시도해주세요"
    "차단되어있어요브라우저설정에서허용해주세요껐어요"
)


def collect_chars() -> str:
    html = (ROOT / "public/index.html").read_text(encoding="utf-8")
    text = re.sub(r"<[^>]+>", "", html)
    chars = {c for c in (set(text) | set(DYNAMIC)) if c.strip() and ord(c) >= 0x20}
    return "".join(sorted(chars))


def main() -> None:
    src = ROOT / "scripts/.pretendard-src.woff2"
    if not src.exists():
        urllib.request.urlretrieve(SRC_URL, src)  # noqa: S310
    chars = collect_chars()
    opts = subset.Options()
    opts.flavor = "woff2"
    opts.layout_features = ["*"]
    opts.name_IDs = ["*"]
    opts.notdef_outline = True
    font = subset.load_font(str(src), opts)
    s = subset.Subsetter(options=opts)
    s.populate(text=chars)
    s.subset(font)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    subset.save_font(font, str(OUT), opts)
    print(f"font subset: {len(set(chars))} glyphs -> {OUT.stat().st_size // 1024}K")


if __name__ == "__main__":
    main()
