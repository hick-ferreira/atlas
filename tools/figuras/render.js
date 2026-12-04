/* Renderizador de figuras do atlas a partir dos modelos 3D do projeto (sem IA de imagem).
   Posiciona tronco, cabeça e braços (por direções ou cinemática inversa), deforma os músculos junto, destaca os alvos e desenha setas.
   Uso: window.pronto (Promise) e window.render(spec) -> dataURL PNG. O driver é tools/figuras/gerar.mjs.
   Eixos do mundo: x+ = esquerda do homem (direita da imagem na vista de frente), y+ = cima, z+ = frente do homem. */
import * as THREE from "three";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {DRACOLoader} from "three/addons/loaders/DRACOLoader.js";

const BASE = "../../modelos/";
const DRACO = "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/gltf/";
const V3 = (a) => new THREE.Vector3(...a);
const rad = THREE.MathUtils.degToRad;

const loader = new GLTFLoader();
const dr = new DRACOLoader(); dr.setDecoderPath(DRACO); loader.setDRACOLoader(dr);
const carrega = (u) => new Promise((ok, no) => loader.load(u, ok, undefined, no));

const scene = new THREE.Scene();
const renderer = new THREE.WebGLRenderer({antialias: true, preserveDrawingBuffer: true});
renderer.setPixelRatio(1); renderer.localClippingEnabled = true;
const corte = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
scene.add(new THREE.HemisphereLight(0xffffff, 0xb9a98c, 1.55));
const sol = new THREE.DirectionalLight(0xffffff, 1.1); sol.position.set(0.4, 0.8, 1.2); scene.add(sol);
const apoios = new THREE.Group(); scene.add(apoios);

/* ---------- carga: malhas assadas em coordenadas do mundo, agrupadas pelo nome Z-Anatomy ---------- */
const REGIOES_FORA = new Set(["coxa", "perna", "pe", "quadril_gluteos", "pelve"]);
const regiaoMusc = {};
const entradas = new Map(); // nome -> {nome, tipo, lado, seg, malhas:[{mesh, base, w}]}
function coleta(gltf, tipo) {
  gltf.scene.updateMatrixWorld(true);
  const nomeDe = (n) => { for (let p = n; p; p = p.parent) if (p.userData && p.userData.name) return p.userData.name; return null; };
  gltf.scene.traverse((m) => {
    if (!m.isMesh) return;
    const nome = nomeDe(m); if (!nome) return;
    let e = entradas.get(nome);
    if (!e) { e = {nome, tipo, lado: nome.endsWith(".r") ? "r" : nome.endsWith(".l") ? "l" : null, malhas: []}; entradas.set(nome, e); }
    const g = m.geometry.clone(); g.applyMatrix4(m.matrixWorld);
    const mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({color: 0xffffff, side: THREE.DoubleSide}));
    e.malhas.push({mesh, base: Float32Array.from(g.attributes.position.array), w: null});
    scene.add(mesh);
  });
}

/* ---------- segmentos rígidos ---------- */
const SEG = ["fixo", "tronco", "cabeca", "omop_r", "omop_l", "umero_r", "ante_r", "umero_l", "ante_l"];
const I = Object.fromEntries(SEG.map((s, i) => [s, i]));
const CRANIO = /^(Cranium|Mandible|Hyoid|Atlas|Axis|Vertebra C|Frontal|Occipital|Parietal|Temporal|Sphenoid|Ethmoid|Maxilla|Nasal|Zygomatic|Lacrimal|Palatine|Vomer|Inferior nasal|Sinus|Tooth|Incisor|Canine|Premolar|Molar)/i;
const ANTE = (s) => new RegExp(`^(Radius|Ulna)\\.${s}$| of hand\\.${s}$|metacarpal bone\\.${s}$|^(Capitate|Hamate|Lunate|Pisiform|Scaphoid|Trapezium|Trapezoid|Triquetrum).*\\.${s}$`);
function segDe(nome) {
  for (const s of ["r", "l"]) {
    if (nome === `Humerus.${s}`) return I["umero_" + s];
    if (ANTE(s).test(nome)) return I["ante_" + s];
  }
  if (/^(Scapula|Clavicle)\.[rl]$/.test(nome)) return I["omop_" + nome.slice(-1)];
  if (CRANIO.test(nome)) return I.cabeca;
  if (/^(Scapula|Clavicle)\.|^Manubrium|^Body of sternum|^Xiphoid|^Costal|^Rib|^Vertebra [TL]|cartilage/i.test(nome)) return I.tronco;
  return I.fixo;
}

