#!/usr/bin/env python3
"""Renders for the blind visual critic: fixed poses plus bursts of 8 consecutive frames of scripted play, 2560x1440.

usage: python trabalho/capture.py [round=r11] [only=name,name]
The page clock is driven by hand (one tick = 1/60 s), so every round captures exactly the same instants.
"""
import asyncio
import base64
import os
import shutil
import socket
import subprocess
import sys
import tempfile
from pathlib import Path
import aiohttp

ROOT = Path(__file__).resolve().parent.parent
HTML_URL = (ROOT / "index.html").as_uri()
OUT_DIR = Path(__file__).resolve().parent / "renders"
ROUND = sys.argv[1] if len(sys.argv) > 1 else "r11"
ROUND_DIR = OUT_DIR / ROUND
ROUND_DIR.mkdir(parents=True, exist_ok=True)
ONLY = set(sys.argv[2].split(",")) if len(sys.argv) > 2 else None
W, H = 2560, 1440

# requestAnimationFrame is captured before the page loads: tick(n) runs n real game frames, input polling included
CLOCK = """
let __cb = null, __t = 0, __s = 7;
Math.random = () => (__s = (__s * 16807) % 2147483647) / 2147483647;
window.requestAnimationFrame = (f) => { __cb = f; return 1; };
window.tick = (n) => { __t = __t || performance.now() + 50; for (let i = 0; i < (n || 1); i++) { const f = __cb; __t += 1000 / 60; f(__t); } };
window.key = (c, d) => window.dispatchEvent(new KeyboardEvent(d ? 'keydown' : 'keyup', { code: c, key: c, bubbles: true }));
window.tap = (c) => { key(c, true); tick(1); key(c, false); };
window.G = null;
window.room = (n) => { G = __GAME__; __s = 7; for (const k of ['KeyW', 'KeyS', 'KeyA', 'KeyD']) key(k, false); G.setPose(0); G.start(42137); G.setClass('warrior'); for (let i = 0; i < n; i++) G.advanceRoom(); tick(70); };
"""

STILLS = {
    "01_title": "__GAME__.openMenu('title'); tick(60);",
    "02_room1_wide": "room(0); G.setPose(1);",
    "03_hero_close": "room(0); G.setPose(2);",
    "04_enemy1_close": "room(0); G.setPose(4);",
    "05_combat_guard": "room(0); G.setCombatShowcase();",
    "06_heavy_slash": "room(0); G.triggerSlashShowcase();",
    "07_door_open": "room(0); G.defeatEnemyNow(false); G.setPose(5);",
    "08_room2_wide": "room(1); G.setPose(1);",
    "09_enemy2_close": "room(1); G.setPose(4);",
    "10_room3_wide": "room(2); G.setPose(1);",
    "11_enemy3_close": "room(2); G.setPose(4);",
    "12_room4_wide": "room(3); G.setPose(1);",
    "13_enemy5_close": "room(4); G.setPose(4);",
    "14_mage_ice": "room(0); G.setupMageShowcase();",
    "15_archer_vines": "room(0); G.setupArcherVineShowcase();",
    "17_cards": "room(0); G.defeatEnemyNow(false); tick(30); G.openCards(); tick(50);",
    "18_cards_mage": "room(1); G.setClass('mage'); G.openCards(); tick(50);",
    "19_cards_archer": "room(0); G.setClass('archer'); G.openCards(); tick(50); tap('ArrowRight'); tick(20);",
    "16_play_camera": "room(2); tap('Tab'); key('KeyW', true); tick(30); key('KeyW', false); tick(20);",
}
# Setup, then 8 consecutive frames
BURSTS = {
    "b1_run": "room(0); G.actors()[1].z = -9; key('KeyW', true); key('KeyD', true); tick(34);",
    "b2_attack": "room(0); { const [a, b] = G.actors(); b.x = a.x; b.z = a.z - 2.0; b.state = 'stalk'; b.stateTimer = 2; } tap('Tab'); tick(3); tap('KeyJ'); tick(7);",
    "b3_roll": "room(3); G.actors()[1].z = -7; tap('Tab'); tick(6); key('KeyD', true); tick(4); tap('Space'); key('KeyD', false); tick(5);",
    "b4_enemy_attack": "room(1); { const [a, b] = G.actors(); b.x = a.x; b.z = a.z - 2.4; } tap('Tab'); for (let i = 0; i < 400 && G.getState().enemy.state !== 'active'; i++) { G.actors()[0].hp = 100; tick(1); } tick(4);",
}


