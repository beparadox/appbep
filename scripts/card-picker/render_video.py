"""
Card picker, keepsake: turn a built card into one video file, to keep after the card is
taken offline.

Plays the card the way it plays on the site, start to finish, with nobody tapping:

  the envelope opening -> the slideshow (photos with a slow zoom and cross-fades, clips
  with their own sound while the music steps aside) -> the message, with balloons
  dropping and the countdown -> the bonus photos as a flipbook -> "Happy Birthday",
  with balloons floating up -> fade to black.

With the "bonusRound" ending it goes: the slideshow -> "Happy Birthday <name>!" with
balloons dropping -> "Get ready for the bonus round!" -> the bonus round (photos and
clips) -> the message, with balloons floating up -> fade to black. A "blue" or
"varsity" theme recolours it all, as on the site.

A club interlude plays where it does on the site: its "special bulletin" screens (the
music hushed), its photos under sweeping lights with quicker fades, to its own song from
musicStart. With "encore", the card's song plays once and the club song comes back when
the slideshow ends, through to the finish.

Reads <card>/out/<id>/ (made by build.py), so build the card first. Writes
<card>/keep/birthday-card.mp4: H.264 + AAC, which plays on any phone, computer or TV.
Nothing is uploaded and nothing is written into the repo.

Usage:
  python render_video.py ~/dev/appbep-cards/<card>              # 1080p, a few minutes
  python render_video.py ~/dev/appbep-cards/<card> --preview    # 540p, fast, to check it
  python render_video.py ~/dev/appbep-cards/<card> --height 720 --out somewhere.mp4

Needs ffmpeg on the PATH, and Pillow + numpy (pip install pillow numpy).
"""

import argparse
import json
import math
import subprocess
import sys
import tempfile
import time
import wave
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont

REPO = Path(__file__).resolve().parents[2]
FONTS = REPO / "web" / "public" / "fonts"
EMOJI_FONT = Path("/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf")

FPS = 30
RATE = 48000  # audio samples a second

# Timings, from the card's code (web/src/birthday/*) unless noted.
SLIDE_FADE = 0.7  # Slideshow FADE_MS
CLUB_FADE = 0.4  # Slideshow CLUB_FADE_MS
MUSIC_FADE = 0.5  # music.ts FADE
CROSSFADE = 1.2  # music.ts CROSSFADE
FLIP = 0.33  # Gallery FLIP_MS
REEL_INTRO = 5.0  # SelfieReel INTRO_MS
REEL_HOLD = 1.2  # SelfieReel HOLD_MS
COUNT_FROM = 5  # BirthdayCard COUNT_FROM
CHEER = 3.0  # BirthdayCard CHEER_MS
GET_READY = 3.0  # BirthdayCard GET_READY_MS
LAST_LOOK = 6.0  # video only: the message stays this long after it's read, when it ends the film
ENVELOPE_WAIT = 2.4  # video only: one "bob" of the envelope before it opens
FINALE = 10.0  # video only: how long "Happy Birthday" stays up
END_FADE = 2.0  # video only: fade to black at the very end
MUSIC_OUT = 3.0  # video only: the music fades out over the last few seconds

INK = (255, 247, 251)
SOFT = (230, 217, 245)
PINK = (255, 95, 162)
GOLD = (255, 209, 102)
TEAL = (79, 209, 197)
VIOLET = (155, 123, 255)
PAPER = (255, 250, 243)
BALLOON_COLORS = [PINK, GOLD, TEAL, VIOLET, (255, 138, 91), (126, 224, 129)]

# The card's colours, per theme (birthday.css; blue is .bd-theme-blue).
THEMES = {
    "pink": {
        "ink": INK, "soft": SOFT, "accent": PINK, "violet": VIOLET,
        "bg": [(0x1B, 0x10, 0x35), (0x3A, 0x1C, 0x5C), (0x5A, 0x24, 0x66)], "glow": (PINK, 0.35),
        "env_back": (0xE8, 0x48, 0x7F), "env_front": [(0xFF, 0x7D, 0xB6), (0xFF, 0x5F, 0xA2), (0xF0, 0x50, 0x8F)],
        "flap": (0xFF, 0x8A, 0xC0), "letter_ink": (0x6A, 0x2A, 0x6E), "to_shadow": (0x6A, 0x2A, 0x6E, 0.6),
        "name_drop": (0x6A, 0x2A, 0x6E, 0.6), "paper_head": (0xC2, 0x18, 0x5B), "paper_ink": (0x3B, 0x23, 0x46),
        "sign": (0x6A, 0x2A, 0x6E),
    },
    "blue": {
        "ink": (0xF5, 0xFA, 0xFF), "soft": (0xD6, 0xE6, 0xFB), "accent": (0x4D, 0xA3, 0xFF), "violet": (0x7B, 0x8C, 0xFF),
        "bg": [(0x0B, 0x18, 0x38), (0x13, 0x3A, 0x6E), (0x1D, 0x57, 0x94)], "glow": ((0x4D, 0xA3, 0xFF), 0.4),
        "env_back": (0x2A, 0x74, 0xD6), "env_front": [(0x78, 0xBC, 0xFF), (0x4D, 0xA3, 0xFF), (0x3B, 0x8E, 0xF0)],
        "flap": (0x95, 0xCB, 0xFF), "letter_ink": (0x1D, 0x3F, 0x7A), "to_shadow": (0x10, 0x30, 0x6E, 0.6),
        "name_drop": (0x10, 0x30, 0x6E, 0.6), "paper_head": (0x1E, 0x5F, 0xB8), "paper_ink": (0x1F, 0x2C, 0x46),
        "sign": (0x1D, 0x3F, 0x7A),
    },
    # Black and gold for the page and its lettering; cream and crimson for the balloons and
    # the letter (.bd-theme-varsity, THEME_PARTY.varsity).
    "varsity": {
        "ink": (0xF3, 0xE9, 0xD2), "soft": (0xD9, 0xC4, 0x8F), "accent": (0xE3, 0xB3, 0x41),
        "violet": (0xB8, 0x89, 0x1F),
        "bg": [(0x0A, 0x09, 0x08), (0x0E, 0x0C, 0x0A), (0x13, 0x10, 0x0C)], "bg_angle": 170,
        "glows": [(0.5, 1.1, (0xE3, 0xB3, 0x41), 0.12, 0.6)],
        "env_back": (0x0B, 0x0A, 0x08), "env_front": [(0x21, 0x1D, 0x18), (0x15, 0x12, 0x0F), (0x0E, 0x0C, 0x0A)],
        "env_ring": (0xE3, 0xB3, 0x41), "flap": (0x24, 0x1F, 0x1A), "letter_ink": (0x13, 0x10, 0x0C),
        "to_fill": (0xF0, 0xC7, 0x5E), "to_shadow": (0xE3, 0xB3, 0x41, 0.55),
        "name_fill": (0xF0, 0xC7, 0x5E), "name_drop": (0x5A, 0x42, 0x0F, 1.0),
        "shine": [(0xC9, 0x97, 0x1F), (0xE3, 0xB3, 0x41), (0xF7, 0xDD, 0x8A), (0xE3, 0xB3, 0x41), (0xC9, 0x97, 0x1F)],
        "shine_drop": (0x5A, 0x42, 0x0F),
        "title_fill": (0xF0, 0xC7, 0x5E), "title_drop": (0x5A, 0x42, 0x0F, 1.0),
        "paper": (0xF7, 0xF0, 0xE1), "paper_ring": (0xA6, 0x19, 0x2E),
        "paper_head": (0x99, 0x00, 0x00), "paper_ink": (0x1D, 0x17, 0x12), "sign": (0x7A, 0x00, 0x19),
        "party": [(0xF3, 0xEA, 0xD7), (0xA6, 0x19, 0x2E), (0xEF, 0xE3, 0xC8), (0xC8, 0x10, 0x2E),
                  (0xF7, 0xF0, 0xE1), (0x8C, 0x10, 0x23)],
    },
}


# ---------- Small helpers ----------


def bezier(x1: float, y1: float, x2: float, y2: float):
    """A CSS cubic-bezier() timing function."""

    def f(x: float) -> float:
        x = min(max(x, 0.0), 1.0)
        t = x
        for _ in range(8):  # Newton: find t where the curve's x is x
            cx = 3 * x1 * t * (1 - t) ** 2 + 3 * x2 * t * t * (1 - t) + t**3 - x
            dx = 3 * x1 * (1 - t) ** 2 + 6 * (x2 - x1) * t * (1 - t) + 3 * (1 - x2) * t * t
            if abs(dx) < 1e-6:
                break
            t = min(max(t - cx / dx, 0.0), 1.0)
        return 3 * y1 * t * (1 - t) ** 2 + 3 * y2 * t * t * (1 - t) + t**3

    return f


EASE = bezier(0.25, 0.1, 0.25, 1)
EASE_IN = bezier(0.42, 0, 1, 1)
EASE_OUT = bezier(0, 0, 0.58, 1)
EASE_IN_OUT = bezier(0.42, 0, 0.58, 1)
RISE = bezier(0.2, 1.3, 0.4, 1)  # bd-rise-in: overshoots a little
PAPER_RISE = bezier(0.2, 1.2, 0.4, 1)
LETTER_UP = bezier(0.3, 1.4, 0.5, 1)
FALL = bezier(0.35, 0, 0.75, 1)


