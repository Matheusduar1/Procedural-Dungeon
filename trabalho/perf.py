# trabalho/perf.py - Percurso roteirizado: tempo de GPU por timer query + tempo de quadro (media, p99, maximo)
# uso: python trabalho/perf.py [segundos] [largura] [altura] [qualidade]
import asyncio, base64, json, socket, subprocess, sys, tempfile, shutil, pathlib
import aiohttp

ROOT = pathlib.Path(__file__).resolve().parent.parent
SECS, W, H, Q = (float(sys.argv[1]) if len(sys.argv) > 1 else 60, int(sys.argv[2]) if len(sys.argv) > 2 else 2560,
                 int(sys.argv[3]) if len(sys.argv) > 3 else 1440, sys.argv[4] if len(sys.argv) > 4 else '2')
CHROME = r'C:\Program Files\Google\Chrome\Application\chrome.exe'

# Autopiloto: teclas reais, percorrendo salas, lutando, rolando e bloqueando
PILOT = """
(async () => {
  const G = __GAME__, key = (c, d) => window.dispatchEvent(new KeyboardEvent(d ? 'keydown' : 'keyup', { code: c, key: c, bubbles: true }));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const rooms = __ROOMS__, slice = __SECS__ * 1000 / rooms, load = [];
  G.start(42137); await wait(1500);
  // O primeiro toque liga o audio; no jogo isso acontece no clique do menu
  key('KeyF', true); key('KeyF', false); await wait(300); key('KeyF', true); key('KeyF', false); await wait(700);
  const ft = [], slow = []; let room = 0, rs = performance.now(), last = 0, on = true, skip = true;
  const tick = (t) => { if (last && !skip) { ft.push(t - last); if (t - last > 17.2) { const q = G.getState(); slow.push([+(t - last).toFixed(1), room, +((t - rs) / 1000).toFixed(2), q.player.state, q.enemy && q.enemy.state, q.screen].join(' ')); } } last = t; if (on) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  G.gfx.gpuReset();
  const gpu = [];
  for (let r = 0; r < rooms; r++) {
    if (r) { skip = true; const t0 = performance.now(); G.advanceRoom(); load.push(performance.now() - t0); await wait(700); }
    G.gfx.gpuReset(); await wait(50); room = r; rs = performance.now(); skip = false;
    const end = performance.now() + slice - (r ? 750 : 0);
    key('Tab', true); await wait(40); key('Tab', false);
    let k = 0;
    while (performance.now() < end) {
      const s = G.getState();
      if (s.screen !== 'play') G.openMenu('play');
      if (s.player.hp < 60) G.actors()[0].hp = 100;
      const mv = ['KeyW', 'KeyD', 'KeyA', 'KeyS'][k % 4], act = ['KeyJ', 'KeyJ', 'KeyK', 'Space', 'KeyL'][k % 5];
      key(mv, true); await wait(260); key(act, true); await wait(act === 'KeyL' ? 420 : 60); key(act, false); await wait(200); key(mv, false); k++;
    }
    skip = true;
    for (const g of G.gfx.gpuSamples()) gpu.push(g);
  }
  on = false;
  const st = (a) => { a = a.slice().sort((x, y) => x - y); const n = a.length; return { n, avg: +(a.reduce((x, y) => x + y, 0) / n).toFixed(2), p50: +a[n >> 1].toFixed(2), p99: +a[Math.min(n - 1, Math.floor(n * 0.99))].toFixed(2), max: +a[n - 1].toFixed(2), over16_7: a.filter((x) => x > 17.2).length }; };
  const gl = G.gfx.gl, e = gl.getExtension('WEBGL_debug_renderer_info');
  return JSON.stringify({ gpuName: gl.getParameter(e.UNMASKED_RENDERER_WEBGL), size: [...G.gfx.getSize()], gpuMs: gpu.length ? st(gpu) : null, frameMs: st(ft), slowFrames: slow, roomLoadMs: load.map((x) => +x.toFixed(0)), glError: gl.getError() });
})()
"""

async def main():
  s = socket.socket(); s.bind(('127.0.0.1', 0)); port = s.getsockname()[1]; s.close()
  udd = tempfile.mkdtemp(prefix='perf_')
  pr = subprocess.Popen([CHROME, '--headless=new', f'--remote-debugging-port={port}', f'--user-data-dir={udd}', '--no-first-run', '--ignore-gpu-blocklist',
                         '--use-angle=d3d11', '--force_high_performance_gpu', '--autoplay-policy=no-user-gesture-required', f'--window-size={W},{H}', 'about:blank'],
                        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
  try:
    async with aiohttp.ClientSession() as se:
      for _ in range(80):
        try:
          async with se.get(f'http://127.0.0.1:{port}/json/list') as r:
            tabs = await r.json()
            if tabs: break
        except Exception: pass
        await asyncio.sleep(0.1)
      async with se.ws_connect(next(t for t in tabs if t['type'] == 'page')['webSocketDebuggerUrl'], max_msg_size=1 << 28) as ws:
        n = 0; errs = []
        async def send(m, p=None):
          nonlocal n; n += 1; c = n
          await ws.send_json({'id': c, 'method': m, 'params': p or {}})
          while True:
            x = await ws.receive_json()
            if x.get('method') == 'Runtime.exceptionThrown': errs.append(json.dumps(x['params'])[:400])
            if x.get('id') == c: return x.get('result', x)
        js = lambda e: send('Runtime.evaluate', {'expression': e, 'returnByValue': True, 'awaitPromise': True})
        await send('Page.enable'); await send('Runtime.enable')
        await send('Emulation.setDeviceMetricsOverride', {'width': W, 'height': H, 'deviceScaleFactor': 1, 'mobile': False})
        await send('Page.navigate', {'url': (ROOT / 'index.html').as_uri()})
        for _ in range(200):
          if (await js('!!window.__GAME__')).get('result', {}).get('value') is True: break
          await asyncio.sleep(0.1)
        await js(f'__GAME__.setQuality({Q})')
        r = await js(PILOT.replace('__SECS__', str(SECS)).replace('__ROOMS__', '5'))
        print(json.dumps(json.loads(r['result']['value']), indent=1) if 'value' in r.get('result', {}) else r)
        print('JS errors:', len(errs), errs[:2])
  finally:
    pr.kill(); pr.wait(); shutil.rmtree(udd, ignore_errors=True)

asyncio.run(main())
