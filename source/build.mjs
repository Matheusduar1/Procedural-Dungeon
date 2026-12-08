// source/build.mjs - Zero-dependency bundler & safe JS/GLSL/CSS/HTML minifier (< 100 KB single index.html)
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const jsDir = path.join(__dirname, 'js');
const tplPath = path.join(__dirname, 'template.html');
const outPath = path.join(rootDir, 'index.html');

// Internal-only identifiers (NEVER collide with WebGL/DOM/Audio/Gamepad/window.__GAME__ APIs)
const INTERNAL_MAP = [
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
  ['lArmYaw', '_lAY'], ['isBow', '_iBw'], ['jointCol', '_jCl'], ['jointMat', '_jMt']
];

// Global Math & TypedArray aliases prepended cleanly (zero allocation, faster & much smaller!)
const ALIAS_HEADER = 'const _S=Math.sin,_C=Math.cos,_A=Math.abs,_N=Math.min,_X=Math.max,_H=Math.hypot,_T=Math.atan2,_F=Math.floor,_R=Math.round,_Q=Math.sqrt,_P=Math.pow,_F3=Float32Array,_U8=Uint8Array;';
const BUILTIN_MAP = [
  ['Math.sin', '_S'], ['Math.cos', '_C'], ['Math.abs', '_A'], ['Math.min', '_N'],
  ['Math.max', '_X'], ['Math.hypot', '_H'], ['Math.atan2', '_T'], ['Math.floor', '_F'],
  ['Math.round', '_R'], ['Math.sqrt', '_Q'], ['Math.pow', '_P'],
  ['Float32Array', '_F3'], ['Uint8Array', '_U8']
];

const GLSL_MAP = [
  ['vShadowPos', 'vS'], ['vWNorm', 'vN'], ['vWPos', 'vP'], ['vCol', 'vC'], ['vMat', 'vM'],
  ['sampleShadow', 'sS'], ['bumpNormal', 'bN'], ['evalPBR', 'eP'], ['vnoise', 'vN0'],
  ['hash31', 'h3'], ['puddleMask', 'pM'], ['floorGrime', 'fG'], ['cornerAO', 'cA'],
  ['wallDist', 'wD'], ['isFloor', 'iF'], ['tonemap', 'tM'], ['lockedFog', 'lF'], ['openFog', 'oF'],
  ['ignNoise', 'iN'], ['linDepth', 'lD'], ['calcSSAO', 'cO'], ['stoneFade', 'sF'],
  ['mossNoise', 'mN'], ['mossMask', 'mM'], ['waterAmt', 'wA'], ['detailFade', 'dF'],
  ['brushCoord', 'bC'], ['edgeWear', 'eW'], ['edgeChip', 'eC'], ['tileTint', 'tT'],
  ['crossWeave', 'cW'], ['aspectRad', 'aR'], ['distFade', 'dT'],
  ['crackZone', 'ckZ'], ['geomRough', 'gmR'], ['specAtten', 'spA'],
  ['sootPatch', 'stP'], ['oxMask', 'oxM'], ['bEdge', 'bdE']
];

const isWord = (c) => /[A-Za-z0-9_$]/.test(c);

function compactGlsl(tpl) {
  const lines = tpl.split('\n');
  const first = lines[0].trim();
  let body = lines.slice(1)
    .map((l) => { const idx = l.indexOf('//'); return (idx >= 0 ? l.slice(0, idx) : l).trim(); })
    .filter(Boolean)
    .join(' ');
  for (const [k, v] of GLSL_MAP) body = body.replace(new RegExp('\\b' + k + '\\b', 'g'), v);
  body = body.replace(/\s*([=+\-*/<>!&|?:,;{}()[\]])\s*/g, '$1').replace(/\s+/g, ' ').trim();
  return first + '\n' + body;
}