const verts = (es) => { const out = []; es.forEach((e) => e.malhas.forEach(({base}) => { for (let i = 0; i < base.length; i += 3) out.push(new THREE.Vector3(base[i], base[i + 1], base[i + 2])); })); return out; };
const centro = (vs) => vs.reduce((a, v) => a.add(v), new THREE.Vector3()).multiplyScalar(1 / Math.max(1, vs.length));
const amostra = (vs, n) => { const p = Math.max(1, Math.floor(vs.length / n)); return vs.filter((_, i) => i % p === 0); };

const rig = {};
function montaRig() {
  const todas = [...entradas.values()];
  todas.forEach((e) => { e.seg = e.tipo === "osso" ? segDe(e.nome) : null; });
  rig.amostras = SEG.map((_, i) => amostra(verts(todas.filter((e) => e.tipo === "osso" && e.seg === i)), 700));
  for (const lado of ["r", "l"]) {
    const vu = verts(todas.filter((e) => e.nome === `Humerus.${lado}`));
    const va = verts(todas.filter((e) => e.tipo === "osso" && e.seg === I["ante_" + lado] && /^(Radius|Ulna)/.test(e.nome)));
    const yM = Math.max(...vu.map((v) => v.y)), ym = Math.min(...vu.map((v) => v.y)), L = yM - ym;
    const S = centro(vu.filter((v) => v.y > yM - 0.07 * L)), E = centro(vu.filter((v) => v.y < ym + 0.07 * L));
    const yaM = Math.min(...va.map((v) => v.y)), yaX = Math.max(...va.map((v) => v.y)), L2 = yaX - yaM;
    const W = centro(va.filter((v) => v.y < yaM + 0.05 * L2));
    const cl = verts(entradas.has("Clavicle." + lado) ? [entradas.get("Clavicle." + lado)] : []);
    const xm = Math.min(...cl.map((v) => Math.abs(v.x)));
    const SC = cl.length ? centro(cl.filter((v) => Math.abs(v.x) < xm + 0.015)) : new THREE.Vector3(lado === "r" ? -0.02 : 0.02, S.y + 0.02, 0.02);
    rig[lado] = {S, E, W, SC, L1: S.distanceTo(E), L2: E.distanceTo(W)};
  }
  const c7 = verts(entradas.has("Vertebra C7") ? [entradas.get("Vertebra C7")] : []);
  rig.pescoco = c7.length ? centro(c7) : new THREE.Vector3(0, rig.r.S.y + 0.03, -0.02);
  const l5 = verts(entradas.has("Vertebra L5") ? [entradas.get("Vertebra L5")] : []);
  rig.pelve = l5.length ? centro(l5) : new THREE.Vector3(0, rig.r.S.y - 0.5, -0.03);
  rig.yMin = rig.r.S.y - 0.62;
}

