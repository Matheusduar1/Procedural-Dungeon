# source/build.py - Zero-dependency bundler & safe JS/GLSL/CSS/HTML minifier (< 100 KB single index.html)
import base64
import pathlib
import re
import sys
import zlib

ROOT_DIR = pathlib.Path(__file__).resolve().parent.parent
SRC_DIR = pathlib.Path(__file__).resolve().parent
JS_DIR = SRC_DIR / 'js'
TPL_PATH = SRC_DIR / 'template.html'
OUT_PATH = ROOT_DIR / 'index.html'

# Internal-only identifiers (NEVER collide with WebGL/DOM/Audio/Gamepad/window.__GAME__ APIs)
INTERNAL_MAP = [
  ['MAT_CREATURE', '_M5'], ['MAT_EMISSIVE', '_M4'], ['MAT_FOGWALL', '_M6'],
  ['MAT_FABRIC', '_M3'], ['MAT_STONE', '_M0'], ['MAT_METAL', '_M1'], ['MAT_WOOD', '_M2'],
  ['addHeaterShield', '_aHS'], ['addGothicArch', '_aGA'], ['addTaperBox', '_aTB'],
  ['addRotZBox', '_aRB'], ['addCylinder', '_aCY'], ['addSphere', '_aSP'],
  ['addLathe', '_aLA'], ['addOpenLathe', '_aOL'], ['addSword', '_aSW'], ['addChain', '_aCH'],
  ['addQuad', '_aQD'], ['addTri', '_aTR'], ['addBox', '_aBX'], ['pushVert', '_pV'],
  ['createMeshBuilder', '_cMB'], ['disposeMesh', '_dM'],
  ['m4Perspective', '_mP'], ['m4TransformPoint', '_mTP'], ['m4Translate', '_mT'],
  ['m4Identity', '_mI'], ['m4LookAt', '_mL'], ['m4Ortho', '_mO'],
  ['m4Scale', '_mS'], ['m4RotX', '_mX'], ['m4RotY', '_mY'], ['m4RotZ', '_mZ'],
  ['m4Create', '_mC'], ['m4Copy', '_mK'], ['m4Mul', '_mM'],
  ['submitMesh', '_sM'], ['pushQuadFx', '_pQ'], ['pushSprite', '_pS'],
  ['setCameraBasis', '_sCB'], ['spawnParticle', '_spP'], ['spawnBurst', '_spB'],
  ['resolveCollision', '_rC'], ['clampCamera', '_cC'],
  ['lightPosArr', '_lPA'], ['lightColArr', '_lCA'], ['actorsArr', '_aAA'], ['propArr', '_pAr'],
  ['drawCharacter', '_dCh'], ['createWarriorMeshes', '_cWM'], ['createProceduralEnemy', '_cPE'],
  ['generateDungeonRoom', '_gDR'], ['createAudioEngine', '_cAE'], ['createInputManager', '_cIM'],
  ['createRenderer', '_cRN'], ['createRng', '_cRG'], ['smoothstep', '_smS'],
  ['wrapAngle', '_wA'], ['lerpAngle', '_lA'], ['projectPoint', '_pPt'],
  ['drawShadowCast', '_dSC'], ['drawMeshes', '_dMs'], ['drawFlash', '_dFl'],
  ['drawMats', '_dMt'], ['drawTint', '_dTn'], ['drawCount', '_dCt'],
  ['fxVertCount', '_fVC'], ['fxData', '_fDt'],
  ['ENEMY_ARCHETYPES', '_EA'], ['ENEMY_EPITHETS', '_EE'], ['ENEMY_METALS', '_EM'],
  ['ENEMY_GLOWS', '_EG'], ['ENEMY_CLOTHS', '_EC'], ['ENEMY_NAMES', '_EN'],
  ['startPlayerAttack', '_sPA'], ['startPlayerRoll', '_sPR'], ['startPlayerHeal', '_sPH'],
  ['triggerParrySuccess', '_tPS'], ['resolveEnemyStrike', '_rES'], ['damageEnemy', '_dEn'],
  ['combatLightPos', '_cLP'], ['combatLightCol', '_cLC'], ['combatLight', '_cLt'],
  ['spRegenDelay', '_sRD'], ['blockStartTime', '_bST'], ['comboQueued', '_cQd'],
  ['comboWindow', '_cWn'], ['comboStep', '_cSt'], ['atkHitDone', '_aHD'],
  ['wepTipWorld', '_wTW'], ['wepBaseWorld', '_wBW'], ['stateTimer', '_sTm'],
  ['strafeTimer', '_stT'], ['strafeDir', '_stD'], ['walkPhase', '_wPh'],
  ['stepAccum', '_sAc'], ['hitFlash', '_hFl'], ['deadTimer', '_dTm'],
  ['displayHp', '_dHp'], ['displaySp', '_dSp'], ['maxPosture', '_mPs'],
  ['perfUpdateAccum', '_pUA'], ['frameSamples', '_fSm'], ['frameTimes', '_fTm'],
  ['calloutTimer', '_cOT'], ['fixedPose', '_fPs'], ['slashArc', '_sAr'],
  ['warriorMeshes', '_wMs'], ['applyFixedPose', '_aFP'], ['submitSlashRibbon', '_sSR'],
  ['handleMenuGamepad', '_hMG'], ['prevMenuScreen', '_pMS'], ['keyPressed', '_kP'],
  ['openScreen', '_oSc'], ['showCallout', '_sCo'], ['updateHud', '_uHd'],
  ['renderScene', '_rSc'], ['renderFrame', '_rFr'], ['stepSim', '_sSm'],
  ['loadRoom', '_lRm'], ['killEnemy', '_kEn'], ['playNoise', '_pNs'], ['playTone', '_pTn'],
  ['envObj', '_eO'], ['renderer', '_rn'], ['rArmPitch', '_rAP'], ['rArmRoll', '_rAR'],
  ['rForePitch', '_rFP'], ['lArmPitch', '_lAP'], ['lArmRoll', '_lAR'], ['lForePitch', '_lFP'],
  ['lLegPitch', '_lLP'], ['rLegPitch', '_rLP'], ['bodyPitch', '_bP'], ['bodyYawOff', '_bYO'],
  ['bodyRoll', '_bR'], ['headPitch', '_hP'], ['wepPitch', '_wPt'], ['wepRoll', '_wRl'],
  ['accentCol', '_aCl'], ['metalCol', '_mCl'], ['darkMetal', '_dMl'], ['darkSteel', '_dSt'],
  ['clothCol', '_cCl'], ['glowCol', '_gCl'], ['offhandMesh', '_oMs'],
  ['ceilingMesh', '_cMg'], ['staticMesh', '_sMg'], ['doorMesh', '_dMg'], ['sealMesh', '_slM'],
  ['lightShafts', '_lSh'], ['addWallTorch', '_aWT'], ['addBrazier', '_aBZ'], ['addPillar', '_aPL'],
  ['gamepadConnected', '_gpC'], ['gamepadName', '_gpN'], ['pointerLocked', '_pLk'],
  ['lastInputMode', '_lIM'], ['stickNavCooldown', '_sNC'], ['applyDeadzone', '_aDZ'],
  ['parryPressed', '_pPr'], ['blockPressed', '_bPr'], ['lockToggle', '_lTg'],
  ['damagePulse', '_dPl'], ['bloomStrength', '_bSt'], ['qualityScale', '_qSc'],
  ['createShadowFbo', '_cSF'], ['makeColorTex', '_mCT'], ['shadowSize', '_shS'],
  ['shadowFbo', '_shF'], ['shadowTex', '_shT'], ['sceneFbo', '_scF'], ['sceneTex', '_scT'],
  ['sceneDepth', '_scD'], ['bloomFboA', '_bFA'], ['bloomTexA', '_bTA'],
  ['bloomFboB', '_bFB'], ['bloomTexB', '_bTB'], ['progShadow', '_pSh'],
  ['progMain', '_pMn'], ['progFx', '_pFx'], ['progBloomExt', '_pBE'],
  ['progBloomBlur', '_pBB'], ['progComp', '_pCp'], ['matLightProj', '_mLP'],
  ['matLightView', '_mLV'], ['matLightVP', '_mLVP'], ['matProj', '_mPr'],
  ['matView', '_mVw'], ['matVP', '_mVP'], ['emptyVao', '_eVa'], ['fxVao', '_fVa'], ['fxVbo', '_fVb'],
  ['camCurX', '_cX'], ['camCurY', '_cY'], ['camCurZ', '_cZ'],
  ['camLookX', '_lX'], ['camLookY', '_lY'], ['camLookZ', '_lZ'],
  ['camYaw', '_cYw'], ['camPitch', '_cPt'], ['moveAmp', '_mAm'],
  ['MAX_DRAWS', '_MD'], ['MAX_FX_VERTS', '_MF'], ['MSTACK_MAX', '_MM'], ['MSTACK', '_MS'],
  ['mstackTop', '_mTp'], ['msReset', '_msR'], ['msPush', '_msP'], ['msPop', '_msO'],
  ['pActive', '_pA'], ['pLife', '_pL'], ['pMaxLife', '_pML'], ['pSize', '_pSz'],
  ['pAlpha', '_pAl'], ['pGrav', '_pGv'], ['pCursor', '_pCr'], ['fxRng', '_fRg'],
  ['VS_SHADOW', '_VS0'], ['FS_SHADOW', '_FS0'], ['VS_MAIN', '_VS1'], ['FS_MAIN', '_FS1'],
  ['VS_FX', '_VS2'], ['FS_FX', '_FS2'], ['VS_POST', '_VS3'],
  ['FS_BLOOM_EXTRACT', '_FS3'], ['FS_BLOOM_BLUR', '_FS4'], ['FS_COMPOSITE', '_FS5'],
  ['BIOMES', '_BM'], ['DEG2RAD', '_D2R'], ['clamp', '_cl'],
  ['createHeroMeshes', '_cHM'], ['addVineCoil', '_aVC'], ['addIcePrison', '_aIP'],
  ['spawnPlayerProjectile', '_sPP'], ['pendingCardDraft', '_pCD'], ['applyPlayerClass', '_aPC'],
  ['rollRoomCards', '_rRC'], ['openCardDraft', '_oCD'], ['forceBlockTimer', '_fBT'],
  ['frostStacks', '_frS'], ['vineStacks', '_vnS'], ['atkSpdMul', '_aSM'],
  ['makeDepthTex', '_mDT'], ['addRibArc', '_aRA'], ['addCandleCluster', '_aCC'],
  ['colOffsets', '_cOf'], ['darkIron', '_dIr'], ['waxCol', '_wCl'],
  ['candles', '_cnd'], ['lowGfxFx', '_lGF'], ['addTubeSeg', '_aTS'],
  ['addBowString', '_aBS'], ['bowStrIdle', '_bSI'], ['bowStrDrawn', '_bSD'],
  ['nockedArrow', '_nAr'], ['bowSpan', '_bSp'], ['darkLeather', '_dLt'],
  ['parchment', '_prc'], ['addSpire', '_aSr'], ['rivetCol', '_rCl'],
  ['cardIcon', '_cIc'], ['bowDrawK', '_bDK'], ['rArmYaw', '_rAY'],
  ['lArmYaw', '_lAY'], ['isBow', '_iBw'], ['jointCol', '_jCl'], ['jointMat', '_jMt'],
]

