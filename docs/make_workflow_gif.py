#!/usr/bin/env python3
"""Build a looping NEXUS AI workflow GIF for the GitHub README."""

from __future__ import annotations

import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).with_name("nexus-workflow.gif")
W, H = 920, 520
BLACK = (0, 0, 0)
WHITE = (255, 255, 255)
MUTED = (168, 168, 168)
DIM = (88, 88, 88)
LINE = (36, 36, 36)
CARD = (10, 10, 10)
CARD_ON = (18, 18, 18)
EDGE = (42, 42, 42)

STEPS = [
    ("ASK", "Type or tap"),
    ("THINK", "In motion"),
    ("SEARCH", "Web + clock"),
    ("ANSWER", "Bold + bullets"),
    ("NEXT", "Chip sends"),
]
N = len(STEPS)
FRAMES = 90
HOLD = FRAMES // N
FONT_REG = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
FONT_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"

CAPTIONS = [
    (
        "01  Ask",
        "Type, paste code, or upload a file. Guests get 6 chats a day.",
        "Login or signup raises the cap to 30 per UTC day.",
    ),
    (
        "02  Think",
        "A spinning ring, pulse, and wave while the reply is built.",
        "Thinking is never a frozen icon or a static label.",
    ),
    (
        "03  Search",
        "Today, news, and latest always hit live web search.",
        "Name a city and that place’s clock is used — not a guess.",
    ),
    (
        "04  Answer",
        "First line is bold. Then short bullets. No filler.",
        "Writing, code, research, and files all come back this way.",
    ),
    (
        "05  Next",
        "Recommended chips under the reply send on tap.",
        "The letter circle opens Profile and Logout.",
    ),
]


def font(path: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(path, size)


def lerp(a: int, b: int, t: float) -> int:
    return int(a + (b - a) * t)


def mix(c1: tuple[int, int, int], c2: tuple[int, int, int], t: float) -> tuple[int, int, int]:
    t = max(0.0, min(1.0, t))
    return (lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t))


def rounded(draw: ImageDraw.ImageDraw, box, r: int, fill=None, outline=None, width: int = 1) -> None:
    draw.rounded_rectangle(box, radius=r, fill=fill, outline=outline, width=width)


def spark(draw: ImageDraw.ImageDraw, cx: float, cy: float, r: float, color) -> None:
    pts = []
    for i in range(8):
        ang = math.radians(-90 + i * 45)
        rad = r if i % 2 == 0 else r * 0.28
        pts.append((cx + rad * math.cos(ang), cy + rad * math.sin(ang)))
    draw.polygon(pts, fill=color)
    inner = []
    for i in range(8):
        ang = math.radians(-90 + i * 45)
        rad = (r * 0.22) if i % 2 == 0 else (r * 0.08)
        inner.append((cx + rad * math.cos(ang), cy + rad * math.sin(ang)))
    draw.polygon(inner, fill=BLACK)


def card_boxes() -> list[tuple[int, int, int, int]]:
    cw, ch = 132, 158
    gap = 38
    total = N * cw + (N - 1) * gap
    x0 = (W - total) // 2
    y0 = 108
    return [(x0 + i * (cw + gap), y0, x0 + i * (cw + gap) + cw, y0 + ch) for i in range(N)]


def centers(boxes):
    return [((b[0] + b[2]) / 2, (b[1] + b[3]) / 2) for b in boxes]


def draw_ask(draw, cx, cy, t, on: bool) -> None:
    color = WHITE if on else DIM
    for i, dx in enumerate((-16, 0, 16)):
        phase = (t * 2.2 + i * 0.22) % 1.0
        lift = math.sin(phase * math.pi * 2) * (5 if on else 1.5)
        r = 4.2 if on else 3.4
        draw.ellipse((cx + dx - r, cy - r - lift, cx + dx + r, cy + r - lift), fill=color)


def draw_think(draw, cx, cy, t, on: bool) -> None:
    r = 22
    box = (cx - r, cy - r, cx + r, cy + r)
    draw.ellipse(box, outline=LINE, width=3)
    if on:
        start = (t * 360) % 360
        draw.arc(box, start, start + 86, fill=WHITE, width=3)
        draw.ellipse((cx - 3, cy - 3, cx + 3, cy + 3), fill=WHITE)
    else:
        draw.arc(box, 40, 120, fill=DIM, width=3)


def draw_search(draw, cx, cy, t, on: bool) -> None:
    r = 22
    color = WHITE if on else DIM
    draw.ellipse((cx - r, cy - r, cx + r, cy + r), outline=color, width=2)
    draw.ellipse((cx - r * 0.42, cy - r, cx + r * 0.42, cy + r), outline=color, width=1)
    draw.line((cx - r, cy, cx + r, cy), fill=color, width=1)
    draw.line((cx - r * 0.78, cy - 9, cx + r * 0.78, cy - 9), fill=color, width=1)
    draw.line((cx - r * 0.78, cy + 9, cx + r * 0.78, cy + 9), fill=color, width=1)
    if on:
        ang = t * math.pi * 2
        hx, hy = cx + math.cos(ang) * 11, cy + math.sin(ang) * 11
        draw.line((cx, cy, hx, hy), fill=WHITE, width=2)
        draw.ellipse((cx - 2.4, cy - 2.4, cx + 2.4, cy + 2.4), fill=WHITE)


