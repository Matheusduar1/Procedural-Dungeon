#!/usr/bin/env python3
"""Automated verification of controls, Souls combat, lock-on, gamepad API, door unlock & room progression."""
import asyncio
import json
import math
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

KEY_MAP = {
    "KeyW": ("w", 87),
    "KeyA": ("a", 65),
    "KeyS": ("s", 83),
    "KeyF": ("f", 70),
    "KeyL": ("l", 76),
    "KeyJ": ("j", 74),
    "KeyR": ("r", 82),
    "Space": (" ", 32),
    "Escape": ("Escape", 27),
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


def assert_true(cond, msg):
    if not cond:
        print(f"FAIL: {msg}")
        sys.exit(1)
    print(f"PASS: {msg}")


async def run():
    chrome = find_chrome()
    port = free_port()
    udd = tempfile.mkdtemp(prefix="cdp_test_")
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
            "--window-size=640,360",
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
            async with session.ws_connect(ws_url, max_msg_size=32 * 1024 * 1024) as ws:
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

                async def wait_frames(n=2):
                    await eval_js(
                        f"new Promise(res => {{ let c = {n}; const tick = () => (--c <= 0 ? res() : requestAnimationFrame(tick)); requestAnimationFrame(tick); }})"
                    )

                async def click_sel(sel):
                    box = await eval_js(
                        f"(() => {{ const el = document.querySelector('{sel}'); el.scrollIntoView({{block:'center'}}); const r = el.getBoundingClientRect(); return {{x: r.left + r.width/2, y: r.top + r.height/2}}; }})()"
                    )
                    await send("Input.dispatchMouseEvent", {"type": "mousePressed", "x": box["x"], "y": box["y"], "button": "left", "clickCount": 1})
                    await send("Input.dispatchMouseEvent", {"type": "mouseReleased", "x": box["x"], "y": box["y"], "button": "left", "clickCount": 1})

                async def key_down(code):
                    key, vk = KEY_MAP[code]
                    await send("Input.dispatchKeyEvent", {"type": "keyDown", "code": code, "key": key, "windowsVirtualKeyCode": vk, "nativeVirtualKeyCode": vk})

                async def key_up(code):
                    key, vk = KEY_MAP[code]
                    await send("Input.dispatchKeyEvent", {"type": "keyUp", "code": code, "key": key, "windowsVirtualKeyCode": vk, "nativeVirtualKeyCode": vk})

                await send("Page.enable")
                await send("Runtime.enable")
                await send("Emulation.setDeviceMetricsOverride", {
                    "width": 640, "height": 360, "deviceScaleFactor": 1, "mobile": False
                })
                await send("Page.navigate", {"url": HTML_URL})

                for _ in range(100):
                    if await eval_js("!!window.__GAME__") is True:
                        break
                    await asyncio.sleep(0.05)
                else:
                    raise RuntimeError("Timed out waiting for window.__GAME__")
                await wait_frames(3)

                # 1. Verify title screen & start button click
                st0 = await eval_js("window.__GAME__.getState()")
                assert_true(st0["screen"] == "title", "Game boots on title menu")
                await click_sel("#btn-play")
                await wait_frames(3)
                st1 = await eval_js("window.__GAME__.getState()")
                assert_true(st1["screen"] == "play", "Play button enters Room 1")
                assert_true(st1["doorUnlocked"] is False, "Exit door starts locked while enemy is alive")

                # 2. Verify WASD movement moves warrior north (-Z)
                z_before = st1["player"]["z"]
                await key_down("KeyW")
                await wait_frames(20)
                await key_up("KeyW")
                st_move = await eval_js("window.__GAME__.getState()")
                assert_true(st_move["player"]["z"] < z_before - 0.3, f"KeyW moves warrior north (z: {z_before:.2f} -> {st_move['player']['z']:.2f})")

                # 3. Verify Target Lock-On toggle (KeyF)
                await key_down("KeyF")
                await wait_frames(3)
                await key_up("KeyF")
                st_lock = await eval_js("window.__GAME__.getState()")
                assert_true(st_lock["lockedOn"] is True, "KeyF engages Souls Target Lock-On on procedural enemy")

                # 4. Verify Shield Block (KeyL)
                await key_down("KeyL")
                await wait_frames(3)
                st_blk = await eval_js("window.__GAME__.getState()")
                assert_true(st_blk["player"]["blocking"] is True, "KeyL raises shield into blocking stance")
                await key_up("KeyL")
                await wait_frames(3)

                # 5. Verify Dodge Roll (Space) consumes stamina
                for _ in range(20):
                    if await eval_js("window.__GAME__.getState().player.state") == "idle":
                        break
                    await wait_frames(2)
                sp_before = await eval_js("window.__GAME__.getState().player.sp")
                await key_down("Space")
                await wait_frames(4)
                await key_up("Space")
                st_roll = await eval_js("window.__GAME__.getState()")
                for _ in range(10):
                    if st_roll["player"]["sp"] < sp_before - 10:
                        break
                    await wait_frames(2)
                    st_roll = await eval_js("window.__GAME__.getState()")
                assert_true(st_roll["player"]["sp"] < sp_before - 10, f"Space dodge roll consumes stamina ({sp_before:.1f} -> {st_roll['player']['sp']:.1f})")
                await wait_frames(34)

                # 6. Verify Sword Attack (KeyJ) damages enemy when within range
                await eval_js("window.__GAME__.setCombatShowcase();")
                hp_e0 = await eval_js("window.__GAME__.getState().enemy.hp")
                await key_down("KeyJ")
                await wait_frames(4)
                await key_up("KeyJ")
                hp_e1 = hp_e0
                for _ in range(30):
                    await wait_frames(2)
                    hp_e1 = await eval_js("window.__GAME__.getState().enemy.hp")
                    if hp_e1 < hp_e0:
                        break
                assert_true(hp_e1 < hp_e0, f"Light sword attack (KeyJ) damages enemy ({hp_e0} -> {hp_e1})")

                # 7. Verify Pause Menu (Escape) & Controls screen
                await key_down("Escape")
                await wait_frames(3)
                await key_up("Escape")
                assert_true(await eval_js("window.__GAME__.getState().screen") == "pause", "Escape opens Pause menu")
                await click_sel("#btn-p-controls")
                await wait_frames(2)
                assert_true(await eval_js("window.__GAME__.getState().screen") == "controls", "Controls menu opens cleanly")
                await click_sel("#btn-back-ctrl")
                await wait_frames(2)
                await click_sel("#btn-resume")
                await wait_frames(3)
                assert_true(await eval_js("window.__GAME__.getState().screen") == "play", "Resume returns to gameplay")
                for _ in range(30):
                    if await eval_js("window.__GAME__.getState().player.state") == "idle":
                        break
                    await wait_frames(2)

                # 8. Verify Gamepad API simulation
                await eval_js("""(() => {
                    const btns = Array.from({length: 16}, () => ({pressed: false, value: 0}));
                    btns[4] = {pressed: true, value: 1};
                    const fakePad = { id: 'Xbox Wireless Controller (Mock)', connected: true, axes: [0,0,0,0], buttons: btns };
                    navigator.getGamepads = () => [fakePad];
                    window.dispatchEvent(new Event('gamepadconnected'));
                })()""")
                await wait_frames(6)
                st_gp = await eval_js("window.__GAME__.getState()")
                assert_true(st_gp["player"]["blocking"] is True, "Gamepad LB button raises shield via Gamepad API")
                await eval_js("navigator.getGamepads = () => [];")
                await wait_frames(3)

                # 8b. Verify varied enemy attack moveset & AI execution over live combat steps
                await eval_js("window.__GAME__.setCombatShowcase();")
                seen_atks = set()
                last_cnt = 0
                for _ in range(42):
                    await eval_js("window.__GAME__.step(10)")
                    st_ai = await eval_js("window.__GAME__.getState()")
                    e_st = st_ai["enemy"]
                    if e_st:
                        last_cnt = max(last_cnt, e_st.get("attackCount", 0))
                        if e_st.get("atkName"):
                            seen_atks.add(e_st["atkName"])
                    if st_ai["player"]["hp"] < 65 and st_ai["player"]["flasks"] > 0 and st_ai["player"]["state"] == "idle":
                        await key_down("KeyR")
                        await wait_frames(2)
                        await key_up("KeyR")
                        await eval_js("window.__GAME__.step(20)")
                assert_true(last_cnt >= 3, f"Enemy performs multiple attacks in combat (count={last_cnt})")
                assert_true(len(seen_atks) >= 2, f"Enemy uses varied attack types ({sorted(seen_atks)})")

                # 9. Verify defeating enemy unlocks & opens door -> walking north advances to Room 2!
                await eval_js("window.__GAME__.start(42137)")
                r1_biome = await eval_js("window.__GAME__.getState().biome")
                r1_enemy = await eval_js("window.__GAME__.getState().enemy.name")
                await eval_js("window.__GAME__.defeatEnemyNow(false)")
                st_unlk = await eval_js("window.__GAME__.getState()")
                assert_true(st_unlk["doorUnlocked"] is True and st_unlk["doorOpen"] > 0.8, f"Defeating enemy unlocks & physically opens door (open={st_unlk['doorOpen']:.2f})")

                await eval_js("window.__GAME__.alignToDoor()")
                await key_down("KeyW")
                for _ in range(120):
                    await wait_frames(2)
                    if await eval_js("window.__GAME__.getState().roomIndex") >= 1:
                        break
                await key_up("KeyW")
                await wait_frames(5)
                st_r2 = await eval_js("window.__GAME__.getState()")
                assert_true(st_r2["roomIndex"] == 1, f"Walking through unlocked door transitions to Room 2 (roomIndex={st_r2['roomIndex']}, p={st_r2['player']}, scr={st_r2['screen']})")
                assert_true(st_r2["biome"] != r1_biome, f"Room 2 generates new procedural biome ({r1_biome} -> {st_r2['biome']})")
                assert_true(st_r2["enemy"]["name"] != r1_enemy, f"Room 2 spawns new procedural enemy ({st_r2['enemy']['name']})")
                assert_true(st_r2["doorUnlocked"] is False, "Room 2 exit door re-locks until new enemy is defeated")

                # 10. Verify Warrior weapons (2H no defense, dual faster, 1H/2H mace)
                await eval_js("window.__GAME__.start(42137); window.__GAME__.equipWeapon('greatsword_2h');")
                await key_down("KeyL")
                await wait_frames(3)
                st_gs = await eval_js("window.__GAME__.getState()")
                await key_up("KeyL")
                assert_true(st_gs["player"]["canBlock"] is False and st_gs["player"]["blocking"] is False, "Greatsword 2H has NO shield block defense")
                await eval_js("window.__GAME__.equipWeapon('sword_1h');")
                await key_down("KeyJ"); await wait_frames(3); await key_up("KeyJ")
                dur_1h = await eval_js("window.__GAME__.getState().player.atkDur")
                await eval_js("window.__GAME__.start(42137); window.__GAME__.equipWeapon('dual_swords');")
                await key_down("KeyJ"); await wait_frames(3); await key_up("KeyJ")
                dur_dual = await eval_js("window.__GAME__.getState().player.atkDur")
                assert_true(dur_dual < dur_1h, f"Dual swords attack faster than 1H sword ({dur_dual:.2f}s < {dur_1h:.2f}s)")
                await eval_js("window.__GAME__.equipWeapon('mace_1h');")
                assert_true(await eval_js("window.__GAME__.getState().player.weaponId") == "mace_1h", "1H Mace equips cleanly")
                await eval_js("window.__GAME__.equipWeapon('giant_mace_2h');")
                assert_true(await eval_js("window.__GAME__.getState().player.canBlock") is False, "Giant Mace 2H disables shield block")

                # 11. Verify Mage spells (Fire high dmg, Water slow, Lightning brief stun, Ice freeze)
                async def cast_and_measure(wep_id):
                    await eval_js(f"window.__GAME__.start(42137); window.__GAME__.setClass('mage'); window.__GAME__.equipWeapon('{wep_id}');")
                    await key_down("KeyF"); await wait_frames(2); await key_up("KeyF")
                    hp0 = await eval_js("window.__GAME__.getState().enemy.hp")
                    for _ in range(3):
                        for _ in range(25):
                            if await eval_js("window.__GAME__.getState().player.state") == "idle":
                                break
                            await eval_js("window.__GAME__.step(2)")
                        await key_down("KeyJ"); await wait_frames(2); await key_up("KeyJ")
                        for _ in range(18):
                            await eval_js("window.__GAME__.step(2)")
                            st_m = await eval_js("window.__GAME__.getState()")
                            if st_m["enemy"]["hp"] < hp0:
                                return hp0 - st_m["enemy"]["hp"], st_m["enemy"]
                    st_m = await eval_js("window.__GAME__.getState()")
                    return hp0 - st_m["enemy"]["hp"], st_m["enemy"]

                d_fire, _ = await cast_and_measure("staff_fire")
                d_water, e_water = await cast_and_measure("staff_water")
                assert_true(d_fire > d_water > 0, f"Mage Fire spell deals more damage than Water ({d_fire} > {d_water})")
                assert_true(e_water["slowTimer"] > 0, f"Mage Water spell applies slow (slowTimer={e_water['slowTimer']:.2f})")

                await eval_js("window.__GAME__.start(42137); window.__GAME__.setClass('mage'); window.__GAME__.equipWeapon('staff_lightning');")
                await key_down("KeyF"); await wait_frames(2); await key_up("KeyF")
                e_lt = None
                for _ in range(3):
                    for _ in range(25):
                        if await eval_js("window.__GAME__.getState().player.state") == "idle":
                            break
                        await eval_js("window.__GAME__.step(2)")
                    await key_down("KeyJ"); await wait_frames(2); await key_up("KeyJ")
                    for _ in range(20):
                        await eval_js("window.__GAME__.step(2)")
                        e_lt = await eval_js("window.__GAME__.getState().enemy")
                        if e_lt["shockTimer"] > 0:
                            break
                    if e_lt and e_lt["shockTimer"] > 0:
                        break
                assert_true(e_lt["shockTimer"] > 0, f"Mage Lightning spell triggers brief electric stun (shockTimer={e_lt['shockTimer']:.2f})")

                async def test_multi_hit_status(cls_id, wep_id, timer_field, label):
                    await eval_js(f"window.__GAME__.start(42137); window.__GAME__.setClass('{cls_id}'); window.__GAME__.equipWeapon('{wep_id}');")
                    await key_down("KeyF"); await wait_frames(2); await key_up("KeyF")
                    for _ in range(12):
                        st = await eval_js("window.__GAME__.getState()")
                        if st["enemy"][timer_field] > 0:
                            break
                        for _ in range(30):
                            if await eval_js("window.__GAME__.getState().player.state") == "idle":
                                break
                            await eval_js("window.__GAME__.step(2)")
                        st = await eval_js("window.__GAME__.getState()")
                        if st["player"]["hp"] < 55 and st["player"]["flasks"] > 0:
                            await key_down("KeyR"); await wait_frames(2); await key_up("KeyR")
                            await eval_js("window.__GAME__.step(26)")
                            for _ in range(30):
                                if await eval_js("window.__GAME__.getState().player.state") == "idle":
                                    break
                                await eval_js("window.__GAME__.step(2)")
                            st = await eval_js("window.__GAME__.getState()")
                        dist = math.hypot(st["enemy"]["x"] - st["player"]["x"], st["enemy"]["z"] - st["player"]["z"])
                        if dist < 3.4 and st["player"]["sp"] >= 35:
                            ev_key = "KeyW" if st["player"]["z"] > 2.0 else "KeyS"
                            await key_down(ev_key); await key_down("KeyA"); await key_down("Space"); await wait_frames(2); await key_up("Space")
                            await eval_js("window.__GAME__.step(28)")
                            await key_up("KeyA"); await key_up(ev_key)
                            for _ in range(20):
                                if await eval_js("window.__GAME__.getState().player.state") == "idle":
                                    break
                                await eval_js("window.__GAME__.step(2)")
                            st = await eval_js("window.__GAME__.getState()")
                        hp_before = st["enemy"]["hp"]
                        await key_down("KeyJ"); await wait_frames(2); await key_up("KeyJ")
                        for _ in range(18):
                            await eval_js("window.__GAME__.step(3)")
                            st_post = await eval_js("window.__GAME__.getState()")
                            if st_post["enemy"][timer_field] > 0 or st_post["enemy"]["hp"] < hp_before:
                                break
                    st_final = await eval_js("window.__GAME__.getState()")
                    e_final = st_final["enemy"]
                    p_final = st_final["player"]
                    assert_true(
                        e_final[timer_field] > 0,
                        f"{label} ({timer_field}={e_final[timer_field]:.2f}, e_hp={e_final['hp']}, p_hp={p_final['hp']}, p_state={p_final['state']}, scr={st_final['screen']})",
                    )

                await test_multi_hit_status("mage", "staff_ice", "freezeTimer", "Mage Ice spell freezes enemy after 3 hits")

                # 11b. Animation rig: planted feet never slide, both hands stay on two-handed hafts, cape keeps its length
                rig = json.loads(await eval_js("""(() => {
                  const G = window.__GAME__; G.start(42137); G.setClass('warrior'); G.equipWeapon('greatsword_2h');
                  const [A, B] = G.actors(); B.x = 6; B.z = -8;
                  let slide = 0, grip = 0, cape = 0, steps = 0, bad = 0, px = [0, 0], pz = [0, 0], pf = [0, 0];
                  for (let i = 0; i < 150; i++) {
                    if (i < 100) { A.vz = i < 50 ? -5 : 3; A.vx = i < 50 ? 0 : 3; } G.step(1);
                    const r = A.rig;
                    for (let f = 0; f < 2; f++) {
                      if (pf[f] >= 1 && r.ft[f] >= 1) slide = Math.max(slide, Math.hypot(r.fx[f] - px[f], r.fz[f] - pz[f]));
                      if (pf[f] < 1 && r.ft[f] >= 1) steps++;
                      px[f] = r.fx[f]; pz[f] = r.fz[f]; pf[f] = r.ft[f];
                    }
                    const W = r.m[10], L = r.m[12];
                    const h = [0, 1, 2].map((k) => L[12 + k] + L[4 + k] * -0.352 + L[8 + k] * 0.046 - W[12 + k]);
                    const t = h[0] * W[4] + h[1] * W[5] + h[2] * W[6];
                    grip = Math.max(grip, Math.hypot(h[0] - W[4] * t, h[1] - W[5] * t, h[2] - W[6] * t));
                    for (let k = 3; k < 21; k += 3) cape = Math.max(cape, Math.hypot(r.c[k] - r.c[k - 3], r.c[k + 1] - r.c[k - 2], r.c[k + 2] - r.c[k - 1]) / 0.19);
                    for (const m of r.m) for (const v of m) if (!isFinite(v)) bad++;
                  }
                  return JSON.stringify({ slide, grip, cape, steps, bad });
                })()"""))
                assert_true(rig["bad"] == 0, "Animation rig never produces NaN/Infinity")
                assert_true(rig["steps"] >= 6 and rig["slide"] < 0.002, f"Planted feet do not slide while travelling (steps={rig['steps']}, max slide={rig['slide']:.4f} m)")
                assert_true(rig["grip"] < 0.06, f"Off hand stays on the two-handed haft (max gap={rig['grip']:.3f} m)")
                assert_true(rig["cape"] < 1.05, f"Cape segments keep their length (max stretch={rig['cape']:.3f}x)")

                # 12. Verify Archer bows (Common, Fast, Giant dmg, Magic slow, Lightning faster/less dmg, Vine stun)
                async def shoot_and_measure(bow_id):
                    await eval_js(f"window.__GAME__.start(42137); window.__GAME__.setClass('archer'); window.__GAME__.equipWeapon('{bow_id}');")
                    await key_down("KeyF"); await wait_frames(2); await key_up("KeyF")
                    hp0 = await eval_js("window.__GAME__.getState().enemy.hp")
                    dur = await eval_js("window.__GAME__.getState().player.atkDur")
                    max_shock = 0.0
                    st_b = None
                    for _ in range(3):
                        for _ in range(25):
                            if await eval_js("window.__GAME__.getState().player.state") == "idle":
                                break
                            await eval_js("window.__GAME__.step(2)")
                        await key_down("KeyJ"); await wait_frames(2); await key_up("KeyJ")
                        dur = await eval_js("window.__GAME__.getState().player.atkDur")
                        for _ in range(24):
                            await eval_js("window.__GAME__.step(2)")
                            st_b = await eval_js("window.__GAME__.getState()")
                            if st_b["enemy"]:
                                max_shock = max(max_shock, st_b["enemy"]["shockTimer"])
                                if st_b["enemy"]["hp"] < hp0:
                                    return dur, hp0 - st_b["enemy"]["hp"], st_b["enemy"], max_shock
                    st_b = await eval_js("window.__GAME__.getState()")
                    return dur, hp0 - st_b["enemy"]["hp"], st_b["enemy"], max_shock

                dur_c, dmg_c, _, _ = await shoot_and_measure("bow_common")
                dur_f, _, _, _ = await shoot_and_measure("bow_fast")
                _, dmg_g, _, _ = await shoot_and_measure("bow_great")
                _, _, e_bm, _ = await shoot_and_measure("bow_magic")
                dur_l, dmg_l, _, shk_l = await shoot_and_measure("bow_lightning")
                assert_true(dur_f < dur_c, f"Fast bow attacks faster than Common bow ({dur_f:.2f}s < {dur_c:.2f}s)")
                assert_true(dmg_g > dmg_c, f"Giant bow deals higher damage than Common bow ({dmg_g} > {dmg_c})")
                assert_true(e_bm["slowTimer"] > 0, f"Magic bow applies slow ({e_bm['slowTimer']:.2f})")
                assert_true(dur_l < dur_c and 0 < dmg_l < dmg_c and shk_l > 0, f"Lightning bow fires faster with less damage & stun ({dur_l:.2f}s<{dur_c:.2f}s, dmg {dmg_l}<{dmg_c}, shk={shk_l:.2f})")

                await test_multi_hit_status("archer", "bow_vine", "vineTimer", "Vine bow stuns enemy with 3D vines after 3 hits")

                # 13. Verify Roguelike 3-Card Draft, Super Baixo graphics & Clear Straight Corridor across 6 layouts
                await eval_js("window.__GAME__.setClass('warrior'); window.__GAME__.openCards();")
                st_cards = await eval_js("window.__GAME__.getState()")
                assert_true(st_cards["screen"] == "cards" and len(st_cards["cards"]) == 3, "Roguelike reward presents 3 distinct cards")
                # Every card shows a rendered portrait and the numbers the combat code will really use
                art = await eval_js("""(async()=>{ for(let i=0;i<8;i++) await new Promise(requestAnimationFrame);
                  return [0,1,2].map(i=>{const c=document.querySelector('#card-'+i+' canvas'),d=c.getContext('2d').getImageData(0,0,560,560).data;let n=0;for(let k=0;k<d.length;k+=4)if(d[k]+d[k+1]+d[k+2]>150)n++;return n/313600})})()""")
                assert_true(all(0.03 < a < 0.9 for a in art), f"Each card has a rendered portrait {[round(a, 2) for a in art]}")
                assert_true(len(set(c["id"] for c in st_cards["cards"])) == 3 and st_cards["player"]["weaponId"] not in [c["id"] for c in st_cards["cards"]], "Cards never repeat nor offer the weapon in hand")
                relic = await eval_js("""(async()=>{ const G=__GAME__, p=G.actors()[0], out=[];
                  for(let n=0;n<40;n++){ G.openCards(); const i=G.getState().cards.findIndex(c=>c.kind==='relic'), id=G.getState().cards[i].id;
                    const txt=[...document.querySelectorAll('#card-'+i+' .c-big')].map(e=>+e.textContent.split('→')[1].trim().replace(',','.'));
                    const before=JSON.stringify([p.maxHp,p.maxSp,p.maxFlasks]); G.pickCard(i);
                    const w=p.weapon, real={hp:p.maxHp,atk:Math.round(w.dmg*p.dmgMul),spd:Math.round(10/G.getState().player.atkDur)/10,sp:p.maxSp,post:Math.round(w.post*p.postMul)}[id];
                    out.push([id, txt.length===0||txt.includes(real), p.flasks<=p.maxFlasks]); }
                  G.setClass('warrior'); return {ok:out.every(o=>o[1]), flasks:out.every(o=>o[2]), ids:[...new Set(out.map(o=>o[0]))].length}; })()""")
                assert_true(relic["ok"] and relic["ids"] == 5, f"All 5 relics give exactly what their card promised {relic}")
                assert_true(relic["flasks"], "Flasks never exceed the maximum")
                early = await eval_js("""(async()=>{ const G=__GAME__, key=c=>{for(const t of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(t,{code:c,key:c,bubbles:true}));};
                  G.openCards(); key('Space'); for(let i=0;i<4;i++) await new Promise(requestAnimationFrame); const a=G.getState().screen;
                  await new Promise(r=>setTimeout(r,900)); key('Digit2'); const id=G.getState().cards[1]; await new Promise(r=>setTimeout(r,900)); return [a,G.getState().screen,id.kind!=='wep'||G.getState().player.weaponId===id.id]; })()""")
                assert_true(early == ["cards", "play", True], f"A roll pressed as the cards arrive picks nothing; key 2 takes the second card {early}")
                await eval_js("window.__GAME__.setClass('warrior'); window.__GAME__.openCards(); window.__GAME__.pickCard(0)")
                assert_true(await eval_js("window.__GAME__.getState().screen") == "play", "Picking roguelike card equips reward & returns to play")

                await eval_js("window.__GAME__.setQuality(-1);")
                await wait_frames(4)
                assert_true(await eval_js("window.__GAME__.getState().lowGfx") is True, "Super Baixo quality mode activates cleanly")
                await eval_js("window.__GAME__.setQuality(2);")

                layouts = set()
                for _ in range(6):
                    st_rm = await eval_js("window.__GAME__.getState()")
                    layouts.add(st_rm["layoutType"])
                    for col in st_rm["colliders"]:
                        assert_true(abs(col["x"]) - col["r"] >= 1.9, f"Room {st_rm['roomIndex']} corridor clear (x={col['x']:.2f}, r={col['r']:.2f})")
                    await eval_js("window.__GAME__.advanceRoom()")
                assert_true(len(layouts) == 6, f"All 6 distinct procedural room layouts generated ({sorted(layouts)})")

                perf = st_r2["perf"]
                print(f"PERF (WebGL2, 640x360): avg={perf['avgMs']:.1f}ms, p99={perf['p99Ms']:.1f}ms, max={perf['maxMs']:.1f}ms")
    finally:
        proc.kill()
        proc.wait()
        shutil.rmtree(udd, ignore_errors=True)

    assert_true(len(errors) == 0, f"Zero JS/WebGL errors (found {len(errors)}: {errors})")
    print("ALL CONTROLS & GAMEPLAY TESTS PASSED!")


if __name__ == "__main__":
    asyncio.run(run())