/* pesos de cada vértice dos músculos por proximidade dos ossos de cada segmento (uma vez só) */
function calculaPesos() {
  if (rig.pesos) return; rig.pesos = true;
  const A = rig.amostras.map((pts) => { const a = new Float32Array(pts.length * 3); pts.forEach((p, i) => a.set([p.x, p.y, p.z], i * 3)); return a; });
  entradas.forEach((e) => {
    if (e.tipo !== "musculo") return;
    e.malhas.forEach((mm) => {
      const b = mm.base, n = b.length / 3, w = new Float32Array(n * SEG.length);
      let yMax = -1e9; for (let i = 1; i < b.length; i += 3) if (b[i] > yMax) yMax = b[i];
      if (yMax < rig.yMin) { mm.w = null; return; }
      for (let v = 0; v < n; v++) {
        const x = b[v * 3], y = b[v * 3 + 1], z = b[v * 3 + 2];
        let soma = 0;
        for (let s = 0; s < SEG.length; s++) {
          const pts = A[s]; let m = 1e9;
          for (let k = 0; k < pts.length; k += 3) { const d = (x - pts[k]) ** 2 + (y - pts[k + 1]) ** 2 + (z - pts[k + 2]) ** 2; if (d < m) m = d; }
          const q = (Math.sqrt(m) + 0.004) ** -4; w[v * SEG.length + s] = q; soma += q;
        }
        for (let s = 0; s < SEG.length; s++) w[v * SEG.length + s] /= soma;
        const f = Math.min(1, Math.max(0, (y - (rig.pelve.y - 0.18)) / 0.18)), mv = w[v * SEG.length + I.tronco] * (1 - f);
        w[v * SEG.length + I.tronco] -= mv; w[v * SEG.length + I.fixo] += mv;
      }
      mm.w = w;
    });
  });
}

/* ---------- pose ---------- */
function ik(S, T, L1, L2, pole) {
  const d = Math.min(S.distanceTo(T), L1 + L2 - 1e-4), u = T.clone().sub(S).normalize();
  const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  const perp = pole.clone().sub(u.clone().multiplyScalar(pole.dot(u))).normalize();
  return S.clone().add(u.clone().multiplyScalar(a)).add(perp.multiplyScalar(h));
}
const eulerQ = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, "YXZ"));
const ancoras = {};
let xf = []; // por segmento: Vector3 -> Vector3 (mundo -> mundo)