def clamp01(x: float) -> float:
    return min(max(x, 0.0), 1.0)


def run_json(cmd: list[str]) -> dict:
    return json.loads(subprocess.run(cmd, check=True, capture_output=True, text=True).stdout)


def duration_of(path: Path) -> float:
    info = run_json(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "json", str(path)])
    return float(info["format"]["duration"])


def has_audio(path: Path) -> bool:
    info = run_json(["ffprobe", "-v", "error", "-select_streams", "a", "-show_entries", "stream=index",
                     "-of", "json", str(path)])
    return bool(info.get("streams"))


def decode_audio(path: Path) -> np.ndarray:
    """Any audio file -> float32 stereo samples at RATE, shape (n, 2)."""
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-vn", "-ac", "2", "-ar", str(RATE),
                          "-f", "f32le", "-"], check=True, capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2)


def paste(dst: Image.Image, sprite: Image.Image, x: float, y: float, alpha: float = 1.0) -> None:
    """Draw an RGBA sprite onto dst with its top-left at (x, y), faded by alpha."""
    if alpha <= 0:
        return
    if alpha < 1:
        sprite = sprite.copy()
        sprite.putalpha(sprite.getchannel("A").point(lambda a: int(a * alpha)))
    dst.paste(sprite, (round(x), round(y)), sprite)


def transformed(sprite: Image.Image, scale: float = 1.0, angle: float = 0.0) -> Image.Image:
    if abs(scale - 1) > 1e-3:
        w, h = sprite.size
        sprite = sprite.resize((max(1, round(w * scale)), max(1, round(h * scale))), Image.Resampling.BILINEAR)
    if abs(angle) > 0.05:
        sprite = sprite.rotate(-angle, resample=Image.Resampling.BICUBIC, expand=True)
    return sprite


def paste_centered(dst, sprite, cx, cy, alpha=1.0, scale=1.0, angle=0.0):
    s = transformed(sprite, scale, angle)
    paste(dst, s, cx - s.width / 2, cy - s.height / 2, alpha)


# ---------- The look of the card ----------