def draw_answer(draw, cx, cy, t, on: bool) -> None:
    widths = (48, 36, 28)
    for i, w in enumerate(widths):
        y = cy - 14 + i * 14
        appear = 1.0 if not on else min(1.0, max(0.0, (t * 1.6 - i * 0.22) * 3))
        color = mix(BLACK, WHITE if i == 0 else MUTED, appear if on else 0.45)
        draw.rounded_rectangle((cx - w, y, cx + w, y + 6), radius=3, fill=color)


def draw_next(draw, cx, cy, t, on: bool) -> None:
    pulse = 1 + (0.08 * math.sin(t * math.pi * 2) if on else 0)
    w, h = 46 * pulse, 16 * pulse
    color = WHITE if on else DIM
    draw.rounded_rectangle((cx - w, cy - h, cx + w, cy + h), radius=14, outline=color, width=2)
    bar_w = 18 + (6 if on else 0)
    draw.rounded_rectangle((cx - bar_w, cy - 3, cx + bar_w, cy + 3), radius=3, fill=color)


ICONS = (draw_ask, draw_think, draw_search, draw_answer, draw_next)


def frame(i: int) -> Image.Image:
    img = Image.new("RGB", (W, H), BLACK)
    d = ImageDraw.Draw(img)
    step = (i // HOLD) % N
    local = (i % HOLD) / HOLD
    boxes = card_boxes()
    mids = centers(boxes)

    brand = "NEXUS AI"
    bf = font(FONT_BOLD, 22)
    bw = d.textlength(brand, font=bf)
    group = 26 + 12 + bw
    gx = (W - group) / 2
    spark(d, gx + 13, 36, 13, WHITE)
    d.text((gx + 32, 22), brand, font=bf, fill=WHITE)
    title = "How a question becomes an answer"
    tw = d.textlength(title, font=font(FONT_REG, 15))
    d.text(((W - tw) / 2, 58), title, font=font(FONT_REG, 15), fill=MUTED)
    kicker = "Guest or account  ·  every device  ·  live web"
    kw = d.textlength(kicker, font=font(FONT_REG, 12))
    d.text(((W - kw) / 2, 80), kicker, font=font(FONT_REG, 12), fill=DIM)

    y_line = boxes[0][1] + 58
    d.line((mids[0][0] + 40, y_line, mids[-1][0] - 40, y_line), fill=LINE, width=2)

    travel = (step + local) / N
    x1, x2 = mids[0][0] + 40, mids[-1][0] - 40
    px = x1 + (x2 - x1) * travel
    for k in range(5):
        gx = px - k * 14
        if x1 <= gx <= x2:
            shade = mix(WHITE, BLACK, 0.15 + k * 0.18)
            d.ellipse((gx - 3.4, y_line - 3.4, gx + 3.4, y_line + 3.4), fill=shade)

    for n, box in enumerate(boxes):
        on = n == step
        if on:
            gbox = (box[0] - 6, box[1] - 6, box[2] + 6, box[3] + 6)
            rounded(d, gbox, 22, outline=mix(BLACK, WHITE, 0.28 + 0.2 * math.sin(local * math.pi)), width=2)
        rounded(
            d,
            box,
            18,
            fill=CARD_ON if on else CARD,
            outline=WHITE if on else EDGE,
            width=2 if on else 1,
        )
        badge = f"0{n + 1}"
        bfont = font(FONT_BOLD, 10)
        bx = box[0] + 12
        by = box[1] + 10
        d.text((bx, by), badge, font=bfont, fill=WHITE if on else DIM)
        cx = (box[0] + box[2]) / 2
        ICONS[n](d, cx, box[1] + 58, local, on)
        label = STEPS[n][0]
        lf = font(FONT_BOLD, 13)
        lw = d.textlength(label, font=lf)
        d.text((cx - lw / 2, box[3] - 48), label, font=lf, fill=WHITE if on else MUTED)
        sub = STEPS[n][1]
        sf = font(FONT_REG, 11)
        sw = d.textlength(sub, font=sf)
        d.text((cx - sw / 2, box[3] - 28), sub, font=sf, fill=WHITE if on else DIM)

    panel = (48, 292, W - 48, 456)
    rounded(d, panel, 18, fill=CARD, outline=EDGE, width=1)
    head, line1, line2 = CAPTIONS[step]
    hf = font(FONT_BOLD, 16)
    bf1 = font(FONT_REG, 14)
    d.text((72, 312), head, font=hf, fill=WHITE)
    d.text((72, 348), line1, font=bf1, fill=MUTED)
    d.text((72, 372), line2, font=bf1, fill=MUTED)

    dots_y = 422
    gap = 22
    total = N * 10 + (N - 1) * (gap - 10)
    dx0 = (W - total) / 2
    for n in range(N):
        x = dx0 + n * gap
        on = n == step
        r = 5 if on else 3.5
        d.ellipse((x - r, dots_y - r, x + r, dots_y + r), fill=WHITE if on else EDGE)
        if n < N - 1:
            d.line((x + 8, dots_y, x + gap - 8, dots_y), fill=EDGE, width=1)

    bar_x, bar_w = 72, W - 144
    d.rectangle((bar_x, 478, bar_x + bar_w, 481), fill=EDGE)
    filled = bar_w * ((step + local) / N)
    d.rectangle((bar_x, 478, bar_x + filled, 481), fill=WHITE)
    return img


def main() -> None:
    frames = [frame(i) for i in range(FRAMES)]
    palette = frames[0].quantize(colors=48, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    out = [f.quantize(colors=48, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE, palette=palette) for f in frames]
    out[0].save(
        OUT,
        save_all=True,
        append_images=out[1:],
        duration=80,
        loop=0,
        optimize=True,
        disposal=2,
    )
    print(f"wrote {OUT} ({OUT.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
