"""Pattern/effect engine for the IVE lightstick.

The lightstick firmware only understands a single "solid color" command, so
every animated effect is produced by sending a timed sequence of colors -- the
same approach the official app uses (it plays a server-provided timeline of
color+time steps). Each function below is an async loop; cancel the task or
Ctrl-C to stop.
"""

from __future__ import annotations

import asyncio
import colorsys

from ive_lightstick import Lightstick


async def solid(stick: Lightstick, r: int, g: int, b: int) -> None:
    await stick.set_color(r, g, b)


async def blink(stick: Lightstick, r: int, g: int, b: int, period: float = 0.6) -> None:
    """Blink one color on/off forever."""
    on = True
    while True:
        await (stick.set_color(r, g, b) if on else stick.off())
        on = not on
        await asyncio.sleep(period / 2)


async def strobe(stick: Lightstick, r: int, g: int, b: int, hz: float = 10.0) -> None:
    """Fast strobe. Keep hz sane -- BLE round-trips cap the real rate."""
    delay = max(0.02, 1.0 / (hz * 2))
    on = True
    while True:
        await (stick.set_color(r, g, b) if on else stick.off())
        on = not on
        await asyncio.sleep(delay)


async def rainbow(stick: Lightstick, period: float = 5.0, steps: int = 60) -> None:
    """Smoothly cycle through the full hue wheel."""
    dt = period / steps
    i = 0
    while True:
        hue = (i % steps) / steps
        r, g, b = (round(c * 255) for c in colorsys.hsv_to_rgb(hue, 1.0, 1.0))
        await stick.set_color(r, g, b)
        i += 1
        await asyncio.sleep(dt)


async def breathe(stick: Lightstick, r: int, g: int, b: int, period: float = 3.0,
                  steps: int = 40) -> None:
    """Fade a color in and out (brightness envelope)."""
    dt = period / (steps * 2)
    while True:
        for k in list(range(steps + 1)) + list(range(steps, -1, -1)):
            f = k / steps
            await stick.set_color(round(r * f), round(g * f), round(b * f))
            await asyncio.sleep(dt)


async def fade_between(stick: Lightstick, colors: list[tuple[int, int, int]],
                       seg: float = 2.0, steps: int = 40) -> None:
    """Cross-fade through a list of colors, looping."""
    if len(colors) < 2:
        raise ValueError("need at least 2 colors")
    dt = seg / steps
    while True:
        for i in range(len(colors)):
            a = colors[i]
            b = colors[(i + 1) % len(colors)]
            for k in range(steps):
                f = k / steps
                await stick.set_color(*(round(a[j] + (b[j] - a[j]) * f) for j in range(3)))
                await asyncio.sleep(dt)


PATTERNS = {
    "solid": solid,
    "blink": blink,
    "strobe": strobe,
    "rainbow": rainbow,
    "breathe": breathe,
}
