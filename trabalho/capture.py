#!/usr/bin/env python3
"""Captures multi-pose & gameplay screenshots of index.html in headless Chrome for blind Visual Critic inspection."""
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
HTML_URL = (ROOT / "index.html").as_uri()
OUT_DIR = Path(__file__).resolve().parent / "renders"
ROUND = sys.argv[1] if len(sys.argv) > 1 else "r1"
ROUND_DIR = OUT_DIR / ROUND
ROUND_DIR.mkdir(parents=True, exist_ok=True)


def main():
    errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path="/usr/bin/google-chrome",
            headless=True,
            args=[
                "--use-gl=angle",
                "--use-angle=swiftshader",
                "--enable-webgl",
                "--ignore-gpu-blocklist",
                "--no-sandbox",
            ],
        )
        page = browser.new_page(viewport={"width": 1280, "height": 720})
        page.on("pageerror", lambda e: errors.append(f"PAGEERROR: {e}"))
        page.on("console", lambda m: errors.append(f"CONSOLE {m.type}: {m.text}") if m.type == "error" else None)

        page.goto(HTML_URL, wait_until="load")
        page.wait_for_function("() => !!window.__GAME__")

        # Let ambient particles settle a little
        page.evaluate("() => window.__GAME__.step(45)")
        page.screenshot(path=str(ROUND_DIR / "01_menu_title.png"))

        # Start deterministic seed 42137 in Room 1
        page.evaluate("() => { window.__GAME__.start(42137); window.__GAME__.step(25); }")

        # Pose 1: Wide dungeon entrance view
        page.evaluate("() => window.__GAME__.setPose(1)")
        page.screenshot(path=str(ROUND_DIR / "02_pose1_entrance.png"))

        # Pose 2: Warrior close-up (armor, plume, sword, shield, cape)
        page.evaluate("() => window.__GAME__.setPose(2)")
        page.screenshot(path=str(ROUND_DIR / "03_pose2_warrior_closeup.png"))

        # Pose 4: Procedural Enemy close-up
        page.evaluate("() => window.__GAME__.setPose(4)")
        page.screenshot(path=str(ROUND_DIR / "04_pose4_enemy_closeup.png"))

        # Live Combat Showcase: Target Lock-On reticle + Shield raised + Enemy telegraphing + Souls HUD
        page.evaluate("() => { window.__GAME__.setPose(0); window.__GAME__.setCombatShowcase(); }")
        page.screenshot(path=str(ROUND_DIR / "05_combat_lockon_hud.png"))

        # Mid-slash Heavy Attack with 3D sword trail & sparks
        page.evaluate("() => { window.__GAME__.triggerSlashShowcase(); }")
        page.screenshot(path=str(ROUND_DIR / "06_combat_slash_fx.png"))

        # Defeat enemy -> Door unlocks & opens revealing lit sanctuary corridor!
        page.evaluate("() => { window.__GAME__.defeatEnemyNow(); window.__GAME__.setPose(5); }")
        page.screenshot(path=str(ROUND_DIR / "07_door_unlocked_open.png"))

        # Advance to Room 2 (different procedural biome, layout & enemy archetype!)
        page.evaluate("() => { window.__GAME__.advanceRoom(); window.__GAME__.setPose(1); }")
        page.screenshot(path=str(ROUND_DIR / "08_room2_procedural.png"))

        state = page.evaluate("() => window.__GAME__.getState()")
        browser.close()

    print(f"Captured 8 renders in {ROUND_DIR}")
    print(f"Room 2 state: biome={state['biome']}, enemy={state['enemy']['name']} ({state['enemy']['archetype']})")
    if errors:
        print("ERRORS FOUND:")
        for e in errors:
            print(" ", e)
        sys.exit(1)
    print("Zero JS/WebGL errors during capture.")


if __name__ == "__main__":
    main()