ALIAS_HEADER = (
  'const _S=Math.sin,_C=Math.cos,_A=Math.abs,_N=Math.min,_X=Math.max,'
  '_H=Math.hypot,_T=Math.atan2,_F=Math.floor,_R=Math.round,_Q=Math.sqrt,'
  '_P=Math.pow,_F3=Float32Array,_U8=Uint8Array;'
)
BUILTIN_MAP = {
  'Math.sin': '_S', 'Math.cos': '_C', 'Math.abs': '_A', 'Math.min': '_N',
  'Math.max': '_X', 'Math.hypot': '_H', 'Math.atan2': '_T', 'Math.floor': '_F',
  'Math.round': '_R', 'Math.sqrt': '_Q', 'Math.pow': '_P',
  'Float32Array': '_F3', 'Uint8Array': '_U8',
}

GLSL_MAP = [
  ['vShadowPos', 'vS'], ['vWNorm', 'vN'], ['vWPos', 'vP'], ['vCol', 'vC'], ['vMat', 'vM'],
  ['sampleShadow', 'sS'], ['bumpNormal', 'bN'], ['evalPBR', 'eP'], ['vnoise', 'vN0'],
  ['hash31', 'h3'], ['puddleMask', 'pM'], ['floorGrime', 'fG'], ['cornerAO', 'cA'],
  ['wallDist', 'wD'], ['isFloor', 'iF'], ['tonemap', 'tM'], ['lockedFog', 'lF'], ['openFog', 'oF'],
  ['ignNoise', 'iN'], ['linDepth', 'lD'], ['calcSSAO', 'cO'], ['stoneFade', 'sF'],
  ['mossNoise', 'mN'], ['mossMask', 'mM'], ['waterAmt', 'wA'], ['detailFade', 'dF'],
  ['brushCoord', 'bC'], ['edgeWear', 'eW'], ['edgeChip', 'eC'], ['tileTint', 'tT'],
  ['crossWeave', 'cW'], ['aspectRad', 'aR'], ['distFade', 'dT'],
  ['crackZone', 'ckZ'], ['geomRough', 'gmR'], ['specAtten', 'spA'],
  ['sootPatch', 'stP'], ['oxMask', 'oxM'], ['bEdge', 'bdE'],
]