function poseia(pose) {
  Object.keys(ancoras).forEach((k) => delete ancoras[k]);
  const t = pose.tronco || {}, h = pose.cabeca || {};
  // tronco: inclinação lateral (+ para a esquerda dele), flexão (+ para a frente), giro (+ para a esquerda dele)
  const qt = eulerQ(rad(t.frente || 0), rad(t.gira || 0), rad(-(t.lateral || 0)));
  const Pt = rig.pelve, Tt = (p) => p.clone().sub(Pt).applyQuaternion(qt).add(Pt);
  const qh = eulerQ(rad(h.flexao || 0), rad(h.gira || 0), rad(-(h.lateral || 0)));
  const Ph = rig.pescoco;
  xf[I.fixo] = (p) => p.clone();
  xf[I.tronco] = Tt;
  xf[I.cabeca] = (p) => Tt(p.clone().sub(Ph).applyQuaternion(qh).add(Ph));
  ancoras.cabeca = xf[I.cabeca](Ph.clone().add(new THREE.Vector3(0, 0.12, 0.01)));
  ancoras.pescoco = Tt(Ph.clone());
  ancoras.topo_cabeca = xf[I.cabeca](Ph.clone().add(new THREE.Vector3(0, 0.25, 0.01)));
  ancoras.orelha_r = xf[I.cabeca](Ph.clone().add(new THREE.Vector3(-0.075, 0.15, 0.0)));
  ancoras.orelha_l = xf[I.cabeca](Ph.clone().add(new THREE.Vector3(0.075, 0.15, 0.0)));
  ancoras.pelve = Tt(Pt.clone());
  ancoras.tronco = Tt(Pt.clone().lerp(Ph, 0.5));

  for (const lado of ["r", "l"]) {
    const r = rig[lado], p = pose["braco_" + lado];
    // escápula e clavícula giram para cima em torno da articulação esternoclavicular (ritmo escapuloumeral)
    const phi = rad((pose["omoplata_" + lado] || {}).sobe || 0), qs = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), lado === "r" ? -phi : phi);
    const om = (q) => Tt(r.SC.clone().add(q.clone().sub(r.SC).applyQuaternion(qs)));
    xf[I["omop_" + lado]] = om;
    const S2 = om(r.S);
    const r1 = r.E.clone().sub(r.S).normalize(), r2 = r.W.clone().sub(r.E).normalize();
    let d1 = r1.clone().applyQuaternion(qt), d2 = r2.clone().applyQuaternion(qt);
    if (p && p.alcance) {
      const T = typeof p.alcance === "string" ? ancoras[p.alcance].clone() : V3(p.alcance);
      if (p.desloca) T.add(V3(p.desloca));
      const E = ik(S2, T, r.L1, r.L2, V3(p.polo || [0, -1, 0]));
      d1 = E.clone().sub(S2).normalize(); d2 = T.clone().sub(E).normalize();
    } else if (p) { d1 = V3(p.d1).normalize(); d2 = V3(p.d2).normalize(); }
    const qa = new THREE.Quaternion().setFromUnitVectors(r1, d1);
    if (p && p.giro1) qa.premultiply(new THREE.Quaternion().setFromAxisAngle(d1, rad(p.giro1)));
    const E2 = S2.clone().add(r.E.clone().sub(r.S).applyQuaternion(qa));
    const qf = new THREE.Quaternion().setFromUnitVectors(r2.clone().applyQuaternion(qa), d2).multiply(qa);
    if (p && p.giro2) qf.premultiply(new THREE.Quaternion().setFromAxisAngle(d2, rad(p.giro2)));
    const W2 = E2.clone().add(r.W.clone().sub(r.E).applyQuaternion(qf));
    xf[I["umero_" + lado]] = (q) => q.clone().sub(r.S).applyQuaternion(qa).add(S2);
    xf[I["ante_" + lado]] = (q) => q.clone().sub(r.E).applyQuaternion(qf).add(E2);
    ancoras[`ombro.${lado}`] = S2; ancoras[`cotovelo.${lado}`] = E2; ancoras[`punho.${lado}`] = W2;
    ancoras[`antebraco.${lado}`] = E2.clone().lerp(W2, 0.5); ancoras[`braco.${lado}`] = S2.clone().lerp(E2, 0.5);
    ancoras[`mao.${lado}`] = W2.clone().add(W2.clone().sub(E2).normalize().multiplyScalar(0.08));
  }
}

function aplicaPose() {
  const tmp = new THREE.Vector3(), S = SEG.length;
  entradas.forEach((e) => e.malhas.forEach(({mesh, base, w}) => {
    const out = mesh.geometry.attributes.position.array, n = base.length / 3;
    if (e.tipo === "osso") {
      const f = xf[e.seg];
      for (let v = 0; v < n; v++) { const r = f(tmp.set(base[v * 3], base[v * 3 + 1], base[v * 3 + 2])); out[v * 3] = r.x; out[v * 3 + 1] = r.y; out[v * 3 + 2] = r.z; }
    } else if (!w) out.set(base);
    else {
      for (let v = 0; v < n; v++) {
        let x = 0, y = 0, z = 0;
        for (let s = 0; s < S; s++) {
          const ws = w[v * S + s]; if (ws < 0.002) continue;
          const r = xf[s](tmp.set(base[v * 3], base[v * 3 + 1], base[v * 3 + 2]));
          x += ws * r.x; y += ws * r.y; z += ws * r.z;
        }
        out[v * 3] = x; out[v * 3 + 1] = y; out[v * 3 + 2] = z;
      }
    }
    mesh.geometry.attributes.position.needsUpdate = true; mesh.geometry.computeVertexNormals(); mesh.geometry.computeBoundingBox();
  }));
}

