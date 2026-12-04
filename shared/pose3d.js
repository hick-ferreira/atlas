/* Pose ao vivo para o visualizador 3D: move tronco, cabeça, escápula e braço do modelo carregado (lado direito) e
   deforma os músculos junto, por proximidade dos ossos (skinning simples). Também desenha setas.
   Eixos do mundo: x+ = esquerda do homem, y+ = cima, z+ = frente. Ângulos em graus.
   spec = { tronco:{frente,gira,lateral}, cabeca:{flexao,gira,lateral}, omoplata:{sobe},
            braco:{d1:[x,y,z], d2:[x,y,z], giro1, giro2}  ou  braco:{alcance:[x,y,z], polo:[x,y,z]},
            setas:[{de:"antebraco"|[x,y,z], dir:[x,y,z], comp:0.12}] }
   Âncoras para as setas: ombro, cotovelo, punho, mao, antebraco, braco, cabeca, topo_cabeca, pescoco, tronco, pelve. */
import * as THREE from "three";

const SEG = ["fixo", "tronco", "cabeca", "omop", "umero", "ante"];
const rad = THREE.MathUtils.degToRad;
const V = (a) => new THREE.Vector3(...a);
const MAOS = /of hand$|metacarpal bone$|^(Capitate|Hamate|Lunate|Pisiform|Scaphoid|Trapezium|Trapezoid|Triquetrum)/;

function segDe(raw, perna) {
  const n = raw.replace(/\.[rl]$/, "");
  if (perna) return n === "Femur" ? 4 : /^(Tibia|Fibula|Patella)$/.test(n) ? 5 : 1;
  if (n === "Humerus") return 4;
  if (n === "Radius" || n === "Ulna" || MAOS.test(n)) return 5;
  if (n === "Scapula" || n === "Clavicle") return 3;
  if (/^(Occipital bone|Atlas \(C1\)|Axis \(C2\)|Vertebra C[34])$/.test(n)) return 2;
  if (/^(Hip bone|Sacrum|Coccyx)$/.test(n)) return 0;
  return 1;
}
const centro = (vs) => vs.reduce((a, v) => a.add(v), new THREE.Vector3()).multiplyScalar(1 / Math.max(1, vs.length));
const eulerQ = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, "YXZ"));
const rotEm = (q, p) => new THREE.Matrix4().makeTranslation(p.x, p.y, p.z).multiply(new THREE.Matrix4().makeRotationFromQuaternion(q)).multiply(new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z));

function ik(S, T, L1, L2, pole) {
  const d = Math.min(S.distanceTo(T), L1 + L2 - 1e-4), u = T.clone().sub(S).normalize();
  const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  const perp = pole.clone().sub(u.clone().multiplyScalar(pole.dot(u))).normalize();
  return S.clone().add(u.clone().multiplyScalar(a)).add(perp.multiplyScalar(h));
}