def is_word(c: str) -> bool:
  return c.isalnum() or c in ('_', '$')


def compact_glsl(tpl: str) -> str:
  lines = tpl.split('\n')
  first = lines[0].strip()
  kept = []
  for l in lines[1:]:
    idx = l.find('//')
    s = (l[:idx] if idx >= 0 else l).strip()
    if s:
      kept.append(s)
  body = ' '.join(kept)
  for k, v in GLSL_MAP:
    body = re.sub(r'\b' + re.escape(k) + r'\b', v, body)
  body = re.sub(r'\s*([=+\-*/<>!&|?:,;{}()[\]])\s*', r'\1', body)
  body = re.sub(r'\s+', ' ', body).strip()
  return first + '\n' + body


def minify_js(code: str) -> str:
  pass1 = []
  i = 0
  n = len(code)
  while i < n:
    ch = code[i]
    nxt = code[i + 1] if i + 1 < n else ''
    if ch == '/' and nxt == '/':
      i += 2
      while i < n and code[i] != '\n':
        i += 1
      continue
    if ch == '/' and nxt == '*':
      i += 2
      while i + 1 < n and not (code[i] == '*' and code[i + 1] == '/'):
        i += 1
      i += 2
      continue
    if ch in ("'", '"'):
      q = ch
      pass1.append(ch)
      i += 1
      while i < n:
        c = code[i]
        pass1.append(c)
        i += 1
        if c == '\\' and i < n:
          pass1.append(code[i])
          i += 1
          continue
        if c == q:
          break
      continue
    if ch == '`':
      pass1.append('`')
      i += 1
      tpl_chars = []
      while i < n:
        c = code[i]
        if c == '\\' and i + 1 < n:
          tpl_chars.append(c)
          tpl_chars.append(code[i + 1])
          i += 2
          continue
        if c == '`':
          i += 1
          break
        tpl_chars.append(c)
        i += 1
      tpl = ''.join(tpl_chars)
      pass1.append((compact_glsl(tpl) if '#version 300 es' in tpl else tpl) + '`')
      continue
    pass1.append(ch)
    i += 1

  pass1_str = '\n'.join(
    l.strip() for l in ''.join(pass1).split('\n')
    if l.strip() and l.strip() != "'use strict';"
  )

  id_lookup = dict(INTERNAL_MAP)
  out = []
  i = 0
  n = len(pass1_str)
  while i < n:
    ch = pass1_str[i]
    if ch in ("'", '"', '`'):
      q = ch
      out.append(ch)
      i += 1
      while i < n:
        c = pass1_str[i]
        if c == '\\' and i + 1 < n:
          out.append(c)
          out.append(pass1_str[i + 1])
          i += 2
          continue
        if q == '`' and c == '$' and i + 1 < n and pass1_str[i + 1] == '{':
          out.append('${')
          i += 2
          depth = 1
          expr_chars = []
          while i < n and depth > 0:
            if pass1_str[i] == '{':
              depth += 1
            elif pass1_str[i] == '}':
              depth -= 1
              if depth == 0:
                i += 1
                break
            expr_chars.append(pass1_str[i])
            i += 1
          expr = ''.join(expr_chars)
          expr = re.sub(r'\b[A-Za-z_][A-Za-z0-9_]*\b', lambda m: id_lookup.get(m.group(0), m.group(0)), expr)
          out.append(expr + '}')
          continue
        out.append(c)
        i += 1
        if c == q:
          break
      continue
    if is_word(ch):
      j = i + 1
      while j < n and is_word(pass1_str[j]):
        j += 1
      if pass1_str[i:j] == 'Math' and j < n and pass1_str[j] == '.':
        k = j + 1
        while k < n and is_word(pass1_str[k]):
          k += 1
        full = pass1_str[i:k]
        if full in BUILTIN_MAP:
          out.append(BUILTIN_MAP[full])
          i = k
          continue
      word = pass1_str[i:j]
      prev_ch = out[-1][-1] if out and out[-1] else ''
      rep = (BUILTIN_MAP.get(word) if prev_ch != '.' else None) or id_lookup.get(word) or word
      out.append(rep)
      i = j
      continue
    if ch in (' ', '\t'):
      while i < n and pass1_str[i] in (' ', '\t'):
        i += 1
      prev = out[-1][-1] if out and out[-1] else ''
      nxt = pass1_str[i] if i < n else ''
      if nxt == '\n':
        continue
      if ((is_word(prev) and is_word(nxt))
          or (prev == '+' and nxt == '+')
          or (prev == '-' and nxt == '-')
          or (prev == '/' and nxt == '/')):
        out.append(' ')
      continue
    out.append(ch)
    i += 1

  res = re.sub(r'([;{},])\n', r'\1', ''.join(out))
  return "'use strict';" + ALIAS_HEADER + res