/* ---------- aparência ---------- */
const COR = {osso: 0xf3ead6, musculo: 0xf0b8ad, alvo: 0xe8553f, apoio: 0xf2a08e};
const OCULTAR = /^(Tooth|Incisor|Canine|Premolar|Molar|Auditory|Malleus|Incus|Stapes|Arytenoid|Corniculate|Cricoid|Thyroid cartilage)/i;
function estilo(spec) {
  const cores = spec.cores || {}, fant = new Set(spec.fantasma || []), alvo = new Set(spec.alvo || []), apoio = new Set(spec.apoio || []);
  entradas.forEach((e) => e.malhas.forEach(({mesh}) => {
    const m = mesh.material; m.clippingPlanes = [corte]; m.transparent = false; m.opacity = 1; m.depthWrite = true; m.depthTest = true; mesh.visible = true; mesh.renderOrder = 0;
    if (OCULTAR.test(e.nome)) { mesh.visible = false; return; }
    if (e.tipo === "osso") {
      m.color.setHex(COR.osso);
      if (fant.has(e.nome)) { m.transparent = true; m.opacity = 0.95; m.depthTest = false; mesh.renderOrder = 2; }
    } else if (cores[e.nome]) {
      m.color.setHex(parseInt(cores[e.nome].slice(1), 16)); mesh.renderOrder = 3; m.transparent = true; m.opacity = 0.9; m.depthTest = false;
    } else if (alvo.has(e.nome)) {
      m.color.setHex(spec.corAlvo ? parseInt(spec.corAlvo.slice(1), 16) : COR.alvo); mesh.renderOrder = 3;
      if (spec.alvoVisivel !== false) { m.transparent = true; m.opacity = 0.92; m.depthTest = false; }
    } else if (apoio.has(e.nome)) { m.color.setHex(COR.apoio); m.transparent = true; m.opacity = 0.7; m.depthWrite = false; mesh.renderOrder = 2; }
    else if (spec.musculos === "todos" && !REGIOES_FORA.has(regiaoMusc[e.nome])) { m.color.setHex(COR.musculo); m.transparent = true; m.opacity = spec.opMusculos ?? 0.1; m.depthWrite = false; mesh.renderOrder = 1; }
    else mesh.visible = false;
  }));
}

function montaApoios(lista) {
  apoios.clear();
  (lista || []).forEach((p) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(...p.tam), new THREE.MeshLambertMaterial({color: p.cor ? parseInt(p.cor.slice(1), 16) : 0xb9c4cf, transparent: p.op != null, opacity: p.op ?? 1}));
    m.position.set(...p.em); if (p.gira) m.rotation.set(rad(p.gira[0]), rad(p.gira[1]), rad(p.gira[2])); m.renderOrder = -1; apoios.add(m);
  });
}

/* ---------- câmera e setas ---------- */
const out = document.createElement("canvas"); document.body.appendChild(out);
const ctx2 = out.getContext("2d");
let ultimaCam, W = 1200, H = 900;

function flecha(pts, cor = "#e8553f", larg = 14) {
  const b = pts[pts.length - 1], a2 = pts[pts.length - 2], ang = Math.atan2(b.y - a2.y, b.x - a2.x), cab = larg * 2.6;
  ctx2.save(); ctx2.lineCap = "round"; ctx2.lineJoin = "round"; ctx2.strokeStyle = ctx2.fillStyle = cor; ctx2.lineWidth = larg;
  ctx2.beginPath(); ctx2.moveTo(pts[0].x, pts[0].y);
  if (pts.length === 3) ctx2.quadraticCurveTo(pts[1].x, pts[1].y, b.x - Math.cos(ang) * cab * 0.55, b.y - Math.sin(ang) * cab * 0.55);
  else ctx2.lineTo(b.x - Math.cos(ang) * cab * 0.55, b.y - Math.sin(ang) * cab * 0.55);
  ctx2.stroke();
  ctx2.beginPath(); ctx2.moveTo(b.x, b.y);
  ctx2.lineTo(b.x - cab * Math.cos(ang - 0.45), b.y - cab * Math.sin(ang - 0.45));
  ctx2.lineTo(b.x - cab * Math.cos(ang + 0.45), b.y - cab * Math.sin(ang + 0.45)); ctx2.closePath(); ctx2.fill();
  ctx2.restore();
}
const tela = (p) => { const v = p.clone().project(ultimaCam); return {x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H}; };
const ponto = (s) => typeof s === "string" ? ancoras[s].clone() : V3(s);