export function criaPose(env) {
  const lado = env.lado || "r", PERNA = env.modo === "perna";
  let rig = null, cur = null, cur2 = null, raf = 0, rapido = false, nCont = 0;
  const setas = new THREE.Group(); setas.name = "setas"; (env.corpo || env.scene).add(setas);

  /* ---------- montagem: articulações e pesos dos músculos ---------- */
  function registra(m, e) {
    const pos = m.geometry.attributes.position, W = (env.corpo ? env.corpo.matrixWorld.clone().invert() : new THREE.Matrix4()).multiply(m.matrixWorld);
    const base = Float32Array.from(pos.array), world = new Float32Array(base.length), v = new THREE.Vector3();
    for (let i = 0; i < base.length; i += 3) { v.set(base[i], base[i + 1], base[i + 2]).applyMatrix4(W); world.set([v.x, v.y, v.z], i); }
    return {m, e, osso: e.kind === "bone", seg: e.kind === "bone" ? segDe(e.raw, PERNA) : -1, base, world, W, inv: W.clone().invert(), w: null, mov: false};
  }
  function monta() {
    env.scene.updateMatrixWorld(true);
    const ms = [];
    env.entries.forEach((e) => e.meshes.forEach((m) => ms.push(registra(m, e))));
    const pts = (f) => { const out = []; ms.filter(f).forEach((r) => { for (let i = 0; i < r.world.length; i += 3) out.push(new THREE.Vector3(r.world[i], r.world[i + 1], r.world[i + 2])); }); return out; };
    const nome = (r) => r.e.raw.replace(/\.[rl]$/, "");
    const vu = pts((r) => r.osso && nome(r) === (PERNA ? "Femur" : "Humerus")), va = pts((r) => r.osso && (PERNA ? /^Tibia$/ : /^(Radius|Ulna)$/).test(nome(r)));
    const cl = pts((r) => r.osso && nome(r) === "Clavicle"), hip = pts((r) => r.osso && nome(r) === "Hip bone"), c4 = pts((r) => r.osso && nome(r) === "Vertebra C4");
    if (!vu.length || !va.length) return null;
    const yM = Math.max(...vu.map((v) => v.y)), ym = Math.min(...vu.map((v) => v.y)), L = yM - ym;
    let S = centro(vu.filter((v) => v.y > yM - 0.07 * L));
    if (PERNA) { const top = vu.filter((v) => v.y > yM - 0.12 * L), xm0 = Math.min(...top.map((v) => Math.abs(v.x))); S = centro(top.filter((v) => Math.abs(v.x) < xm0 + 0.02)); }
    const E = centro(vu.filter((v) => v.y < ym + 0.07 * L));
    const yaM = Math.min(...va.map((v) => v.y)), yaX = Math.max(...va.map((v) => v.y));
    const Wr = centro(va.filter((v) => v.y < yaM + 0.05 * (yaX - yaM)));
    const xm = cl.length ? Math.min(...cl.map((v) => Math.abs(v.x))) : 0;
    const SC = PERNA ? S.clone() : cl.length ? centro(cl.filter((v) => Math.abs(v.x) < xm + 0.015)) : S.clone().add(new THREE.Vector3(-Math.sign(S.x) * 0.15, 0.02, 0.02));
    const Pt = PERNA ? S.clone() : hip.length ? centro(hip).setX(0) : new THREE.Vector3(0, S.y - 0.42, S.z);
    const Ph = PERNA ? S.clone() : c4.length ? centro(c4) : new THREE.Vector3(0, S.y + 0.08, S.z - 0.01);
    // amostras de cada segmento (ossos) para os pesos
    const amostras = SEG.map((_, s) => { const a = pts((r) => r.osso && r.seg === s); const p = Math.max(1, Math.floor(a.length / 260)); return a.filter((_, i) => i % p === 0); });
    const pesos = (r) => {
      const n = r.world.length / 3, w = new Float32Array(n * SEG.length); let mov = false;
      const l2 = r.e.kind === "pele" ? new Uint8Array(n) : null;   // pele: vértices do lado oposto (pesos calculados pelo espelho do membro)
      for (let i = 0; i < n; i++) {
        let x = r.world[i * 3]; const y = r.world[i * 3 + 1], z = r.world[i * 3 + 2];
        if (l2 && x * Math.sign(S.x) < -0.015) { l2[i] = 1; x = -x; }
        if (Math.hypot(x - S.x, y - S.y, z - S.z) > (PERNA ? 1.6 : r.e.kind === "pele" ? 1.05 : 0.75)) { w[i * 6] = 1; continue; }
        let soma = 0; const dm = [];
        for (let s = 0; s < SEG.length; s++) {
          let m = 1e9; for (const q of amostras[s]) { const d = (x - q.x) ** 2 + (y - q.y) ** 2 + (z - q.z) ** 2; if (d < m) m = d; }
          dm.push(Math.sqrt(m));
        }
        // pele: o que está claramente mais perto do osso parado não segue o membro (evita "teias" entre coxa e mão)
        const pele = r.e.kind === "pele", livre = pele && !PERNA && y < Pt.y + 0.3 && Math.min(dm[4], dm[5]) > 0.03 && (Math.min(dm[4], dm[5]) > 0.8 * dm[0] || dm[0] < 0.085);
        for (let s = 0; s < SEG.length; s++) {
          let q = (dm[s] + 0.004) ** -(pele ? 8 : 4); if (livre && s >= 3) q = 0; w[i * 6 + s] = q; soma += q;
        }
        // abaixo da pelve o tronco não puxa nada
        const f = PERNA ? 1 : Math.min(1, Math.max(0, (y - (Pt.y - 0.18)) / 0.18));
        for (let s = 0; s < 6; s++) w[i * 6 + s] /= soma;
        const mv = w[i * 6 + 1] * (1 - f); w[i * 6 + 1] -= mv; w[i * 6] += mv;
        if (w[i * 6] < 0.997) mov = true;
      }
      r.w = w; r.mov = mov; r.l2 = l2;
      const X = (v) => (l2 && l2[v] ? -1 : 1) * r.world[v * 3];
      // pele: onde a mão encosta na coxa a malha é soldada; ao levantar o braço isso vira uma lâmina esticada. Corta esses triângulos.
      if (r.e.kind === "pele" && r.m.geometry.index) {
        const ix = r.m.geometry.index.array, keep = [], arm = (v) => w[v * 6 + 4] + w[v * 6 + 5];
        for (let t = 0; t < ix.length; t += 3) {
          const a = ix[t], b = ix[t + 1], c = ix[t + 2], A = arm(a), B = arm(b), C = arm(c);
          const ym = (r.world[a * 3 + 1] + r.world[b * 3 + 1] + r.world[c * 3 + 1]) / 3;
          if (!PERNA && ym < Pt.y + 0.3 && Math.max(A, B, C) - Math.min(A, B, C) > 0.15) continue;
          // restos da mão soldada ao quadril: parados, fora da silhueta do corpo
          const fora = (v) => (X(v) - Pt.x) * Math.sign(S.x) > 0.2 && arm(v) < 0.5;
          if (!PERNA && ym < Pt.y + 0.2 && ym > Pt.y - 0.4 && fora(a) && fora(b) && fora(c)) continue;
          keep.push(a, b, c);
        }
        // some os pedaços soltos (menos de 100 vértices) que sobraram depois dos cortes
        const par = new Map(), f = (a) => { while (par.get(a) !== a) { par.set(a, par.get(par.get(a))); a = par.get(a); } return a; };
        for (const v of keep) if (!par.has(v)) par.set(v, v);
        for (let t = 0; t < keep.length; t += 3) { const a = f(keep[t]); par.set(f(keep[t + 1]), a); par.set(f(keep[t + 2]), f(a)); }
        const tam = new Map(); for (const v of par.keys()) { const q = f(v); tam.set(q, (tam.get(q) || 0) + 1); }
        const fim = []; for (let t = 0; t < keep.length; t += 3) if (tam.get(f(keep[t])) >= 100) fim.push(keep[t], keep[t + 1], keep[t + 2]);
        r.m.geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(fim), 1));
      }
      if (r.e.kind === "pele" && r.m.geometry.index) {
        const ix = Uint32Array.from(r.m.geometry.index.array), e0 = new Float32Array(ix.length / 3), bw = r.world;
        const L = (a, b) => Math.hypot(bw[a * 3] - bw[b * 3], bw[a * 3 + 1] - bw[b * 3 + 1], bw[a * 3 + 2] - bw[b * 3 + 2]);
        for (let t = 0; t < ix.length; t += 3) e0[t / 3] = Math.max(L(ix[t], ix[t + 1]), L(ix[t + 1], ix[t + 2]), L(ix[t], ix[t + 2]));
        r.idx0 = ix; r.e0 = e0;
      }
    };
    ms.filter((r) => !r.osso).forEach(pesos);
    ms.filter((r) => r.osso).forEach((r) => { r.mov = r.seg !== 0; });
    const r1 = E.clone().sub(S).normalize(), r2 = Wr.clone().sub(E).normalize();
    peles.forEach((m) => { const r = registra(m, {kind: "pele", raw: ""}); pesos(r); ms.push(r); });
    return {ms, pesos, amostras, S, E, W: Wr, SC, Pt, Ph, r1, r2, L1: S.distanceTo(E), L2: E.distanceTo(Wr)};
  }

  const peles = [];
  function adicionaPele(m) {   // malha extra (pele) que acompanha a pose; chamada com a malha na pose neutra
    peles.push(m);
    if (!rig) return;
    env.scene.updateMatrixWorld(true);
    const r = registra(m, {kind: "pele", raw: ""}); rig.pesos(r); rig.ms.push(r); if (cur) aplica(cur, true);
  }

  /* ---------- parâmetros: valores neutros e resolução do alcance (cinemática inversa) ---------- */
  const neutro = () => ({tronco: {frente: 0, gira: 0, lateral: 0}, cabeca: {flexao: 0, gira: 0, lateral: 0}, omoplata: {sobe: 0},
    braco: {d1: rig.r1.toArray(), d2: rig.r2.toArray(), giro1: 0, giro2: 0}});
  const mat = (p) => {
    const t = p.tronco, h = p.cabeca, qt = eulerQ(rad(t.frente), rad(t.gira), rad(-t.lateral)), qh = eulerQ(rad(h.flexao), rad(h.gira), rad(-h.lateral));
    const Mt = rotEm(qt, rig.Pt), Mh = Mt.clone().multiply(rotEm(qh, rig.Ph));
    const phi = rad(p.omoplata.sobe), qs = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), lado === "r" ? -phi : phi);
    const Mo = Mt.clone().multiply(rotEm(qs, rig.SC));
    return {qt, Mt, Mh, Mo, S2: rig.S.clone().applyMatrix4(Mo)};
  };
  function resolve(spec) {
    const p = neutro();
    ["tronco", "cabeca", "omoplata"].forEach((k) => Object.assign(p[k], spec[k] || {}));
    const b = spec.braco || spec.perna;
    if (b) {
      if (b.alcance) {
        const {S2} = mat(p), E = ik(S2, V(b.alcance), rig.L1, rig.L2, V(b.polo || [0, -1, 0]));
        p.braco.d1 = E.clone().sub(S2).normalize().toArray(); p.braco.d2 = V(b.alcance).sub(E).normalize().toArray();
      } else { if (b.d1) p.braco.d1 = b.d1; if (b.d2) p.braco.d2 = b.d2; }
      p.braco.giro1 = b.giro1 || 0; p.braco.giro2 = b.giro2 || 0;
    } else if (PERNA) {
      // perna sem pose própria fica como está
    } else {
      // braço sem pose própria acompanha o tronco
      const {qt} = mat(p); p.braco.d1 = rig.r1.clone().applyQuaternion(qt).toArray(); p.braco.d2 = rig.r2.clone().applyQuaternion(qt).toArray();
    }
    return p;
  }

  /* ---------- aplicar uma pose ---------- */
  const anc = {};
  const T = (v) => new THREE.Matrix4().makeTranslation(v.x, v.y, v.z);
  function matrizes(p) {
    const {qt, Mt, Mh, Mo, S2} = mat(p), b = p.braco;
    const d1 = V(b.d1).normalize(), d2 = V(b.d2).normalize();
    const qa = new THREE.Quaternion().setFromUnitVectors(rig.r1, d1);
    if (b.giro1) qa.premultiply(new THREE.Quaternion().setFromAxisAngle(d1, rad(b.giro1)));
    const E2 = S2.clone().add(rig.E.clone().sub(rig.S).applyQuaternion(qa));
    const qf = new THREE.Quaternion().setFromUnitVectors(rig.r2.clone().applyQuaternion(qa), d2).multiply(qa);
    if (b.giro2) qf.premultiply(new THREE.Quaternion().setFromAxisAngle(d2, rad(b.giro2)));
    const W2 = E2.clone().add(rig.W.clone().sub(rig.E).applyQuaternion(qf));
    const Mu = T(S2).multiply(new THREE.Matrix4().makeRotationFromQuaternion(qa)).multiply(T(rig.S.clone().negate()));
    const Ma = T(E2).multiply(new THREE.Matrix4().makeRotationFromQuaternion(qf)).multiply(T(rig.E.clone().negate()));
    return {Ms: [new THREE.Matrix4(), Mt, Mh, Mo, Mu, Ma], Mt, Mh, S2, E2, W2};
  }
  const espelha = (a) => { const o = a.slice(); [1, 2, 3, 4, 8, 12].forEach((i) => { o[i] = -o[i]; }); return o; };   // M -> Mx·M·Mx
  function aplica(p, final, p2) {
    const {Ms, Mt, Mh, S2, E2, W2} = matrizes(p), M2 = p2 ? matrizes(p2).Ms : null;
    const tr = (M, v) => v.clone().applyMatrix4(M);
    if (PERNA) Object.assign(anc, {quadril: S2, joelho: E2, tornozelo: W2, pe: W2.clone().add(new THREE.Vector3(0, -0.05, 0.1)), coxa: S2.clone().lerp(E2, 0.5), perna: E2.clone().lerp(W2, 0.5), pelve: S2.clone().add(new THREE.Vector3(0, 0.08, 0)), tronco: S2.clone().add(new THREE.Vector3(0, 0.3, 0))});
    else Object.assign(anc, {ombro: S2, cotovelo: E2, punho: W2, mao: W2.clone().add(W2.clone().sub(E2).normalize().multiplyScalar(0.08)), antebraco: E2.clone().lerp(W2, 0.5),
      braco: S2.clone().lerp(E2, 0.5), pescoco: tr(Mt, rig.Ph), cabeca: tr(Mh, rig.Ph.clone().add(new THREE.Vector3(0, 0.12, 0.01))),
      topo_cabeca: tr(Mh, rig.Ph.clone().add(new THREE.Vector3(0, 0.25, 0.01))), pelve: tr(Mt, rig.Pt), tronco: tr(Mt, rig.Pt.clone().lerp(rig.Ph, 0.5))});
    nCont++;
    rig.ms.forEach((r) => {
      if (!r.mov) return;
      if (rapido && !r.m.visible) return;   // modo ao vivo (câmera): não deforma o que está escondido
      const arr = r.m.geometry.attributes.position.array, n = r.base.length / 3, base = r.base;
      const A = Ms.map((M) => r.inv.clone().multiply(M).multiply(r.W).elements);
      const AL = [0, 1, 2, 3, 4, 5].map((s) => s < 3 ? A[s] : M2 ? espelha(r.inv.clone().multiply(M2[s]).multiply(r.W).elements) : A[1]);   // lado oposto: membro espelhado ou preso ao tronco
      if (r.osso) {
        const a = A[r.seg];
        for (let i = 0; i < n; i++) { const x = base[i * 3], y = base[i * 3 + 1], z = base[i * 3 + 2];
          arr[i * 3] = a[0] * x + a[4] * y + a[8] * z + a[12]; arr[i * 3 + 1] = a[1] * x + a[5] * y + a[9] * z + a[13]; arr[i * 3 + 2] = a[2] * x + a[6] * y + a[10] * z + a[14]; }
      } else {
        const w = r.w;
        for (let i = 0; i < n; i++) {
          const x = base[i * 3], y = base[i * 3 + 1], z = base[i * 3 + 2]; let ox = 0, oy = 0, oz = 0; const B = r.l2 && r.l2[i] ? AL : A;
          for (let s = 0; s < 6; s++) { const k = w[i * 6 + s]; if (k < 0.003) continue; const a = B[s];
            ox += k * (a[0] * x + a[4] * y + a[8] * z + a[12]); oy += k * (a[1] * x + a[5] * y + a[9] * z + a[13]); oz += k * (a[2] * x + a[6] * y + a[10] * z + a[14]); }
          arr[i * 3] = ox; arr[i * 3 + 1] = oy; arr[i * 3 + 2] = oz;
        }
      }
      if (r.idx0 && (!rapido || nCont % 4 === 0)) {   // pele: descarta triângulos muito esticados pela pose
        const ix = r.idx0, e0 = r.e0, keep = new Uint32Array(ix.length); let k = 0;
        const L = (a, b) => Math.hypot(arr[a * 3] - arr[b * 3], arr[a * 3 + 1] - arr[b * 3 + 1], arr[a * 3 + 2] - arr[b * 3 + 2]);
        for (let t = 0; t < ix.length; t += 3) {
          const m = Math.max(L(ix[t], ix[t + 1]), L(ix[t + 1], ix[t + 2]), L(ix[t], ix[t + 2]));
          if (m > 0.1 && m > 3 * e0[t / 3] + 0.03) continue;
          keep[k++] = ix[t]; keep[k++] = ix[t + 1]; keep[k++] = ix[t + 2];
        }
        r.m.geometry.setIndex(new THREE.BufferAttribute(keep.slice(0, k), 1));
      }
      r.m.geometry.attributes.position.needsUpdate = true; if (!rapido || nCont % 3 === 0) r.m.geometry.computeVertexNormals();
      if (final) { r.m.geometry.computeBoundingSphere(); r.m.geometry.computeBoundingBox(); }
    });
    cur = p; cur2 = p2 || null; env.marca();
  }


  /* ---------- progresso até a posição do alongamento ----------
     Compara a pose atual com a pose alvo (0% = em repouso, 100% = na posição do alongamento), componente a componente:
     direção do braço/perna e ângulos de tronco, cabeça e escápula. */
  function progresso(alvoSpec) {
    if (!rig || !cur || !alvoSpec) return null;
    const t = resolve(alvoSpec), r1 = rig.r1, r2 = rig.r2;
    let soma = 0, peso = 0;
    const vec = (c, a, r) => { const vt = V(a).normalize().sub(r), vc = V(c).normalize().sub(r), n = vt.lengthSq(); if (n < 1e-4) return; const w = Math.sqrt(n) * 57; soma += w * Math.min(1.15, Math.max(0, vc.dot(vt) / n)); peso += w; };
    const num = (c, a) => { if (Math.abs(a) < 2) return; const w = Math.abs(a); soma += w * Math.min(1.15, Math.max(0, c / a)); peso += w; };
    vec(cur.braco.d1, t.braco.d1, r1); vec(cur.braco.d2, t.braco.d2, r2);
    ["frente", "gira", "lateral"].forEach((k) => num(cur.tronco[k], t.tronco[k]));
    ["flexao", "gira", "lateral"].forEach((k) => num(cur.cabeca[k], t.cabeca[k]));
    num(cur.omoplata.sobe, t.omoplata.sobe);
    return peso ? soma / peso * 100 : null;
  }

  /* ---------- setas ---------- */
  function desenhaSetas(lista) {
    setas.clear();
    (lista || []).forEach((s) => {
      const de = typeof s.de === "string" ? (anc[s.de] || new THREE.Vector3()).clone() : V(s.de); if (s.desloca) de.add(V(s.desloca));
      const dir = V(s.dir).normalize(), L = s.comp || 0.12, mat = new THREE.MeshBasicMaterial({color: 0xe8553f, depthTest: false, transparent: true});
      const g = new THREE.Group();
      const haste = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, L * 0.68, 12), mat); haste.position.y = L * 0.34;
      const ponta = new THREE.Mesh(new THREE.ConeGeometry(0.019, L * 0.32, 16), mat); ponta.position.y = L * 0.84;
      g.add(haste, ponta); g.position.copy(de); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      g.traverse((o) => { o.renderOrder = 30; }); setas.add(g);
    });
    env.marca();
  }

  /* ---------- API ---------- */
  const mistura = (a, b, t) => Array.isArray(a) ? a.map((x, i) => x + (b[i] - x) * t) : typeof a === "number" ? a + (b - a) * t
    : Object.fromEntries(Object.keys(a).map((k) => [k, mistura(a[k], b[k], t)]));
  function para(spec, ms) {
    if (!rig) rig = monta();
    if (!rig) return false;
    cancelAnimationFrame(raf);
    const alvo = resolve(spec || {}), ini = cur || neutro();
    const sp = spec || {}, lim2 = sp.espelho ? (sp.braco || sp.perna) : (sp.braco2 || sp.perna2);
    const alvo2 = lim2 ? resolve({tronco: sp.tronco, cabeca: sp.cabeca, omoplata: sp.espelho ? sp.omoplata : undefined, [PERNA ? "perna" : "braco"]: lim2}) : null;
    const ini2 = alvo2 ? (cur2 || neutro()) : null;
    desenhaSetas([]);
    const fim = () => { aplica(alvo, true, alvo2); desenhaSetas((spec || {}).setas); };
    if (!ms) { fim(); return true; }
    const t0 = performance.now();
    const passo = (t) => {
      const k = Math.min(1, (t - t0) / ms), e = k * k * (3 - 2 * k);
      if (k >= 1) { fim(); return; }
      aplica(mistura(ini, alvo, e), false, alvo2 ? mistura(ini2, alvo2, e) : null); raf = requestAnimationFrame(passo);
    };
    raf = requestAnimationFrame(passo);
    return true;
  }
  function volta(ms) {
    if (!rig) return;
    para({}, ms);
    const fim = () => { rig.ms.forEach((r) => { if (!r.mov) return; r.m.geometry.attributes.position.array.set(r.base); r.m.geometry.attributes.position.needsUpdate = true; r.m.geometry.computeVertexNormals(); r.m.geometry.computeBoundingSphere(); r.m.geometry.computeBoundingBox(); }); cur = null; desenhaSetas([]); };
    setTimeout(fim, (ms || 0) + 60);
  }
  return {para, volta, adicionaPele, progresso, setRapido: (v) => { rapido = !!v; }, quadrilY: () => (rig ? rig.S.y : 0.9), ancoras: () => Object.fromEntries(Object.entries(anc).map(([k, v]) => [k, v.toArray()])), pronto: () => !!rig, atual: () => cur,
    cai: () => { cancelAnimationFrame(raf); setas.parent && setas.parent.remove(setas); }};
}
