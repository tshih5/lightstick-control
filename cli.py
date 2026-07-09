"""Command-line control for the IVE lightstick.

Examples:
    python cli.py scan
    python cli.py --address AA:BB:CC:DD:EE:FF color 255 0 128
    python cli.py --address AA:BB:CC:DD:EE:FF rainbow --period 4
    python cli.py --address AA:BB:CC:DD:EE:FF off

If --address is omitted, the tool scans and connects to the first likely
lightstick it finds.
"""

from __future__ import annotations

import argparse
import asyncio
import sys

import patterns
from ive_lightstick import Lightstick, scan


def parse_hex_color(s: str) -> tuple[int, int, int]:
    s = s.lstrip("#")
    if len(s) != 6:
        raise argparse.ArgumentTypeError("hex color must be RRGGBB")
    return tuple(int(s[i:i + 2], 16) for i in (0, 2, 4))  # type: ignore[return-value]


async def resolve_address(address: str | None) -> str:
    if address:
        return address
    print("No --address given; scanning for a lightstick...", file=sys.stderr)
    results = await scan(timeout=8.0, only_hints=True)
    if not results:
        print("No lightstick found. Turn on Bluetooth mode (hold the button "
              "~3s) and try 'python cli.py scan'.", file=sys.stderr)
        sys.exit(1)
    chosen = results[0]
    print(f"Using {chosen.name} @ {chosen.address} (rssi {chosen.rssi})",
          file=sys.stderr)
    return chosen.address


async def cmd_scan(args) -> None:
    results = await scan(timeout=args.timeout, only_hints=not args.all)
    if not results:
        print("No devices found." + ("" if args.all else " Try --all."))
        return
    for r in results:
        print(f"{r.address}  rssi={r.rssi!s:>4}  {r.name}")


async def _run_effect(args, coro_factory) -> None:
    address = await resolve_address(args.address)
    async with Lightstick(address) as stick:
        print(f"Connected to {address}.", file=sys.stderr)
        try:
            await coro_factory(stick)
        except KeyboardInterrupt:
            pass
        finally:
            await stick.off()


async def cmd_color(args) -> None:
    await _run_effect(args, lambda s: s.set_color(args.r, args.g, args.b))


async def cmd_hex(args) -> None:
    r, g, b = args.color
    await _run_effect(args, lambda s: s.set_color(r, g, b))


async def cmd_off(args) -> None:
    address = await resolve_address(args.address)
    async with Lightstick(address) as stick:
        await stick.off()
        print("Off.", file=sys.stderr)


async def cmd_pattern(args) -> None:
    fn = getattr(patterns, args._pattern)
    kwargs = {}
    if args._pattern in ("solid", "blink", "strobe", "breathe"):
        kwargs.update(r=args.r, g=args.g, b=args.b)
    if args._pattern in ("blink", "breathe") and args.period:
        kwargs["period"] = args.period
    if args._pattern == "strobe" and args.hz:
        kwargs["hz"] = args.hz
    if args._pattern == "rainbow" and args.period:
        kwargs["period"] = args.period
    print("Running -- Ctrl-C to stop.", file=sys.stderr)
    await _run_effect(args, lambda s: fn(s, **kwargs))


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(description="Control an IVE lightstick over BLE.")
    p.add_argument("--address", help="BLE MAC/UUID of the stick (skips scan)")
    sub = p.add_subparsers(dest="cmd", required=True)

    s = sub.add_parser("scan", help="list nearby devices")
    s.add_argument("--timeout", type=float, default=8.0)
    s.add_argument("--all", action="store_true", help="show all BLE devices")
    s.set_defaults(func=cmd_scan)

    c = sub.add_parser("color", help="set solid RGB (0-255 each)")
    c.add_argument("r", type=int)
    c.add_argument("g", type=int)
    c.add_argument("b", type=int)
    c.set_defaults(func=cmd_color)

    h = sub.add_parser("hex", help="set solid color from RRGGBB")
    h.add_argument("color", type=parse_hex_color)
    h.set_defaults(func=cmd_hex)

    o = sub.add_parser("off", help="turn the stick off")
    o.set_defaults(func=cmd_off)

    for name in ("solid", "blink", "strobe", "breathe", "rainbow"):
        pp = sub.add_parser(name, help=f"{name} effect")
        if name != "rainbow":
            pp.add_argument("r", type=int)
            pp.add_argument("g", type=int)
            pp.add_argument("b", type=int)
        pp.add_argument("--period", type=float, default=None,
                        help="seconds per cycle (blink/breathe/rainbow)")
        pp.add_argument("--hz", type=float, default=None, help="strobe rate")
        pp.set_defaults(func=cmd_pattern, _pattern=name)

    return p


def main() -> None:
    args = build_parser().parse_args()
    try:
        asyncio.run(args.func(args))
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
