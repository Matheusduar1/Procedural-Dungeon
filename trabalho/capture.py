#!/usr/bin/env python3
"""Captures multi-pose & gameplay screenshots of index.html in headless Chrome via CDP for blind Visual Critic inspection."""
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
            "--window-size=1920,1080",
            "about:blank",
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    errors = []
    state = None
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
                    await eval_js("new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))")
                    res = await send("Page.captureScreenshot", {"format": "png"})
                    (ROUND_DIR / filename).write_bytes(base64.b64decode(res["data"]))

                await send("Page.enable")
                await send("Runtime.enable")
                await send("Emulation.setDeviceMetricsOverride", {
                    "width": 1920, "height": 1080, "deviceScaleFactor": 1, "mobile": False
                })
                await send("Page.navigate", {"url": HTML_URL})

                for _ in range(100):
                    if await eval_js("!!window.__GAME__") is True:
                        break
                    await asyncio.sleep(0.05)
                else:
                    raise RuntimeError("Timed out waiting for window.__GAME__")

                # 1. Title screen
                await eval_js("window.__GAME__.step(45)")
                await shot("01_menu_title.png")

                # 2. Pose 1: Wide dungeon entrance view (Room 1, deterministic seed 42137)
                await eval_js("window.__GAME__.start(42137); window.__GAME__.step(25); window.__GAME__.setPose(1);")
                await shot("02_pose1_entrance.png")

                # 3. Pose 2: Warrior close-up (frozen pose, clean framing)
                await eval_js("window.__GAME__.setPose(2);")
                await shot("03_pose2_warrior_closeup.png")

                # 4. Pose 4: Procedural Enemy front/3-4 close-up (frozen pose, zero damage overlay)
                await eval_js("window.__GAME__.setPose(4);")
                await shot("04_pose4_enemy_closeup.png")

                # 5. Live Combat Showcase: Target Lock-On reticle + Shield raised + Enemy telegraphing + Souls HUD
                await eval_js("window.__GAME__.setPose(0); window.__GAME__.setCombatShowcase();")
                await shot("05_combat_lockon_hud.png")

                # 6. Mid-slash Heavy Attack with 3D sword trail & sparks
                await eval_js("window.__GAME__.triggerSlashShowcase();")
                await shot("06_combat_slash_fx.png")

                # 7. Defeat enemy -> Door unlocks & opens revealing lit sanctuary corridor!
                await eval_js("window.__GAME__.defeatEnemyNow(false); window.__GAME__.setPose(5);")
                await shot("07_door_unlocked_open.png")

                # 8. Advance to Room 2 (different procedural biome, layout & enemy!)
                await eval_js("window.__GAME__.advanceRoom(); window.__GAME__.setPose(1);")
                await shot("08_room2_procedural.png")

                # 9. Mage class + Ice Staff casting on frozen crystal-encased enemy
                await eval_js("window.__GAME__.setupMageShowcase();")
                await shot("09_mage_ice_cast.png")

                # 10. Archer class + Vine Bow drawing while 3D vines coil around stunned enemy
                await eval_js("window.__GAME__.setupArcherVineShowcase();")
                await shot("10_archer_vine_stun.png")

                # 11. Roguelike 3-card reward modal after clearing a room
                await eval_js("window.__GAME__.setClass('warrior'); window.__GAME__.openCards();")
                await shot("11_roguelike_cards.png")

                state = await eval_js("window.__GAME__.getState()")
    finally:
        proc.kill()
        proc.wait()
        shutil.rmtree(udd, ignore_errors=True)

    print(f"Captured 11 renders in {ROUND_DIR}")
    print(f"Room 2 state: biome={state['biome']}, enemy={state['enemy']['name']} ({state['enemy']['archetype']})")
    if errors:
        print("ERRORS FOUND:")
        for e in errors:
            print(" ", e)
        sys.exit(1)
    print("Zero JS/WebGL errors during capture.")


if __name__ == "__main__":
    asyncio.run(run())