function minifyJs(code) {
  // Pass 1: strip comments & compact GLSL inside template literals
  let pass1 = '';
  let i = 0, n = code.length;
  while (i < n) {
    const ch = code[i], next = code[i + 1];
    if (ch === '/' && next === '/') {
      i += 2; while (i < n && code[i] !== '\n') i++; continue;
    }
    if (ch === '/' && next === '*') {
      i += 2; while (i < n && !(code[i] === '*' && code[i + 1] === '/')) i++; i += 2; continue;
    }
    if (ch === "'" || ch === '"') {
      const q = ch; pass1 += ch; i++;
      while (i < n) {
        const c = code[i]; pass1 += c; i++;
        if (c === '\\' && i < n) { pass1 += code[i]; i++; continue; }
        if (c === q) break;
      }
      continue;
    }
    if (ch === '`') {
      pass1 += '`'; i++;
      let tpl = '';
      while (i < n) {
        const c = code[i];
        if (c === '\\' && i + 1 < n) { tpl += c + code[i + 1]; i += 2; continue; }
        if (c === '`') { i++; break; }
        tpl += c; i++;
      }
      pass1 += (tpl.includes('#version 300 es') ? compactGlsl(tpl) : tpl) + '`';
      continue;
    }
    pass1 += ch; i++;
  }

  pass1 = pass1.split('\n').map((l) => l.trim()).filter((l) => l && l !== "'use strict';").join('\n');

  const idLookup = new Map(INTERNAL_MAP);
  const builtinLookup = new Map(BUILTIN_MAP);
  let out = '';
  i = 0; n = pass1.length;
  while (i < n) {
    const ch = pass1[i];
    if (ch === "'" || ch === '"' || ch === '`') {
      const q = ch; out += ch; i++;
      while (i < n) {
        const c = pass1[i];
        if (c === '\\' && i + 1 < n) { out += c + pass1[i + 1]; i += 2; continue; }
        if (q === '`' && c === '$' && pass1[i + 1] === '{') {
          out += '${'; i += 2;
          let depth = 1, expr = '';
          while (i < n && depth > 0) {
            if (pass1[i] === '{') depth++;
            else if (pass1[i] === '}') { depth--; if (depth === 0) { i++; break; } }
            expr += pass1[i++];
          }
          out += expr.replace(/\b[A-Za-z_][A-Za-z0-9_]*\b/g, (w) => idLookup.get(w) || w) + '}';
          continue;
        }
        out += c; i++;
        if (c === q) break;
      }
      continue;
    }
    if (isWord(ch)) {
      let j = i + 1;
      while (j < n && isWord(pass1[j])) j++;
      // Check dotted Math.xxx built-in calls
      if (pass1.slice(i, j) === 'Math' && pass1[j] === '.') {
        let k = j + 1;
        while (k < n && isWord(pass1[k])) k++;
        const full = pass1.slice(i, k);
        if (builtinLookup.has(full)) {
          out += builtinLookup.get(full);
          i = k;
          continue;
        }
      }
      const word = pass1.slice(i, j);
      const prevCh = out[out.length - 1] || '';
      // Avoid replacing property names on Math/gl/DOM unless in our safe INTERNAL_MAP
      out += (prevCh !== '.' && builtinLookup.get(word)) || idLookup.get(word) || word;
      i = j;
      continue;
    }
    if (ch === ' ' || ch === '\t') {
      while (i < n && (pass1[i] === ' ' || pass1[i] === '\t')) i++;
      const prev = out[out.length - 1] || '';
      const next = pass1[i] || '';
      if (next === '\n') continue;
      if ((isWord(prev) && isWord(next)) || (prev === '+' && next === '+') || (prev === '-' && next === '-') || (prev === '/' && next === '/')) {
        out += ' ';
      }
      continue;
    }
    out += ch; i++;
  }
  out = out.replace(/([;{},])\n/g, '$1');
  return "'use strict';" + ALIAS_HEADER + out;
}

function compactHtml(html) {
  let h = html.replace(/<!--[\s\S]*?-->/g, '');
  h = h.replace(/<style>([\s\S]*?)<\/style>/, (_, css) => {
    const min = css
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\s+/g, ' ')
      .replace(/\s*([{}:;,>+~])\s*/g, '$1')
      .replace(/;}/g, '}')
      .trim();
    return `<style>${min}</style>`;
  });
  return h.replace(/>\s+</g, '><').trim();
}

const files = fs.readdirSync(jsDir).filter((f) => f.endsWith('.js')).sort();
let rawJs = '';
for (const f of files) rawJs += '\n' + fs.readFileSync(path.join(jsDir, f), 'utf8');

const jsMin = minifyJs(rawJs);
new Function(jsMin);

const tpl = compactHtml(fs.readFileSync(tplPath, 'utf8'));
// Pack minified CSS + body HTML + JS via standard deflate-raw + native browser DecompressionStream (works offline on file://, zero deps, no eval!)
const cssM = tpl.match(/<style>([\s\S]*?)<\/style>/);
const bodyM = tpl.match(/<body>([\s\S]*?)<script>\s*\/\*__BUNDLE_JS__\*\/\s*<\/script><\/body>/);
let finalHtml;
if (cssM && bodyM) {
  const payload = `${cssM[1]}\x1f${bodyM[1]}\x1f${jsMin}`;
  const deflatedB64 = zlib.deflateRawSync(Buffer.from(payload, 'utf8'), { level: 9 }).toString('base64');
  const headClean = tpl.slice(0, tpl.indexOf('<body>')).replace(/<style>[\s\S]*?<\/style>/, '');
  finalHtml = `${headClean}<body style="margin:0;background:#050609"><script>(async()=>{const b=Uint8Array.from(atob('${deflatedB64}'),c=>c.charCodeAt(0)),t=(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text()).split('\\x1f'),s=document.createElement('style'),e=document.createElement('script');s.textContent=t[0];document.head.appendChild(s);document.body.innerHTML=t[1];e.textContent=t[2];document.body.appendChild(e)})();</script></body></html>`;
} else {
  const deflatedB64 = zlib.deflateRawSync(Buffer.from(jsMin, 'utf8'), { level: 9 }).toString('base64');
  const loader = `(async()=>{const b=Uint8Array.from(atob('${deflatedB64}'),c=>c.charCodeAt(0)),s=new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))),e=document.createElement('script');e.textContent=await s.text();document.body.appendChild(e)})();`;
  finalHtml = tpl.replace('/*__BUNDLE_JS__*/', () => loader);
}

fs.writeFileSync(outPath, finalHtml, 'utf8');
const bytes = Buffer.byteLength(finalHtml, 'utf8');
const plainBytes = Buffer.byteLength(tpl.replace('/*__BUNDLE_JS__*/', () => jsMin), 'utf8');
console.log(`Built ${outPath}`);
console.log(`Modules (${files.length}): ${files.join(', ')}`);
console.log(`Plain minified HTML: ${plainBytes} bytes (${(plainBytes / 1024).toFixed(2)} KB)`);
console.log(`Final single-file index.html size: ${bytes} bytes (${(bytes / 1024).toFixed(2)} KB)`);
if (bytes >= 102400) console.warn('WARNING: Exceeds 100 KB target!');
else console.log('SIZE GATE PASSED: Under 100 KB!');
