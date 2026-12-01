#!/usr/bin/env python3
"""Automated verification of controls, Souls combat, lock-on, gamepad API, door unlock & room progression."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
HTML_URL = (ROOT / "index.html").as_uri()


def assert_true(cond, msg):
    if not cond:
        print(f"FAIL: {msg}")
        sys.exit(1)
    print(f"PASS: {msg}")


def wait_frames(page, n=2):
    page.evaluate(f"() => new Promise(res => {{ let c = {n}; const tick = () => (--c <= 0 ? res() : requestAnimationFrame(tick)); requestAnimationFrame(tick); }})")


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
        # Use compact viewport in software SwiftShader so rAF runs swiftly while exercising real WebGL2 pipeline
        page = browser.new_page(viewport={"width": 640, "height": 360})
        page.on("pageerror", lambda e: errors.append(f"PAGEERROR: {e}"))
        page.on("console", lambda m: errors.append(f"CONSOLE {m.type}: {m.text}") if m.type == "error" else None)

        page.goto(HTML_URL, wait_until="load")
        page.wait_for_function("() => !!window.__GAME__")
        wait_frames(page, 2)

        # 1. Verify title screen & start button click
        st0 = page.evaluate("() => window.__GAME__.getState()")
        assert_true(st0["screen"] == "title", "Game boots on title menu")
        page.click("#btn-play")
        wait_frames(page, 2)
        st1 = page.evaluate("() => window.__GAME__.getState()")
        assert_true(st1["screen"] == "play", "Play button enters Room 1")
        assert_true(st1["doorUnlocked"] is False, "Exit door starts locked while enemy is alive")

        # 2. Verify WASD movement moves warrior north (-Z)
        z_before = st1["player"]["z"]
        page.keyboard.down("KeyW")
        wait_frames(page, 6)
        page.keyboard.up("KeyW")
        st_move = page.evaluate("() => window.__GAME__.getState()")
        assert_true(st_move["player"]["z"] < z_before - 0.3, f"KeyW moves warrior north (z: {z_before:.2f} -> {st_move['player']['z']:.2f})")

        # 3. Verify Target Lock-On toggle (KeyF)
        page.keyboard.down("KeyF")
        wait_frames(page, 2)
        page.keyboard.up("KeyF")
        st_lock = page.evaluate("() => window.__GAME__.getState()")
        assert_true(st_lock["lockedOn"] is True, "KeyF engages Souls Target Lock-On on procedural enemy")

        # 4. Verify Shield Block (KeyL)
        page.keyboard.down("KeyL")
        wait_frames(page, 2)
        st_blk = page.evaluate("() => window.__GAME__.getState()")
        assert_true(st_blk["player"]["blocking"] is True, "KeyL raises shield into blocking stance")
        page.keyboard.up("KeyL")
        wait_frames(page, 2)

        # 5. Verify Dodge Roll (Space) consumes stamina
        sp_before = page.evaluate("() => window.__GAME__.getState().player.sp")
        page.keyboard.down("Space")
        wait_frames(page, 2)
        page.keyboard.up("Space")
        st_roll = page.evaluate("() => window.__GAME__.getState()")
        assert_true(st_roll["player"]["sp"] < sp_before - 10, f"Space dodge roll consumes stamina ({sp_before:.1f} -> {st_roll['player']['sp']:.1f})")
        wait_frames(page, 10)

        # 6. Verify Sword Attack (KeyJ) damages enemy when within range
        page.evaluate("() => { window.__GAME__.setCombatShowcase(); }")
        hp_e0 = page.evaluate("() => window.__GAME__.getState().enemy.hp")
        page.keyboard.down("KeyJ")
        wait_frames(page, 8)
        page.keyboard.up("KeyJ")
        hp_e1 = page.evaluate("() => window.__GAME__.getState().enemy.hp")
        assert_true(hp_e1 < hp_e0, f"Light sword attack (KeyJ) damages enemy ({hp_e0} -> {hp_e1})")

        # 7. Verify Pause Menu (Escape) & Controls screen
        page.keyboard.down("Escape")
        wait_frames(page, 2)
        page.keyboard.up("Escape")
        assert_true(page.evaluate("() => window.__GAME__.getState().screen") == "pause", "Escape opens Pause menu")
        page.click("#btn-p-controls")
        wait_frames(page, 1)
        assert_true(page.evaluate("() => window.__GAME__.getState().screen") == "controls", "Controls menu opens cleanly")
        page.click("#btn-back-ctrl")
        page.click("#btn-resume")
        wait_frames(page, 2)
        assert_true(page.evaluate("() => window.__GAME__.getState().screen") == "play", "Resume returns to gameplay")

        # 8. Verify Gamepad API simulation (Standard Souls mapping: RB attack / LB shield / R3 lock-on)
        page.evaluate("""() => {
            const btns = Array.from({length: 16}, () => ({pressed: false, value: 0}));
            btns[4] = {pressed: true, value: 1}; // LB Shield Block
            const fakePad = { id: 'Xbox Wireless Controller (Mock)', connected: true, axes: [0,0,0,0], buttons: btns };
            navigator.getGamepads = () => [fakePad];
            window.dispatchEvent(new Event('gamepadconnected'));
        }""")
        wait_frames(page, 2)
        st_gp = page.evaluate("() => window.__GAME__.getState()")
        assert_true(st_gp["player"]["blocking"] is True, "Gamepad LB button raises shield via Gamepad API")
        page.evaluate("() => { navigator.getGamepads = () => []; }")
        wait_frames(page, 2)

        # 9. Verify defeating enemy unlocks & opens door -> walking north advances to Room 2!
        r1_biome = page.evaluate("() => window.__GAME__.getState().biome")
        r1_enemy = page.evaluate("() => window.__GAME__.getState().enemy.name")
        page.evaluate("() => window.__GAME__.defeatEnemyNow()")
        st_unlk = page.evaluate("() => window.__GAME__.getState()")
        assert_true(st_unlk["doorUnlocked"] is True and st_unlk["doorOpen"] > 0.8, f"Defeating enemy unlocks & physically opens door (open={st_unlk['doorOpen']:.2f})")

        # Walk straight north through open doorway into Room 2!
        page.evaluate("() => window.__GAME__.alignToDoor()")
        page.keyboard.down("KeyW")
        for _ in range(55):
            wait_frames(page, 2)
            if page.evaluate("() => window.__GAME__.getState().roomIndex") >= 1:
                break
        page.keyboard.up("KeyW")
        wait_frames(page, 4)
        st_r2 = page.evaluate("() => window.__GAME__.getState()")
        assert_true(st_r2["roomIndex"] == 1, f"Walking through unlocked door transitions to Room 2 (roomIndex={st_r2['roomIndex']})")
        assert_true(st_r2["biome"] != r1_biome, f"Room 2 generates new procedural biome ({r1_biome} -> {st_r2['biome']})")
        assert_true(st_r2["enemy"]["name"] != r1_enemy, f"Room 2 spawns new procedural enemy ({st_r2['enemy']['name']})")
        assert_true(st_r2["doorUnlocked"] is False, "Room 2 exit door re-locks until new enemy is defeated")

        # 10. Verify zero console/WebGL errors & report perf
        perf = st_r2["perf"]
        print(f"PERF (SwiftShader CPU GL, 640x360): avg={perf['avgMs']:.1f}ms, p99={perf['p99Ms']:.1f}ms, max={perf['maxMs']:.1f}ms")
        browser.close()

    assert_true(len(errors) == 0, f"Zero JS/WebGL errors (found {len(errors)}: {errors})")
    print("ALL CONTROLS & GAMEPLAY TESTS PASSED!")


if __name__ == "__main__":
    main()