def find_chrome():
    candidates = [
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
        "/usr/bin/google-chrome",
        "/usr/bin/chromium",
        shutil.which("google-chrome"),
        shutil.which("chrome"),
    ]
    for c in candidates:
        if c and os.path.exists(c):
            return c
    raise RuntimeError("Google Chrome executable not found")


def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


async def run():
    chrome = find_chrome()
    port = free_port()
    udd = tempfile.mkdtemp(prefix="cdp_cap_")
    proc = subprocess.Popen(
        [
            chrome,
            "--headless=new",
            f"--remote-debugging-port={port}",
            f"--user-data-dir={udd}",
            "--no-first-run",
            "--no-default-browser-check",
            "--allow-file-access-from-files",
            "--enable-webgl",
            "--ignore-gpu-blocklist",
            "--no-sandbox",
            "--force_high_performance_gpu",
            "--autoplay-policy=no-user-gesture-required",
            f"--window-size={W},{H}",
            "about:blank",
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    errors = []
    try:
        async with aiohttp.ClientSession() as session:
            targets = None
            for _ in range(60):
                try:
                    async with session.get(f"http://127.0.0.1:{port}/json/list") as resp:
                        targets = await resp.json()
                        if targets:
                            break
                except Exception:
                    pass
                await asyncio.sleep(0.1)
            ws_url = next(t["webSocketDebuggerUrl"] for t in targets if t.get("type") == "page")
            async with session.ws_connect(ws_url, max_msg_size=64 * 1024 * 1024) as ws:
                msg_id = 0

                async def send(method, params=None):
                    nonlocal msg_id
                    msg_id += 1
                    cur = msg_id
                    await ws.send_json({"id": cur, "method": method, "params": params or {}})
                    while True:
                        m = await ws.receive_json()
                        if "method" in m:
                            if m["method"] == "Runtime.exceptionThrown":
                                errors.append(f"PAGEERROR: {m['params']}")
                            elif m["method"] == "Runtime.consoleAPICalled" and m["params"].get("type") == "error":
                                errors.append(f"CONSOLE error: {m['params']}")
                            continue
                        if m.get("id") == cur:
                            if "error" in m:
                                raise RuntimeError(f"CDP error on {method}: {m['error']}")
                            return m.get("result", {})

                async def eval_js(expr):
                    r = await send("Runtime.evaluate", {"expression": expr, "returnByValue": True, "awaitPromise": True})
                    if "exceptionDetails" in r:
                        errors.append(f"EVAL EXC: {r['exceptionDetails']}")
                    return r.get("result", {}).get("value")

                async def shot(filename):
                    res = await send("Page.captureScreenshot", {"format": "png"})
                    (ROUND_DIR / filename).write_bytes(base64.b64decode(res["data"]))

                await send("Page.enable")
                await send("Runtime.enable")
                await send("Emulation.setDeviceMetricsOverride", {
                    "width": W, "height": H, "deviceScaleFactor": 1, "mobile": False
                })
                await send("Page.addScriptToEvaluateOnNewDocument", {"source": CLOCK})
                await send("Page.navigate", {"url": HTML_URL})

                for _ in range(100):
                    if await eval_js("!!window.__GAME__") is True:
                        break
                    await asyncio.sleep(0.05)
                else:
                    raise RuntimeError("Timed out waiting for window.__GAME__")

                count = 0
                for name, js in STILLS.items():
                    if ONLY and name not in ONLY:
                        continue
                    # settle() re-renders the frozen instant until the temporal filters converge
                    await eval_js("{" + js + "} __GAME__.settle(24); 0")
                    await shot(f"{name}.png")
                    count += 1
                for name, js in BURSTS.items():
                    if ONLY and name not in ONLY:
                        continue
                    await eval_js("{" + js + "} 0")
                    for k in range(8):
                        await eval_js("tick(1); 0")
                        await shot(f"{name}_{k + 1}.png")
                        count += 1
                gl_error = await eval_js("__GAME__.gfx.gl.getError()")
    finally:
        proc.kill()
        proc.wait()
        shutil.rmtree(udd, ignore_errors=True)

    print(f"Captured {count} renders ({W}x{H}) in {ROUND_DIR}, glError={gl_error}")
    if errors:
        print("ERRORS FOUND:")
        for e in errors:
            print(" ", e)
        sys.exit(1)
    print("Zero JS/WebGL errors during capture.")


if __name__ == "__main__":
    asyncio.run(run())