def compact_html(html: str) -> str:
  h = re.sub(r'<!--[\s\S]*?-->', '', html)

  def min_css(m):
    css = m.group(1)
    css = re.sub(r'/\*[\s\S]*?\*/', '', css)
    css = re.sub(r'\s+', ' ', css)
    css = re.sub(r'\s*([{}:;,>+~])\s*', r'\1', css)
    css = css.replace(';}', '}').strip()
    return f'<style>{css}</style>'

  h = re.sub(r'<style>([\s\S]*?)</style>', min_css, h, count=1)
  return re.sub(r'>\s+<', '><', h).strip()


def main():
  files = sorted(f for f in JS_DIR.iterdir() if f.suffix == '.js')
  raw_js = ''.join('\n' + f.read_text(encoding='utf-8') for f in files)
  js_min = minify_js(raw_js)

  tpl = compact_html(TPL_PATH.read_text(encoding='utf-8'))
  css_m = re.search(r'<style>([\s\S]*?)</style>', tpl)
  body_m = re.search(r'<body>([\s\S]*?)<script>\s*/\*__BUNDLE_JS__\*/\s*</script></body>', tpl)
  if css_m and body_m:
    payload = css_m.group(1) + '\x1f' + body_m.group(1) + '\x1f' + js_min
    co = zlib.compressobj(level=9, method=zlib.DEFLATED, wbits=-15)
    deflated_raw = co.compress(payload.encode('utf-8')) + co.flush()
    deflated_b64 = base64.b64encode(deflated_raw).decode('ascii')
    head_clean = re.sub(r'<style>[\s\S]*?</style>', '', tpl[:tpl.index('<body>')])
    final_html = (
      head_clean
      + '<body style="margin:0;background:#050609"><script>'
      + "(async()=>{const b=Uint8Array.from(atob('" + deflated_b64 + "'),c=>c.charCodeAt(0)),"
      + "t=(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text()).split('\\x1f'),"
      + "s=document.createElement('style'),e=document.createElement('script');"
      + "s.textContent=t[0];document.head.appendChild(s);document.body.innerHTML=t[1];"
      + "e.textContent=t[2];document.body.appendChild(e)})();"
      + '</script></body></html>'
    )
  else:
    co = zlib.compressobj(level=9, method=zlib.DEFLATED, wbits=-15)
    deflated_raw = co.compress(js_min.encode('utf-8')) + co.flush()
    deflated_b64 = base64.b64encode(deflated_raw).decode('ascii')
    loader = (
      "(async()=>{const b=Uint8Array.from(atob('" + deflated_b64 + "'),c=>c.charCodeAt(0)),"
      "s=new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))),"
      "e=document.createElement('script');e.textContent=await s.text();document.body.appendChild(e)})();"
    )
    final_html = tpl.replace('/*__BUNDLE_JS__*/', loader, 1)

  OUT_PATH.write_text(final_html, encoding='utf-8')
  total_bytes = len(final_html.encode('utf-8'))
  plain_bytes = len(tpl.replace('/*__BUNDLE_JS__*/', js_min, 1).encode('utf-8'))
  print(f'Built {OUT_PATH}')
  print(f'Modules ({len(files)}): {", ".join(f.name for f in files)}')
  print(f'Plain minified HTML: {plain_bytes} bytes ({plain_bytes / 1024:.2f} KB)')
  print(f'Final single-file index.html size: {total_bytes} bytes ({total_bytes / 1024:.2f} KB)')
  if total_bytes >= 128000:
    print('ERROR: Exceeds 125 KB ceiling!')
    sys.exit(1)
  if total_bytes >= 102400:
    print(f'NOTE: Realism bundle above 100 KB target ({total_bytes / 1024:.2f} KB <= 125 KB ceiling).')
  else:
    print('SIZE GATE PASSED: Under 100 KB!')


if __name__ == '__main__':
  main()