class Look:
    """Sizes, fonts and backgrounds for one output size. U turns the card's CSS px into
    video px: the card is laid out as if on a 720 px tall screen."""

    def __init__(self, height: int, theme: str = "pink"):
        self.H = height
        self.W = round(height * 16 / 9 / 2) * 2
        self.U = height / 720
        self.c = THEMES.get(theme or "pink", THEMES["pink"])
        self.bg = self._background()
        self.party = self.c.get("party", BALLOON_COLORS)
        self.paper = self.c.get("paper", PAPER)

    def px(self, css: float) -> int:
        return max(1, round(css * self.U))

    @lru_cache(maxsize=None)
    def font(self, name: str, css: float, weight: int | None = None) -> ImageFont.FreeTypeFont:
        files = {"outfit": "outfit-latin.woff2", "pacifico": "pacifico-latin.woff2"}
        f = ImageFont.truetype(str(FONTS / files[name]), self.px(css))
        if weight is not None:
            try:
                f.set_variation_by_axes([weight])
            except OSError:
                pass
        return f

    def _background(self) -> Image.Image:
        """The card's background: a purple (or navy) gradient with a pink (blue) glow top-left
        and a teal one bottom-right (.bd in birthday.css)."""
        W, H = self.W, self.H
        y, x = np.mgrid[0:H, 0:W].astype(np.float32)
        a = math.radians(self.c.get("bg_angle", 160))
        dx, dy = math.sin(a), -math.cos(a)
        length = abs(W * dx) + abs(H * dy)
        p = np.clip(((x - W / 2) * dx + (y - H / 2) * dy) / length + 0.5, 0, 1)
        stops = list(zip((0.0, 0.55, 1.0), self.c["bg"]))
        img = np.zeros((H, W, 3), np.float32)
        for c in range(3):
            img[..., c] = np.interp(p, [s[0] for s in stops], [s[1][c] for s in stops])

        def glow(cx, cy, color, alpha, reach):
            rx = max(cx, W - cx) * math.sqrt(2)
            ry = max(cy, H - cy) * math.sqrt(2)
            d = np.sqrt(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2)
            k = (alpha * np.clip(1 - d / reach, 0, 1))[..., None]
            return img * (1 - k) + np.array(color, np.float32) * k

        if "glows" in self.c:
            for gx, gy, color, alpha, reach in self.c["glows"]:
                img = glow(gx * W, gy * H, color, alpha, reach)
        else:
            img = glow(0.2 * W, 0, self.c["glow"][0], self.c["glow"][1], 0.55)
            img = glow(0.9 * W, H, TEAL, 0.25, 0.5)
        return Image.fromarray(img.clip(0, 255).astype(np.uint8), "RGB")

    @lru_cache(maxsize=None)
    def _bubble(self, size: int) -> Image.Image:
        s = Image.new("L", (size * 2, size * 2), 0)
        d = ImageDraw.Draw(s)
        for r in range(size, 0, -1):  # radial-gradient(white .5 -> transparent 70%)
            k = r / size
            d.ellipse([size - r, size - r, size + r, size + r], fill=int(255 * 0.5 * clamp01(1 - k / 0.7)))
        out = Image.new("RGBA", s.size, (255, 255, 255, 0))
        out.putalpha(s)
        return out.resize((size, size), Image.Resampling.LANCZOS)

    def sky(self, t: float) -> Image.Image:
        """The background with the soft bubbles drifting up (.bd-sky)."""
        img = self.bg.copy()
        for n in range(14):
            period = 14 + n
            k = EASE_IN_OUT(1 - abs((t / period) % 2 - 1))  # alternate
            size = self.px(14 + n * 3)
            x = self.W * n * 0.073 + self.px(20) * k
            y = self.H * (1 - n * 0.067) - self.px(60) * k
            paste(img, self._bubble(size), x, y, 0.35 + (0.1 - 0.35) * k)
        return img

    @lru_cache(maxsize=None)
    def balloon(self, color: tuple, scale: float = 1.0) -> Image.Image:
        """One balloon with its knot and string (.bd-balloon), drawn big and shrunk for
        smooth edges. The balloon's body is the top 80 css px of the sprite."""
        ss = 4
        u = self.U * scale * ss
        bw, bh, string = 64 * u, 80 * u, 70 * u
        w, h = math.ceil(bw), math.ceil(bh + 6 * u + string)
        img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)
        cx = bw / 2
        d.line([cx, bh, cx, bh + 6 * u + string], fill=(255, 255, 255, 128), width=max(1, round(u)))
        d.polygon([(cx - 5 * u, bh + 6 * u), (cx + 5 * u, bh + 6 * u), (cx, bh - 3 * u)], fill=color)
        body = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        bd = ImageDraw.Draw(body)
        bd.ellipse([0, 0, bw, bh], fill=color)
        # The shade on the bottom right (inset box-shadow).
        shade = Image.new("L", (w, h), 0)
        sd = ImageDraw.Draw(shade)
        sd.ellipse([0, 0, bw, bh], fill=31)
        sd.ellipse([-8 * u, -10 * u, bw - 8 * u, bh - 10 * u], fill=0)
        body = Image.composite(Image.new("RGBA", (w, h), (0, 0, 0, 255)), body, shade)
        mask = Image.new("L", (w, h), 0)
        ImageDraw.Draw(mask).ellipse([0, 0, bw, bh], fill=255)
        body.putalpha(mask)
        # The shine, top left.
        shine = Image.new("L", (w, h), 0)
        r = 0.22 * math.hypot(bw, bh) / math.sqrt(2)
        sx, sy = 0.32 * bw, 0.28 * bh
        ImageDraw.Draw(shine).ellipse([sx - r, sy - r, sx + r, sy + r], fill=166)
        shine = shine.filter(ImageFilter.GaussianBlur(r / 2.5))
        body = Image.composite(Image.new("RGBA", (w, h), (255, 255, 255, 255)), body,
                               Image.fromarray((np.asarray(shine) * (np.asarray(mask) / 255)).astype(np.uint8)))
        body.putalpha(mask)
        img.alpha_composite(body)
        return img.resize((max(1, w // ss), max(1, h // ss)), Image.Resampling.LANCZOS)


def text_sprite(text: str, font, fill, glow: tuple | None = None, glow_px: int = 0,
                drop: tuple | None = None, drop_px: int = 0, spacing: float = 0.0) -> Image.Image:
    """Text as an RGBA sprite, with an optional soft glow and a hard drop shadow."""
    mask = text_mask(text, font, spacing)
    pad = glow_px * 3 + drop_px
    w, h = mask.width + pad * 2, mask.height + pad * 2
    big = Image.new("L", (w, h), 0)
    big.paste(mask, (pad, pad))
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    if glow:
        g = big.filter(ImageFilter.GaussianBlur(glow_px / 2))
        g = g.point(lambda a: int(a * glow[3]))
        layer = Image.new("RGBA", (w, h), glow[:3] + (0,))
        layer.putalpha(g)
        out.alpha_composite(layer)
    if drop:
        layer = Image.new("RGBA", (w, h), drop[:3] + (0,))
        shifted = Image.new("L", (w, h), 0)
        shifted.paste(big, (0, drop_px))
        layer.putalpha(shifted.point(lambda a: int(a * drop[3])))
        out.alpha_composite(layer)
    layer = Image.new("RGBA", (w, h), tuple(fill[:3]) + (0,))
    layer.putalpha(big)
    out.alpha_composite(layer)
    return out


def text_mask(text: str, font, spacing: float = 0.0) -> Image.Image:
    """The text's shape (L mode), cropped to its line box."""
    asc, desc = font.getmetrics()
    if spacing:
        widths = [font.getlength(c) + spacing for c in text]
        width = sum(widths) - spacing
    else:
        width = font.getlength(text)
    pad = round(font.size * 0.3)  # script fonts reach outside their box
    m = Image.new("L", (math.ceil(width) + pad * 2, asc + desc + pad), 0)
    d = ImageDraw.Draw(m)
    if spacing:
        x = pad
        for c, w in zip(text, widths):
            d.text((x, pad // 2), c, font=font, fill=255)
            x += w
    else:
        d.text((pad, pad // 2), text, font=font, fill=255)
    return m


def wrap(text: str, font, width: float) -> list[str]:
    lines, line = [], ""
    for word in text.split():
        trial = f"{line} {word}".strip()
        if line and font.getlength(trial) > width:
            lines.append(line)
            line = word
        else:
            line = trial
    if line:
        lines.append(line)
    return lines


def rise_in(u: float, delay: float = 0.0, dur: float = 0.8, curve=RISE):
    """bd-rise-in: (opacity, dy in css px, scale) at u seconds."""
    k = clamp01((u - delay) / dur)
    e = curve(k)
    return clamp01(e), 30 * (1 - e), 0.9 + 0.1 * e


# ---------- Scenes: each draws its own frames ----------


class Scene:
    """Part of the film. frame(u) draws it u seconds in (u can run past dur while the next
    scene fades in on top). fade: how long this scene takes to fade in over the last."""

    dur = 0.0
    fade = 0.0
    sound: Path | None = None  # a clip whose sound plays (the music steps aside)
    song = "main"  # which song plays under it: "main", "club", or "hush" (neither)

    def frame(self, u: float) -> Image.Image:
        raise NotImplementedError

    def done(self) -> None:
        pass


def stage_for(look: Look, still: Image.Image, box: tuple[int, int] | None = None,
              shadow: bool = True) -> Image.Image:
    """A slide's backdrop: the picture itself, blurred and darkened, filling the screen,
    with a shadow where the picture will sit (.bd-slide-blur)."""
    W, H = look.W, look.H
    small = (W // 8, H // 8)
    k = max(small[0] / still.width, small[1] / still.height) * 1.08
    cover = still.resize((math.ceil(still.width * k), math.ceil(still.height * k)), Image.Resampling.BILINEAR)
    left, top = (cover.width - small[0]) // 2, (cover.height - small[1]) // 2
    cover = cover.crop((left, top, left + small[0], top + small[1]))
    cover = cover.filter(ImageFilter.GaussianBlur(28 * look.U / 8))
    cover = ImageEnhance.Color(ImageEnhance.Brightness(cover).enhance(0.5)).enhance(1.2)
    bg = cover.resize((W, H), Image.Resampling.BICUBIC)
    if shadow and box:
        bw, bh = box
        q = 4
        m = Image.new("L", (W // q, H // q), 0)
        x0, y0 = (W - bw) / 2 / q, ((H - bh) / 2 + look.px(10)) / q
        ImageDraw.Draw(m).rectangle([x0, y0, x0 + bw / q, y0 + bh / q], fill=128)
        m = m.filter(ImageFilter.GaussianBlur(look.px(20) / q)).resize((W, H), Image.Resampling.BILINEAR)
        bg = Image.composite(Image.new("RGB", (W, H), (0, 0, 0)), bg, m)
    return bg


def contain(w: int, h: int, W: int, H: int) -> tuple[int, int]:
    k = min(W / w, H / h)
    return max(2, round(w * k / 2) * 2), max(2, round(h * k / 2) * 2)


class Photo(Scene):
    """A slideshow photo: fits the screen, and zooms in slowly (bd-zoom: 1 -> 1.06 over
    photoSeconds + 1)."""

    def __init__(self, look: Look, path: Path, seconds: float, zoom: bool = True, fade: float = SLIDE_FADE):
        self.look, self.path, self.dur, self.zoom, self.fade = look, path, seconds, zoom, fade
        self.zoom_secs = seconds + 1
        self._ready = False

    def _load(self):
        with Image.open(self.path) as im:
            still = im.convert("RGB")
        self.box = contain(still.width, still.height, self.look.W, self.look.H)
        top = 1.06 if self.zoom else 1.0
        self.big = still.resize((round(self.box[0] * top), round(self.box[1] * top)), Image.Resampling.LANCZOS)
        self.stage = stage_for(self.look, still, self.box, shadow=self.zoom)
        self._ready = True

    def frame(self, u):
        if not self._ready:
            self._load()
        img = self.stage.copy()
        if self.zoom:
            s = 1 + 0.06 * clamp01(u / self.zoom_secs)
            w, h = round(self.box[0] * s), round(self.box[1] * s)
            pic = self.big if (w, h) == self.big.size else self.big.resize((w, h), Image.Resampling.BILINEAR)
        else:
            pic = self.big
        img.paste(pic, ((self.look.W - pic.width) // 2, (self.look.H - pic.height) // 2))
        return img

    def done(self):
        self.stage = self.big = None
        self._ready = False


CLUB_COLORS = [(0x22, 0xD3, 0xEE), (0xE8, 0x79, 0xF9), (0xA3, 0xE6, 0x35), (0xFA, 0xCC, 0x15), (0xF4, 0x3F, 0x5E)]


class ClubLights:
    """The club's lights over the photos (.bd-club-lights): five coloured beams sweeping
    from the top and a slow beam from each side, all at a steady brightness. Drawn at half
    size (they're soft) and laid over the frame."""

    def __init__(self, look: Look):
        self.look = look
        self.w, self.h = look.W // 2, look.H // 2
        vmax = max(self.w, self.h) / 100
        # A top beam: 22vmax wide, 140% tall, a cone (clip-path), its colour fading down
        # (to transparent at 80%) and its edges softened across (mask), at 30%.
        bw, bh = round(22 * vmax), round(1.4 * self.h)
        yy, xx = np.mgrid[0:bh, 0:bw].astype(np.float32)
        fx, fy = (xx + 0.5) / bw, (yy + 0.5) / bh
        half = 0.05 + 0.45 * fy  # the cone's half-width at this height
        cone = np.clip((half - np.abs(fx - 0.5)) * bw, 0, 1)
        across = np.interp(fx, [0, 0.05, 0.4, 0.6, 0.95, 1], [0, 0, 1, 1, 0, 0])
        down = np.clip(1 - fy / 0.8, 0, 1)
        top_a = (cone * across * down * 0.3 * 255).astype(np.uint8)
        self.beams = []
        for n, color in enumerate(CLUB_COLORS):
            sprite = Image.new("RGBA", (bw, bh), color + (0,))
            sprite.putalpha(Image.fromarray(top_a))
            self.beams.append((sprite, 1.6 + n * 0.45, -n * 0.7, (0.1 + n * 0.2) * self.w))
        self.top_y = -0.2 * self.h
        # A side beam: 130% wide, 26vmax tall, widening from the edge, its colour fading
        # out (to transparent at 75%) and its edges softened, at 38%.
        sw, sh = round(1.3 * self.w), round(26 * vmax)
        yy, xx = np.mgrid[0:sh, 0:sw].astype(np.float32)
        fx, fy = (xx + 0.5) / sw, (yy + 0.5) / sh
        half = 0.06 + 0.44 * fx
        cone = np.clip((half - np.abs(fy - 0.5)) * sh, 0, 1)
        across = np.interp(fy, [0, 0.05, 0.4, 0.6, 0.95, 1], [0, 0, 1, 1, 0, 0])
        out = np.clip(1 - fx / 0.75, 0, 1)
        side_a = Image.fromarray((cone * across * out * 0.38 * 255).astype(np.uint8))
        left = Image.new("RGBA", (sw, sh), (0xE8, 0x79, 0xF9, 0))
        left.putalpha(side_a)
        right = Image.new("RGBA", (sw, sh), (0x22, 0xD3, 0xEE, 0))
        right.putalpha(side_a.transpose(Image.Transpose.FLIP_LEFT_RIGHT))
        self.left, self.right = left, right

    def _place(self, layer: Image.Image, sprite: Image.Image, pivot: tuple, at: tuple, deg: float) -> None:
        """Draw sprite onto layer turned deg clockwise about its point pivot, put at."""
        a = math.radians(deg)
        cos, sin = math.cos(a), math.sin(a)
        (px, py), (X, Y) = pivot, at
        turned = sprite.transform(layer.size, Image.Transform.AFFINE,
                                  (cos, sin, px - cos * X - sin * Y, -sin, cos, py + sin * X - cos * Y),
                                  resample=Image.Resampling.BILINEAR)
        layer.alpha_composite(turned)

    def over(self, img: Image.Image, t: float) -> Image.Image:
        """img with the lights on it, t seconds into the club."""
        layer = Image.new("RGBA", (self.w, self.h), (0, 0, 0, 0))

        def swing(t, dur, delay, reverse=False):  # ease-in-out, back and forth
            k = ((t - delay) / dur) % 2
            k = k if k < 1 else 2 - k
            return 1 - EASE_IN_OUT(k) if reverse else EASE_IN_OUT(k)

        for sprite, dur, delay, x in self.beams:
            deg = -38 + 76 * swing(t, dur, delay)
            self._place(layer, sprite, (sprite.width / 2, 0), (x, self.top_y), deg)
        cy = self.h / 2
        self._place(layer, self.left, (0, self.left.height / 2), (0, cy), -22 + 44 * swing(t, 5, 0))
        self._place(layer, self.right, (self.right.width, self.right.height / 2), (self.w, cy),
                    -22 + 44 * swing(t, 5, -2.5, reverse=True))
        k = EASE_OUT(clamp01(t / 1.2))  # bd-club-in
        if k < 1:
            layer.putalpha(layer.getchannel("A").point(lambda v: int(v * k)))
        layer = layer.resize(img.size, Image.Resampling.BILINEAR)
        out = img.convert("RGBA")
        out.alpha_composite(layer)
        return out.convert("RGB")


class ClubPhoto(Photo):
    """A club photo: quicker, with a quicker fade, under the lights."""

    song = "club"

    def __init__(self, look: Look, path: Path, seconds: float, lights: ClubLights, club_t: float):
        super().__init__(look, path, seconds, fade=CLUB_FADE)
        self.lights, self.club_t = lights, club_t

    def frame(self, u):
        return self.lights.over(super().frame(u), self.club_t + u)


class Bulletin(Scene):
    """The club interlude's text screens: an old TV's "special bulletin", with scan lines,
    switching on (.bd-bulletin). The music hushes for it."""

    fade = SLIDE_FADE
    song = "hush"

    def __init__(self, look: Look, text: str, seconds: float):
        self.look, self.dur = look, seconds
        W, H = look.W, look.H
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        d = np.sqrt(((xx - W / 2) / (W / 2 * math.sqrt(2))) ** 2 + ((yy - H / 2) / (H / 2 * math.sqrt(2))) ** 2)
        k = np.clip(d / 0.75, 0, 1)[..., None]
        bg = np.array([0x1A, 0x24, 0x40], np.float32) * (1 - k) + np.array([0x05, 0x07, 0x0D], np.float32) * k
        lines = (((H - 1 - yy) % look.px(3)) < look.px(1))[..., None]  # 1 px of every 3, white at 5%
        bg = np.where(lines, bg * 0.95 + 255 * 0.05, bg)
        self.bg = Image.fromarray(bg.astype(np.uint8), "RGB")
        # The red "● SPECIAL BULLETIN" label at the top.
        f = look.font("outfit", 0.85 * 16 * 1.4, 800)
        words = text_sprite("SPECIAL BULLETIN", f, (255, 255, 255), spacing=0.12 * f.size)
        pad = look.px(0.7 * 16 * 1.4)
        lh = round(f.size * 1.2) + look.px(0.5 * 16 * 1.4)
        dot = round(f.size * 0.62)  # the "●" (the font has none), and a space
        label = Image.new("RGBA", (words.width - round(f.size * 0.6) + dot + round(f.size * 0.4) + pad * 2, lh),
                          (0, 0, 0, 0))
        d = ImageDraw.Draw(label)
        d.rounded_rectangle([0, 0, label.width - 1, lh - 1], look.px(4 * 1.4), fill=(0xDC, 0x26, 0x26))
        d.ellipse([pad, (lh - dot) / 2, pad + dot, (lh + dot) / 2], fill=(255, 255, 255))
        top, bottom = ink_rows(words)
        paste(label, words, pad + dot + round(f.size * 0.4) - round(f.size * 0.3), (lh - (bottom + top)) / 2)
        self.label = label
        # The words: white, with a cyan glow and a little red/cyan colour fringe.
        font = look.font("outfit", 3.6 * 16 * 1.2, 800)
        rows = wrap(text, font, 22 * font.getlength("0"))
        step = round(font.size * 1.15)
        sprites = []
        for row in rows:
            m = text_mask(row, font)
            sp = Image.new("RGBA", (m.width + 8, m.height), (0, 0, 0, 0))
            for dx, color in ((2, (244, 63, 94)), (-2, (34, 211, 238))):
                layer = Image.new("RGBA", sp.size, color + (0,))
                shifted = Image.new("L", sp.size, 0)
                shifted.paste(m, (4 + look.px(dx), 0))
                layer.putalpha(shifted.point(lambda a: int(a * 0.55)))
                sp.alpha_composite(layer)
            glow = text_sprite(row, font, (255, 255, 255), glow=(34, 211, 238, 0.6), glow_px=look.px(12))
            g = (glow.width - sp.width) // 2
            canvas = Image.new("RGBA", glow.size, (0, 0, 0, 0))
            canvas.alpha_composite(sp, (g, (glow.height - sp.height) // 2))
            canvas.alpha_composite(glow)
            sprites.append(canvas)
        w = max(sp.width for sp in sprites)
        block = Image.new("RGBA", (w, step * (len(sprites) - 1) + sprites[-1].height), (0, 0, 0, 0))
        for n, sp in enumerate(sprites):
            block.alpha_composite(sp, ((w - sp.width) // 2, n * step))
        self.words = block

    def frame(self, u):
        look = self.look
        img = self.bg.copy()
        blink = 1 - 0.65 * EASE_IN_OUT(1 - abs((u / 1.2) % 1 * 2 - 1))  # bd-bulletin-blink
        paste(img, self.label, (look.W - self.label.width) / 2, look.px(1.25 * 16 * 1.4), blink)
        k = EASE_OUT(clamp01(u / 0.36))  # bd-bulletin-flicker: switching on, like an old TV
        if k > 0:
            h = max(1, round(self.words.height * (0.02 + 0.98 * k)))
            words = self.words.resize((self.words.width, h), Image.Resampling.BILINEAR)
            paste(img, words, (look.W - words.width) / 2, (look.H - h) / 2, k)
        return img


class Clip(Scene):
    """A video clip, played to the end on its blurred poster; frames are read from ffmpeg
    as they're needed."""

    fade = SLIDE_FADE

    def __init__(self, look: Look, path: Path, poster: Path, w: int, h: int, sound: bool, fade: float = SLIDE_FADE):
        self.look, self.path, self.poster, self.fade = look, path, poster, fade
        self.dur = duration_of(path)
        self.sound = path if sound and has_audio(path) else None
        self.box = contain(w, h, look.W, look.H)
        self.proc = None
        self.read = 0
        self.last = None

    def frame(self, u):
        if self.proc is None and self.last is None:
            with Image.open(self.poster) as im:
                self.stage = stage_for(self.look, im.convert("RGB"), shadow=False)
            bw, bh = self.box
            self.proc = subprocess.Popen(
                ["ffmpeg", "-v", "error", "-i", str(self.path), "-an", "-vf", f"fps={FPS},scale={bw}:{bh}",
                 "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
        want = int(u * FPS)
        while self.proc and self.read <= want:
            raw = self.proc.stdout.read(self.box[0] * self.box[1] * 3)
            if len(raw) < self.box[0] * self.box[1] * 3:
                self._close()
                break
            self.read += 1
            self.last = Image.frombytes("RGB", self.box, raw)
        img = self.stage.copy()
        if self.last:
            img.paste(self.last, ((self.look.W - self.box[0]) // 2, (self.look.H - self.box[1]) // 2))
        return img

    def _close(self):
        if self.proc:
            if self.proc.poll() is None:
                self.proc.kill()
            self.proc.stdout.close()
            self.proc.wait()
            self.proc = None

    def done(self):
        self._close()
        self.last = self.stage = None


class Envelope(Scene):
    """The sealed envelope, bobbing; then it opens (the flap swings up, the letter peeks
    out, it all grows and fades), just as when it's tapped."""

    def __init__(self, look: Look, name: str, age):
        self.look = look
        self.wait = ENVELOPE_WAIT
        self.dur = ENVELOPE_WAIT + 1.5  # the card moves on 1.5 s after the tap
        U = look.U
        k = 1.4  # the envelope, a little bigger than on a phone
        ew = round(420 * U * k)
        eh = round(ew * 2 / 3)
        self.ew, self.eh, self.k = ew, eh, k
        r = round(10 * U * k)
        ss = 2  # draw big, then shrink, for smooth edges

        def layer(draw_fn):
            img = Image.new("RGBA", (ew * ss, eh * ss), (0, 0, 0, 0))
            draw_fn(ImageDraw.Draw(img), ss)
            return img.resize((ew, eh), Image.Resampling.LANCZOS)

        c = look.c
        self.back = layer(lambda d, s: d.rounded_rectangle([0, 0, ew * s, eh * s], r * s, fill=c["env_back"]))

        # The letter, with "Happy Birthday!" near its top.
        lw, lh = round(ew * 0.88), round(eh * 0.84)
        letter = Image.new("RGBA", (lw, lh), (0, 0, 0, 0))
        ImageDraw.Draw(letter).rounded_rectangle([0, 0, lw - 1, lh - 1], round(6 * U * k), fill=look.paper)
        words = text_sprite("Happy Birthday!", look.font("pacifico", 28.8 * k), c["letter_ink"])
        paste(letter, words, (lw - words.width) / 2, lh * 0.06 - look.px(4 * k))
        self.letter, self.letter_at = letter, (round(ew * 0.06), round(eh * 0.08))

        # The front pocket: a pink gradient, cut away at the top where the flap goes.
        grad = np.zeros((eh, ew, 3), np.float32)
        yy, xx = np.mgrid[0:eh, 0:ew].astype(np.float32)
        a = math.radians(160)
        p = np.clip(((xx - ew / 2) * math.sin(a) - (yy - eh / 2) * math.cos(a))
                    / (abs(ew * math.sin(a)) + abs(eh * math.cos(a))) + 0.5, 0, 1)
        for ch, vals in enumerate(zip(*c["env_front"])):
            grad[..., ch] = np.interp(p, [0, 0.6, 1], vals)
        front = Image.fromarray(grad.astype(np.uint8)).convert("RGBA")
        cut = Image.new("L", (ew * ss, eh * ss), 0)
        ImageDraw.Draw(cut).polygon([(0, 0), (ew * ss / 2, eh * ss * 0.58), (ew * ss, 0), (ew * ss, eh * ss),
                                     (0, eh * ss)], fill=255)
        rounded = Image.new("L", (ew * ss, eh * ss), 0)
        ImageDraw.Draw(rounded).rounded_rectangle([0, 0, ew * ss, eh * ss], r * ss, fill=255)
        cut = Image.fromarray(np.minimum(np.asarray(cut), np.asarray(rounded))).resize((ew, eh), Image.Resampling.LANCZOS)
        front.putalpha(cut)
        if "env_ring" in c:  # a thin gold edge (inset box-shadow)
            ring = Image.new("RGBA", (ew * ss, eh * ss), (0, 0, 0, 0))
            ImageDraw.Draw(ring).rounded_rectangle([0, 0, ew * ss - 1, eh * ss - 1], r * ss,
                                                   outline=c["env_ring"] + (178,), width=round(2 * U * k * ss))
            ring = ring.resize((ew, eh), Image.Resampling.LANCZOS)
            ring.putalpha(Image.fromarray(np.minimum(np.asarray(ring.getchannel("A")), np.asarray(cut))))
            front.alpha_composite(ring)
        if "to_fill" in c:
            to = text_sprite(f"For {name}" if name else "For you", look.font("pacifico", 32 * k), c["to_fill"],
                             glow=c["to_shadow"], glow_px=look.px(12 * k))
        else:
            to = text_sprite(f"For {name}" if name else "For you", look.font("pacifico", 32 * k), (255, 255, 255),
                             drop=c["to_shadow"], drop_px=look.px(2 * k))
        paste(front, to, (ew - to.width) / 2, eh * 0.93 - to.height)
        self.front = front

        self.flap = layer(lambda d, s: d.polygon([(0, 0), (ew * s, 0), (ew * s / 2, eh * s * 0.58)],
                                                 fill=c["flap"]))
        self.flap = self.flap.crop((0, 0, ew, round(eh * 0.58)))

        # The gold seal, with the age on it.
        sd = round(54.4 * U * k)
        seal = Image.new("RGBA", (sd * ss, sd * ss), (0, 0, 0, 0))
        g = Image.new("RGB", (sd * ss, sd * ss))
        gy, gx = np.mgrid[0 : sd * ss, 0 : sd * ss].astype(np.float32)
        dist = np.clip(np.hypot(gx - 0.35 * sd * ss, gy - 0.35 * sd * ss) / (sd * ss * 0.9), 0, 1)[..., None]
        g = Image.fromarray((np.array([0xFF, 0xE0, 0x8A]) * (1 - dist) + np.array([0xE0, 0xA5, 0x26]) * dist)
                            .astype(np.uint8))
        m = Image.new("L", g.size, 0)
        ImageDraw.Draw(m).ellipse([0, 0, sd * ss - 1, sd * ss - 1], fill=255)
        seal.paste(g, (0, 0), m)
        seal = seal.resize((sd, sd), Image.Resampling.LANCZOS)
        label = text_sprite(str(age) if age is not None else "♥", look.font("outfit", 20.8 * k, 800),
                            c["letter_ink"])
        paste(seal, label, (sd - label.width) / 2, (sd - label.height) / 2 + look.px(1))
        self.seal = seal

        # Its shadow, under the whole envelope.
        pad = look.px(60 * k)
        sh = Image.new("L", (ew + pad * 2, eh + pad * 2), 0)
        ImageDraw.Draw(sh).rounded_rectangle([pad, pad + look.px(24 * k), pad + ew, pad + eh + look.px(24 * k)], r,
                                             fill=int(255 * 0.45))
        sh = sh.filter(ImageFilter.GaussianBlur(look.px(25 * k)))
        self.shadow = Image.new("RGBA", sh.size, (0, 0, 0, 0))
        self.shadow.putalpha(sh)
        self.shadow_pad = pad

    def _envelope(self, o: float) -> Image.Image:
        """The envelope o seconds after it was tapped (o < 0: not yet)."""
        ew, eh = self.ew, self.eh
        top = round(eh * 0.6)  # room above for the letter and the open flap
        pad = self.shadow_pad
        img = Image.new("RGBA", (ew + pad * 2, eh + top + pad), (0, 0, 0, 0))
        ox, oy = pad, top
        img.alpha_composite(self.shadow, (0, oy - pad))
        img.alpha_composite(self.back, (ox, oy))
        flap_turn = EASE_IN(clamp01(o / 0.6)) if o >= 0 else 0.0
        letter_up = LETTER_UP(clamp01((o - 0.5) / 0.7)) if o >= 0 else 0.0
        lx, ly = self.letter_at
        ly = ly - self.letter.height * 0.55 * letter_up

        def flap():
            c = math.cos(math.pi * flap_turn)
            fh = max(1, round(self.flap.height * abs(c)))
            f = self.flap.resize((ew, fh), Image.Resampling.BILINEAR)
            if c >= 0:
                img.alpha_composite(f, (ox, oy))
            else:
                img.alpha_composite(f.transpose(Image.Transpose.FLIP_TOP_BOTTOM), (ox, oy - fh))

        if o >= 0:  # once open, the flap is behind the letter
            flap()
        img.alpha_composite(self.letter, (ox + lx, round(oy + ly)))
        img.alpha_composite(self.front, (ox, oy))
        if o < 0:
            flap()
        seal_k = clamp01(o / 0.3) if o >= 0 else 0.0
        s = transformed(self.seal, 1 + 0.6 * seal_k)
        paste(img, s, ox + ew / 2 - s.width / 2, oy + eh * 0.58 - s.height / 2, 1 - seal_k)
        return img

    def frame(self, u):
        look = self.look
        img = look.sky(u)
        o = u - self.wait
        env = self._envelope(o)
        # Centre the envelope itself: its canvas has room above for the letter and flap.
        body_mid = round(self.eh * 0.6) + self.eh / 2
        cy = look.H / 2 + look.px(20) + (env.height / 2 - body_mid)
        if o < 0:  # bd-bob: up 8 px and tilted 1 deg at the half-way point, every 2.4 s
            k = EASE_IN_OUT(1 - abs((u / 2.4) % 1 * 2 - 1))
            paste_centered(img, env, look.W / 2, cy - look.px(8 * self.k) * k, angle=-1 * k)
        else:  # bd-away: grow and fade, from 1 s after the tap
            k = EASE_IN(clamp01((o - 1) / 0.6))
            paste_centered(img, env, look.W / 2, cy, alpha=1 - k, scale=1 + 0.3 * k)
        return img


def balloon_float(look: Look, n: int, t: float) -> tuple[float, float]:
    """Where rising balloon n is at time t (bd-float), as an offset in px."""
    dur = 9 + (n * 7) % 6
    delay = -((n * 1.7) % 9)
    sway = look.px(14 if n % 2 else -14)
    k = ((t - delay) / dur) % 1
    if k < 0.5:
        e = k / 0.5
        return sway * e, -0.6 * look.H * e
    e = (k - 0.5) / 0.5
    return sway * (1 - e), -0.6 * look.H + (-(look.H + look.px(260)) + 0.6 * look.H) * e


class Message(Scene):
    """The message on its paper, rising in, with a ceiling of balloons dropping past it;
    then the countdown to the selfies. When it ends the film (the "bonusRound" ending),
    balloons float up behind it too, and it stays a while."""

    fade = SLIDE_FADE

    def __init__(self, look: Look, card: dict, countdown: bool, last: bool = False):
        self.look = look
        self.countdown = countdown
        self.floats = last
        c = look.c
        words = sum(len(p.split()) for p in card["message"])
        self.read = min(max(words / 3 + 4, 8.0), 40.0)
        self.dur = self.read + (COUNT_FROM if countdown else LAST_LOOK if last else 2.0)
        U = look.U
        k = 1.6  # bigger than on a phone, so it reads on a TV
        width = round(560 * U * k)
        pad_x, pad_top, pad_bottom = round(1.6 * 16 * U * k), round(2 * 16 * U * k), round(1.6 * 16 * U * k)
        body = look.font("outfit", 1.12 * 16 * k, 400)
        head = look.font("pacifico", 1.9 * 16 * k)
        sign = look.font("pacifico", 1.35 * 16 * k)
        line_h = round(body.size * 1.6)

        # (sprite, gap above, how far its drawing pads it on the left)
        parts = [(text_sprite(f"Dear {card['name']}," if card["name"] else "Dear you,", head, c["paper_head"]),
                  0, round(head.size * 0.3))]
        for n, p in enumerate(card["message"]):
            for m, line in enumerate(wrap(p, body, width - pad_x * 2)):
                s = text_mask(line, body)
                sprite = Image.new("RGBA", (s.width, line_h), c["paper_ink"] + (0,))
                tmp = Image.new("L", (s.width, line_h), 0)
                tmp.paste(s, (0, (line_h - s.height) // 2))
                sprite.putalpha(tmp)
                gap = round(body.size * (0.8 if n == 0 else 1.0)) if m == 0 else 0
                parts.append((sprite, gap, round(body.size * 0.3)))
        if card.get("from"):
            gap = round(1.4 * 16 * U * k)
            for m, line in enumerate(["Love,", card["from"]]):
                s = text_sprite(line, sign, c["sign"])
                parts.append((s, gap if m == 0 else -round(sign.size * 0.35), round(sign.size * 0.3)))
        height = pad_top + sum(s.height + g for s, g, _ in parts) + pad_bottom
        paper = Image.new("RGBA", (width, height), (0, 0, 0, 0))
        ImageDraw.Draw(paper).rounded_rectangle([0, 0, width - 1, height - 1], round(14 * U * k), fill=look.paper,
                                                outline=c.get("paper_ring"), width=round(3 * U * k))
        y = pad_top
        for s, g, left in parts:
            y += g
            paper.alpha_composite(s, (max(0, pad_x - left), y))
            y += s.height
        # Its shadow.
        sp = look.px(50)
        shadow = Image.new("L", (width + sp * 2, height + sp * 2), 0)
        ImageDraw.Draw(shadow).rounded_rectangle([sp, sp + look.px(20), sp + width, sp + height + look.px(20)],
                                                 look.px(14), fill=int(255 * 0.4))
        shadow = shadow.filter(ImageFilter.GaussianBlur(look.px(25)))
        self.paper_h = height
        sheet = Image.new("RGBA", shadow.size, (0, 0, 0, 0))
        sheet.putalpha(shadow)
        sheet.alpha_composite(paper, (sp, sp))
        max_h = look.H * 0.78
        if sheet.height > max_h:  # a long message: shrink the paper to fit
            self.paper_h = round(self.paper_h * max_h / sheet.height)
            sheet = transformed(sheet, max_h / sheet.height)
        self.sheet = sheet
        self.credit = None
        if card.get("musicCredit"):
            self.credit = credit_sprite(look, card["musicCredit"])
        self.numbers = {n: text_sprite(str(n), look.font("pacifico", 80 * 1.2), GOLD, glow=GOLD + (0.7,),
                                       glow_px=look.px(18)) for n in range(1, COUNT_FROM + 1)}

    def frame(self, u):
        look = self.look
        img = look.sky(u)
        if self.floats:
            floating_balloons(img, look, u)
        count_h = look.px(96 * 1.2) if self.countdown else 0
        cy = look.H / 2 - count_h / 2 - look.px(10)
        alpha, dy, s = rise_in(u, 0, 0.7, PAPER_RISE)
        paste_centered(img, self.sheet, look.W / 2, cy + look.px(dy), alpha, s)
        if self.countdown and u >= self.read:  # bd-tick: 5, 4, 3, 2, 1, one a second
            c = u - self.read
            n = COUNT_FROM - int(c)
            if n >= 1:
                k = c % 1
                if k < 0.25:
                    e = EASE_OUT(k / 0.25)
                    a, sc = e, 2.2 - 1.2 * e
                elif k < 0.88:
                    a, sc = 1.0, 1.0
                else:
                    e = (k - 0.88) / 0.12
                    a, sc = 1 - e, 1 - 0.2 * e
                paste_centered(img, self.numbers[n], look.W / 2, cy + self.paper_h / 2 + count_h / 2 + look.px(4),
                               a, sc)
        if self.credit:
            paste(img, self.credit, (look.W - self.credit.width) / 2, look.H - self.credit.height - look.px(14), 0.7)
        balloon_drop(img, look, u)
        return img


def balloon_drop(img: Image.Image, look: Look, u: float) -> None:
    """26 balloons tumbling down from the ceiling and away (bd-fall)."""
    for n in range(26):
        x = look.W * (((n * 41) % 96) - 2) / 100
        dur = 4.5 + ((n * 13) % 7) * 0.4
        delay = (n * 0.37) % 2.6
        sway = look.px((1 if n % 2 else -1) * (10 + ((n * 5) % 20)))
        tilt = ((n * 17) % 30) - 15
        size = round(0.8 + ((n * 7) % 5) * 0.1, 1)
        k = (u - delay) / dur
        if k < 0 or k >= 1:
            continue
        keys = [(0, 0, 0, tilt), (0.3, sway, 0.32 * look.H, -tilt), (0.65, -sway, 0.7 * look.H, tilt),
                (1, sway, look.H + look.px(360), -tilt)]
        for (k0, x0, y0, r0), (k1, x1, y1, r1) in zip(keys, keys[1:]):
            if k0 <= k <= k1:
                e = FALL((k - k0) / (k1 - k0))
                dx, dy, rot = x0 + (x1 - x0) * e, y0 + (y1 - y0) * e, r0 + (r1 - r0) * e
                break
        plain = look.balloon(look.party[n % len(look.party)], size)
        sprite = transformed(plain, 1, rot)
        # CSS: the balloon's 64 x 80 box starts at top: -180px; (cx, cy) is its middle.
        cx = x + look.px(32) + dx
        cy = -look.px(180) + look.px(40) + dy
        top = cy - 40 * size * look.U - (sprite.height - plain.height) / 2
        paste(img, sprite, cx - sprite.width / 2, top)


def ink_rows(img: Image.Image) -> tuple[int, int]:
    """The first and last rows with solid ink (glows and padding don't count)."""
    a = np.asarray(img.getchannel("A") if img.mode == "RGBA" else img)
    rows = np.nonzero((a > 210).any(axis=1))[0]
    return (int(rows[0]), int(rows[-1]) + 1) if len(rows) else (0, img.height)


def credit_sprite(look: Look, text: str) -> Image.Image:
    font = look.font("outfit", 0.85 * 16 * 1.3, 400)
    lines = wrap(text, font, look.W * 0.8)
    sprites = [text_sprite(line, font, look.c["soft"]) for line in lines]
    w = max(s.width for s in sprites)
    h = sum(s.height for s in sprites)
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    y = 0
    for s in sprites:
        out.alpha_composite(s, ((w - s.width) // 2, y))
        y += s.height
    return out


class ReelIntro(Scene):
    """The title card before the bonus round: an emoji (🤳, or 🎉) and its title."""

    fade = SLIDE_FADE

    def __init__(self, look: Look, title: str, emoji: str = "🤳"):
        self.look = look
        self.dur = REEL_INTRO
        font = look.font("pacifico", 2.8 * 16 * 1.4)
        lines = wrap(title, font, look.W * 0.72)
        glow = look.c["accent"] + (0.7,)
        fill = look.c.get("title_fill", (255, 255, 255))
        drop = look.c.get("title_drop")
        sprites = [text_sprite(line, font, fill, glow=glow, glow_px=look.px(18), drop=drop,
                               drop_px=look.px(3 * 1.4) if drop else 0) for line in lines]
        step = round(font.size * 1.35)
        w = max(s.width for s in sprites)
        h = step * (len(sprites) - 1) + sprites[-1].height
        block = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        for n, s in enumerate(sprites):
            block.alpha_composite(s, ((w - s.width) // 2, n * step))
        self.title = block
        self.emoji = emoji_sprite(emoji, look.px(64 * 1.4))

    def frame(self, u):
        look = self.look
        img = look.sky(u)
        eh = self.emoji.height if self.emoji else 0
        total = eh + look.px(16) + self.title.height
        top = (look.H - total) / 2
        if self.emoji:
            a, dy, s = rise_in(u, 0, 0.6)
            paste_centered(img, self.emoji, look.W / 2, top + eh / 2 + look.px(dy), a, s)
        a, dy, s = rise_in(u, 0.2, 0.8)
        paste_centered(img, self.title, look.W / 2, top + eh + look.px(16) + self.title.height / 2 + look.px(dy), a, s)
        return img


def emoji_sprite(char: str, size: int) -> Image.Image | None:
    if not EMOJI_FONT.exists():
        return None
    try:
        font = ImageFont.truetype(str(EMOJI_FONT), 109)
        img = Image.new("RGBA", (160, 160), (0, 0, 0, 0))
        ImageDraw.Draw(img).text((10, 10), char, font=font, embedded_color=True)
        box = img.getbbox()
        if not box:
            return None
        img = img.crop(box)
        return img.resize((round(img.width * size / img.height), size), Image.Resampling.LANCZOS)
    except OSError:
        return None


def floating_balloons(img: Image.Image, look: Look, u: float) -> None:
    """bd-balloons: nine balloons drifting up the screen."""
    for n in range(9):
        dx, dy = balloon_float(look, n, u)
        x = look.W * (((n * 37) % 90) + 3) / 100
        sprite = look.balloon(look.party[n % len(look.party)])
        paste(img, sprite, x + dx, look.H + look.px(160) - look.px(80) + dy)


class Finale(Scene):
    """"Happy 15th Birthday <name>" with the shimmering letters, and balloons floating up.
    cheer: the "bonusRound" ending's short version instead, "Happy Birthday <name>!" for
    3 s with balloons dropping."""

    fade = SLIDE_FADE

    def __init__(self, look: Look, card: dict, cheer: bool = False):
        self.look = look
        self.cheer = cheer
        self.dur = CHEER if cheer else FINALE
        c = look.c
        k = 1.4
        big = look.font("outfit", 88 * k, 800)
        self.lines = []  # (kind, sprite or mask, delay)
        self.lines.append(("shine", text_mask("HAPPY", big, -0.02 * big.size), 0.0))
        if card.get("age") is not None and not cheer:
            age = look.font("outfit", 44.8 * k, 300)
            self.lines.append(("plain", text_sprite(ordinal(card["age"]), age, c["soft"], spacing=0.3 * age.size),
                               0.15))
        self.lines.append(("shine", text_mask("BIRTHDAY", big, -0.02 * big.size), 0.3))
        if card.get("name"):
            nf = look.font("pacifico", 96 * k)
            name = card["name"] + ("!" if cheer else "")
            self.lines.append(("plain", text_sprite(name, nf, c.get("name_fill", (255, 255, 255)),
                                                    glow=c["accent"] + (0.8,),
                                                    glow_px=look.px(18), drop=c["name_drop"],
                                                    drop_px=look.px(4)), 0.5))
        self.ink = [ink_rows(thing) for _, thing, _ in self.lines]
        self.credit = credit_sprite(look, card["musicCredit"]) if card.get("musicCredit") and not cheer else None
        # The rainbow behind the big words: gold, pink, violet, teal, gold, 3x as wide as the
        # words, sliding along (bd-shimmer, 6 s a lap).
        self.strip_w = max(m.width for kind, m, _ in self.lines if kind == "shine") * 3
        xs = np.linspace(0, 1, self.strip_w, dtype=np.float32)
        stops = c.get("shine") or [GOLD, c["accent"], c["violet"], TEAL, GOLD]
        strip = np.stack([np.interp(xs, np.linspace(0, 1, 5), [s[c] for s in stops]) for c in range(3)], -1)
        self.strip = np.concatenate([strip, strip], 0).astype(np.uint8)  # twice, to slide around

    def _shine(self, mask: Image.Image, u: float) -> Image.Image:
        w, h = mask.size
        off = int(((u / 6) % 1) * self.strip_w)
        start = (self.strip_w - off) % self.strip_w
        # The gradient sits behind the whole line; each word sees its own slice.
        row = self.strip[start : start + w]
        if len(row) < w:
            row = np.concatenate([row, self.strip[: w - len(row)]], 0)
        rgb = np.broadcast_to(row[None, :, :], (h, w, 3))
        out = Image.fromarray(np.ascontiguousarray(rgb), "RGB").convert("RGBA")
        out.putalpha(mask)
        edge = self.look.c.get("shine_drop")
        if edge:  # a darker edge under the letters (drop-shadow 0 3px)
            d = self.look.px(3 * 1.4)
            under = Image.new("RGBA", (w, h + d), edge + (0,))
            shifted = Image.new("L", (w, h + d), 0)
            shifted.paste(mask, (0, d))
            under.putalpha(shifted)
            under.alpha_composite(out)
            out = under.crop((0, 0, w, h))
        return out

    def frame(self, u):
        look = self.look
        img = look.sky(u)
        if not self.cheer:
            floating_balloons(img, look, u)  # behind the words
        sprites = []
        for kind, thing, delay in self.lines:
            sprites.append((self._shine(thing, u) if kind == "shine" else thing, delay))
        gap = look.px(26)
        total = sum(b - t for t, b in self.ink) + gap * (len(sprites) - 1)
        y = (look.H - total) / 2 - look.px(16)
        for (s, delay), (t, b) in zip(sprites, self.ink):
            a, dy, sc = rise_in(u, delay, 0.8)
            # Put the sprite's ink (not its padding) in its slot.
            paste_centered(img, s, look.W / 2, y - t + s.height / 2 + look.px(dy), a, sc)
            y += (b - t) + gap
        if self.credit:
            paste(img, self.credit, (look.W - self.credit.width) / 2, look.H - self.credit.height - look.px(14), 0.7)
        if self.cheer:
            balloon_drop(img, look, u)
        return img


class GetReady(Scene):
    """"Get ready for the bonus round!", rising in, then throbbing (.bd-getready)."""

    fade = SLIDE_FADE

    def __init__(self, look: Look):
        self.look = look
        self.dur = GET_READY
        font = look.font("pacifico", 3.6 * 16 * 1.4)
        lines = wrap("Get ready for the bonus round!", font, font.size * 12)
        sprites = [text_sprite(line, font, (255, 255, 255), glow=GOLD + (0.8,), glow_px=look.px(18),
                               drop=(0, 0, 0, 0.25), drop_px=look.px(4)) for line in lines]
        step = round(font.size * 1.3)
        w = max(s.width for s in sprites)
        block = Image.new("RGBA", (w, step * (len(sprites) - 1) + sprites[-1].height), (0, 0, 0, 0))
        for n, s in enumerate(sprites):
            block.alpha_composite(s, ((w - s.width) // 2, n * step))
        self.words = block

    def frame(self, u):
        look = self.look
        img = look.sky(u)
        a, dy, s = rise_in(u, 0, 0.8)
        if u > 0.8:  # bd-throb: up to 1.06 and back, every second
            s = 1 + 0.06 * EASE_IN_OUT(1 - abs(((u - 0.8) % 1) * 2 - 1))
        paste_centered(img, self.words, look.W / 2, look.H / 2 + look.px(dy), a, s)
        return img


def ordinal(n: int) -> str:
    teen = 11 <= n % 100 <= 13
    return f"{n}{'th' if teen else {1: 'st', 2: 'nd', 3: 'rd'}.get(n % 10, 'th')}"


# ---------- Putting it together ----------


def scenes_for(look: Look, card: dict, files: Path) -> list[Scene]:
    scenes: list[Scene] = [Envelope(look, card["name"], card.get("age"))]

    def slide(s):
        if s["type"] == "photo":
            return Photo(look, files / s["src"], card["photoSeconds"])
        return Clip(look, files / s["src"], files / s["poster"], s["w"], s["h"], s["sound"])

    club = card.get("interlude")
    after = min(club["after"], len(card["slides"])) if club and club.get("slides") else len(card["slides"])
    scenes += [slide(s) for s in card["slides"][:after]]
    if club and club.get("slides"):
        text = club.get("textSeconds") or 3
        if club.get("intro"):
            scenes.append(Bulletin(look, club["intro"], text))
        lights, t = ClubLights(look), 0.0
        for s in club["slides"]:
            if s.get("type") == "video":
                scenes.append(Clip(look, files / s["src"], files / s["poster"], s["w"], s["h"], s["sound"],
                                   fade=CLUB_FADE))
                scenes[-1].song = "club"
            else:
                scenes.append(ClubPhoto(look, files / s["src"], club.get("seconds") or card["photoSeconds"],
                                        lights, t))
            t += scenes[-1].dur
        if club.get("outro"):
            scenes.append(Bulletin(look, club["outro"], text))
    scenes += [slide(s) for s in card["slides"][after:]]
    show_end = len(scenes)
    scenes += ending(look, card, files)
    if club and club.get("encore") and club.get("music"):
        for s in scenes[show_end:]:  # the club song comes back for the rest
            s.song = "club"
    return scenes


def ending(look: Look, card: dict, files: Path) -> list[Scene]:
    """Everything after the slideshow."""
    scenes: list[Scene] = []
    bonus = card.get("bonus")
    if card.get("ending") == "bonusRound":
        # Cheer -> get ready -> the bonus round -> the message, which ends it.
        scenes.append(Finale(look, card, cheer=True))
        if bonus:
            scenes.append(GetReady(look))
            scenes += bonus_round(look, bonus, files, "🎉")
        if card["message"]:
            scenes.append(Message(look, card, countdown=False, last=True))
        return scenes
    if card["message"]:
        scenes.append(Message(look, card, countdown=bool(bonus)))
    if bonus:
        scenes += bonus_round(look, bonus, files, "🤳")
    scenes.append(Finale(look, card))
    return scenes


def bonus_round(look: Look, bonus: dict, files: Path, emoji: str) -> list[Scene]:
    """The bonus round (SelfieReel): its title card, then the photos flipbook-fast, the
    last one held a moment; clips play through, cut in with no fade."""
    scenes: list[Scene] = [ReelIntro(look, bonus.get("title") or bonus["link"], emoji)]
    for n, s in enumerate(bonus["slides"]):
        if s.get("type") == "video":
            scenes.append(Clip(look, files / s["src"], files / s["poster"], s["w"], s["h"], s["sound"], fade=0))
        else:
            last = n == len(bonus["slides"]) - 1
            secs = REEL_HOLD if last else (bonus.get("seconds") or FLIP)
            scenes.append(Photo(look, files / s["src"], secs, zoom=False, fade=0))
    return scenes


def frame_starts(scenes: list[Scene]) -> list[int]:
    """Each scene's first frame (and, last, the film's length in frames)."""
    starts, t = [], 0.0
    for s in scenes:
        starts.append(round(t * FPS))
        t += s.dur
    starts.append(round(t * FPS))
    return starts


def soundtrack(scenes: list[Scene], starts: list[int], songs: dict, music_from: float,
               once: bool = False) -> np.ndarray:
    """The film's sound, played the way music.ts plays it: the card's song from the tap,
    the club song (from its start point) wherever a scene asks for it, crossfading between
    them; both hushed for the bulletins; stepping aside (fade, pause) for each clip with
    sound and picking up where it left off after. once: the card's song plays once, and the
    club song takes over if it runs out. Then the clips' own sound, and a fade out at the
    end.

    songs: {"main": (samples, start at), "club": (samples, start at)}, either missing."""
    total = starts[-1] / FPS
    n = int(total * RATE)
    mix = np.zeros((n, 2), np.float32)
    block = RATE // 100  # decide 100 times a second

    tracks = {name: {"song": song, "from": at, "pos": 0, "gain": 0.0, "target": 0.0, "step": 0.0,
                     "paused": True, "pause_at": None}
              for name, (song, at) in songs.items()}
    want = None  # (song, ducked) last asked for
    ran_out = False
    scene = 0
    for i0 in range(int(music_from * RATE), n, block):
        t = i0 / RATE
        while scene + 1 < len(scenes) and t * FPS >= starts[scene + 1]:
            scene += 1
        song = scenes[scene].song
        if song == "club" and "club" not in tracks:
            song = "main"
        if song == "main" and ran_out:
            song = "club"
        ducked = scenes[scene].sound is not None
        if (song, ducked) != want:
            fade = CROSSFADE if want is None or song != want[0] else MUSIC_FADE
            if want is not None and song == "club" and want[0] != "club":
                c = tracks["club"]
                if c["paused"]:  # from its start point, unless it's still playing
                    c["pos"] = int(c["from"] * RATE)
            if want is None:
                fade = 0.0
                if song == "club":
                    tracks["club"]["pos"] = int(tracks["club"]["from"] * RATE)
            want = (song, ducked)
            for name, tr in tracks.items():
                level = 1.0 if name == song and not ducked else 0.0
                tr["target"] = level
                tr["step"] = (level - tr["gain"]) / max(1, fade * RATE)
                if level == 0:
                    tr["pause_at"] = t + fade + 0.05
                else:
                    tr["pause_at"] = None
                    tr["paused"] = False
                if fade == 0:
                    tr["gain"] = level
        length = min(block, n - i0)
        for name, tr in tracks.items():
            if tr["pause_at"] is not None and t >= tr["pause_at"]:
                tr["paused"], tr["pause_at"], tr["gain"] = True, None, 0.0
            if tr["paused"]:
                continue
            g = tr["gain"] + tr["step"] * np.arange(1, length + 1, dtype=np.float32)
            g = np.minimum(g, tr["target"]) if tr["step"] >= 0 else np.maximum(g, tr["target"])
            tr["gain"] = float(g[-1])
            idx = tr["pos"] + np.arange(length)
            if name == "main" and once and idx[-1] >= len(tr["song"]):
                ok = idx < len(tr["song"])
                mix[i0 : i0 + length][ok] += tr["song"][idx[ok]] * g[ok, None]
                # 'ended': from the next moment on, the club song takes over (music.ts thenClub).
                tr["paused"], tr["gain"], ran_out = True, 0.0, True
                continue
            mix[i0 : i0 + length] += tr["song"][idx % len(tr["song"])] * g[:, None]
            tr["pos"] += length
    if tracks:
        out = int(MUSIC_OUT * RATE)
        mix[-out:] *= np.linspace(1, 0, out)[:, None]

    for i, s in enumerate(scenes):
        if s.sound:
            sound = even_out(decode_audio(s.sound))
            i0 = int(starts[i] / FPS * RATE)
            sound = sound[: n - i0]
            mix[i0 : i0 + len(sound)] += sound
    return soft_limit(mix)


def even_out(sound: np.ndarray, target_db: float = -19.0) -> np.ndarray:
    """Bring a clip's loudness near the music's (phone clips range from whispers to
    shouting), but by no more than 8 dB either way."""
    rms = float(np.sqrt(np.mean(sound**2))) if len(sound) else 0.0
    if rms < 1e-5:
        return sound
    gain_db = min(max(target_db - 20 * math.log10(rms), -8.0), 8.0)
    return sound * (10 ** (gain_db / 20))


def soft_limit(mix: np.ndarray, knee: float = 0.6, ceiling: float = 0.79) -> np.ndarray:
    """Leave everything under the knee alone; round off anything louder so it never clips.
    The ceiling is -2 dB: AAC encoding overshoots loud, limited sound by over 1 dB."""
    out = mix.copy()
    over = np.abs(out) > knee
    room = ceiling - knee
    out[over] = np.sign(out[over]) * (knee + room * np.tanh((np.abs(out[over]) - knee) / room))
    return out


def write_wav(path: Path, samples: np.ndarray) -> None:
    with wave.open(str(path), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes((samples * 32767).astype("<i2").tobytes())


def main() -> None:
    ap = argparse.ArgumentParser(description="Turn a built birthday card into one video file.")
    ap.add_argument("card", help="the card's folder, e.g. ~/dev/appbep-cards/<card>")
    ap.add_argument("--height", type=int, default=1080, help="video height in px (default 1080)")
    ap.add_argument("--preview", action="store_true", help="quick and small (540p), to check it")
    ap.add_argument("--out", help="where to write it (default <card>/keep/birthday-card.mp4)")
    args = ap.parse_args()

    card_dir = Path(args.card).expanduser().resolve()
    config = json.loads((card_dir / "card.config.json").read_text())
    files = card_dir / "out" / (config.get("id") or "")
    if not (files / "card.json").exists():
        sys.exit(f"Nothing built at {files}: run build.py first.")
    card = json.loads((files / "card.json").read_text())

    height = 540 if args.preview else args.height
    out = Path(args.out).expanduser() if args.out else (
        card_dir / "keep" / ("birthday-card-preview.mp4" if args.preview else "birthday-card.mp4"))
    out.parent.mkdir(parents=True, exist_ok=True)

    look = Look(height, card.get("theme") or "pink")
    scenes = scenes_for(look, card, files)
    starts = frame_starts(scenes)
    total = starts[-1]
    print(f"{len(scenes)} scenes, {int(total / FPS // 60)}:{total / FPS % 60:04.1f} long, {look.W}x{look.H}")

    songs = {}
    if card.get("music"):
        songs["main"] = (decode_audio(files / card["music"]), 0.0)
    club = card.get("interlude") or {}
    if club.get("music") and club.get("slides"):
        songs["club"] = (decode_audio(files / club["music"]), club.get("musicStart") or 0.0)
    once = bool(club.get("encore") and "club" in songs and "main" in songs)
    with tempfile.TemporaryDirectory() as tmp:
        wav = Path(tmp) / "sound.wav"
        write_wav(wav, soundtrack(scenes, starts, songs, music_from=ENVELOPE_WAIT, once=once))

        enc = subprocess.Popen(
            ["ffmpeg", "-v", "error", "-y",
             "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{look.W}x{look.H}", "-r", str(FPS), "-i", "-",
             "-i", str(wav),
             "-map", "0:v", "-map", "1:a",
             "-c:v", "libx264", "-preset", "veryfast" if args.preview else "slow",
             "-crf", "23" if args.preview else "17", "-pix_fmt", "yuv420p", "-profile:v", "high",
             "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
             "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest", str(out)],
            stdin=subprocess.PIPE)

        began = time.time()
        k = 0
        for f in range(total):
            while f >= starts[k + 1]:
                if k > 0:
                    scenes[k - 1].done()
                k += 1
            scene = scenes[k]
            u = (f - starts[k]) / FPS
            img = scene.frame(u)
            if k > 0 and scene.fade and u < scene.fade:
                under = scenes[k - 1].frame((f - starts[k - 1]) / FPS)
                img = Image.blend(under, img, EASE(u / scene.fade))
            left = (total - f) / FPS
            if left < END_FADE:
                img = Image.blend(Image.new("RGB", img.size), img, left / END_FADE)
            enc.stdin.write(img.tobytes())
            if f % FPS == 0:
                spent = time.time() - began
                eta = spent / (f + 1) * (total - f)
                print(f"\r{f / total:5.1%}  about {eta / 60:.0f} min to go ", end="", flush=True)
        for s in scenes:
            s.done()
        enc.stdin.close()
        if enc.wait() != 0:
            sys.exit("ffmpeg failed")
    size = out.stat().st_size / 1e6
    print(f"\rDone in {(time.time() - began) / 60:.1f} min: {out} ({size:.0f} MB)")


if __name__ == "__main__":
    main()