window.pronto = (async () => {
  const [esq, mus] = await Promise.all([carrega(BASE + "esqueleto.glb"), carrega(BASE + "musculos.glb")]);
  Object.assign(regiaoMusc, Object.fromEntries(Object.entries(await (await fetch(BASE + "musculos.json")).json()).map(([k, v]) => [k, v.regiao])));
  coleta(esq, "osso"); coleta(mus, "musculo"); montaRig();
  const t0 = performance.now(); calculaPesos();
  return {S: rig.r.S.toArray(), E: rig.r.E.toArray(), W: rig.r.W.toArray(), L1: rig.r.L1, L2: rig.r.L2, Sl: rig.l.S.toArray(), pescoco: rig.pescoco.toArray(), pelve: rig.pelve.toArray(), entradas: entradas.size, pesosMs: Math.round(performance.now() - t0)};
})();

window.render = async (spec) => {
  await window.pronto;
  W = spec.w || 1200; H = spec.h || 900; renderer.setSize(W, H); out.width = W; out.height = H;
  poseia(spec.pose || {braco_r: spec.braco_r, braco_l: spec.braco_l});
  aplicaPose();
  corte.constant = -(rig.yMin + (spec.corteExtra || 0));
  estilo(spec); montaApoios(spec.apoios);
  scene.background = new THREE.Color(spec.fundo || 0xf3ecdc);
  const c = spec.cam || {}, az = rad(c.az ?? 0), el = rad(c.el ?? 4);
  const alvoC = c.alvo ? V3(c.alvo) : new THREE.Vector3(0, rig.r.S.y - 0.2, 0), alt = c.altura || 0.95, asp = W / H;
  const cam = new THREE.OrthographicCamera(-alt * asp / 2, alt * asp / 2, alt / 2, -alt / 2, 0.01, 20);
  cam.position.copy(alvoC).add(new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(5));
  cam.lookAt(alvoC); cam.updateMatrixWorld(true); cam.updateProjectionMatrix(); ultimaCam = cam;
  renderer.render(scene, cam);
  ctx2.clearRect(0, 0, W, H); ctx2.drawImage(renderer.domElement, 0, 0);
  (spec.setas || []).forEach((s) => {
    const a = ponto(s.de); if (s.desloca) a.add(V3(s.desloca));
    const b = s.para ? ponto(s.para) : a.clone().add(V3(s.dir).normalize().multiplyScalar(s.comp || 0.12));
    const pts = [tela(a)]; if (s.curva) pts.push(tela(ponto(s.curva))); pts.push(tela(b));
    flecha(pts, s.cor);
  });
  return out.toDataURL("image/png");
};
window.ancoras = () => Object.fromEntries(Object.entries(ancoras).map(([k, v]) => [k, v.toArray()]));
window.nomes = () => [...entradas.keys()];
window.caixa = (nome) => { const e = entradas.get(nome); if (!e) return null; const b = new THREE.Box3(); e.malhas.forEach(({base}) => { for (let i = 0; i < base.length; i += 3) b.expandByPoint(new THREE.Vector3(base[i], base[i + 1], base[i + 2])); }); return [b.min, b.max].map((v) => v.toArray().map((x) => +x.toFixed(2))); };
