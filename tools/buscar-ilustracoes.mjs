#!/usr/bin/env node
/* Busca ilustrações com licença livre (Openverse + Wikimedia Commons) e monta uma página de candidatas.
   Só entram licenças que permitem uso e adaptação (CC0, domínio público, CC BY, CC BY-SA). NC e ND são descartadas.

   Buscar:   node tools/buscar-ilustracoes.mjs "shoulder stretch" "infraspinatus stretch" [--saida DIR] [--max 12]
             -> DIR/candidatos.json + DIR/index.html (abra no navegador e escolha)
   Aceitar:  node tools/buscar-ilustracoes.mjs --aceitar DIR/candidatos.json ID [ID...] --destino membros-superiores/img/apoio
             -> baixa as escolhidas e registra o crédito em CREDITOS.md
   A licença de cada imagem deve ser conferida na página de origem antes de publicar. */
import fs from "node:fs/promises";
import path from "node:path";

const UA = "atlas-anatomia-tools/1.0 (projeto educacional; https://github.com/hick-ferreira/atlas)";
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const ACEITAR = opt("--aceitar"), SAIDA = opt("--saida", "/tmp/ilustracoes"), MAX = +opt("--max", 12), DESTINO = opt("--destino", "membros-superiores/img/apoio");

const OK = /^(cc0|pdm|public domain|cc[- ]by(?![- ]n)(?:[- ]sa)?|cc[- ]by[- ][\d.]+|cc[- ]by[- ]sa[- ][\d.]+)/i;
const RUIM = /(\bnc\b|-nc|nd\b|-nd)/i;
const GENERICAS = new Set(["stretch", "stretching", "exercise", "exercises", "illustration", "anatomy", "muscle", "muscles", "range", "motion"]);
const relevante = (c, termo) => {
  const ps = termo.toLowerCase().split(/\s+/).filter(w => w.length > 3 && !GENERICAS.has(w));
  const t = (c.titulo + " " + c.pagina).toLowerCase();
  return !ps.length || ps.some(w => t.includes(w.slice(0, Math.max(4, w.length - 2))));
};
const licencaOk = l => !!l && OK.test(l.trim()) && !RUIM.test(l);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const limpa = s => String(s ?? "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
const get = async (u, tipo = "json") => {
  const r = await fetch(u, { headers: { "User-Agent": UA } });
  if (!r.ok) throw new Error(r.status + " " + u);
  return tipo === "json" ? r.json() : Buffer.from(await r.arrayBuffer());
};

async function openverse(q) {
  const u = "https://api.openverse.org/v1/images/?" + new URLSearchParams({ q, license: "cc0,pdm,by,by-sa", page_size: String(MAX * 2) });
  const d = await get(u).catch(e => (console.error("openverse:", e.message), { results: [] }));
  return d.results.map(r => ({
    id: "ov-" + r.id.slice(0, 8), fonte: "Openverse/" + (r.provider || r.source), titulo: limpa(r.title), autor: r.creator || "desconhecido",
    licenca: (r.license === "cc0" ? "CC0" : r.license === "pdm" ? "Domínio público" : "CC " + r.license.toUpperCase() + " " + (r.license_version || "")).trim(),
    licencaUrl: r.license_url, pagina: r.foreign_landing_url, url: r.url, miniatura: r.thumbnail || r.url, largura: r.width, altura: r.height
  }));
}

async function commons(q) {
  const u = "https://commons.wikimedia.org/w/api.php?" + new URLSearchParams({
    action: "query", generator: "search", gsrsearch: q + " filetype:drawing|bitmap", gsrnamespace: "6", gsrlimit: String(MAX * 2),
    prop: "imageinfo", iiprop: "url|extmetadata|size", iiurlwidth: "500", format: "json", origin: "*"
  });
  const d = await get(u).catch(e => (console.error("commons:", e.message), {}));
  return Object.values(d.query?.pages ?? {}).map(p => {
    const i = p.imageinfo?.[0]; if (!i) return null; const m = i.extmetadata ?? {};
    return {
      id: "wc-" + p.pageid, fonte: "Wikimedia Commons", titulo: limpa(m.ObjectName?.value || p.title.replace(/^File:/, "")), autor: limpa(m.Artist?.value) || "desconhecido",
      licenca: limpa(m.LicenseShortName?.value), licencaUrl: m.LicenseUrl?.value || "", pagina: i.descriptionurl, url: i.url, miniatura: i.thumburl || i.url, largura: i.width, altura: i.height
    };
  }).filter(Boolean);
}

async function buscar(termos) {
  const vistos = new Set(), out = [];
  for (const t of termos) {
    for (const lista of await Promise.all([openverse(t), commons(t)])) {
      let n = 0;
      for (const c of lista) {
        if (!licencaOk(c.licenca) || !relevante(c, t) || vistos.has(c.url) || n >= MAX) continue;
        vistos.add(c.url); c.termo = t; out.push(c); n++;
      }
    }
  }
  return out;
}

async function pagina(cands) {
  await fs.mkdir(path.join(SAIDA, "min"), { recursive: true });
  await Promise.all(cands.map(async c => {
    try {
      const ext = (new URL(c.miniatura).pathname.match(/\.(png|jpe?g|webp|gif|svg)$/i)?.[1] ?? "jpg").toLowerCase();
      const f = `min/${c.id}.${ext === "svg" ? "png" : ext}`;
      await fs.writeFile(path.join(SAIDA, f), await get(c.miniatura, "buf")); c.arquivo = f;
    } catch { c.arquivo = ""; }
  }));
  cands = cands.filter(c => c.arquivo);
  await fs.writeFile(path.join(SAIDA, "candidatos.json"), JSON.stringify(cands, null, 1));
  const cards = cands.map(c => `<figure><img src="${c.arquivo}" alt="${esc(c.titulo)}" loading="lazy"><figcaption><b>${esc(c.id)}</b> · ${esc(c.licenca)}<br>${esc(c.titulo).slice(0, 90)}<br><small>${esc(c.autor).slice(0, 50)} · ${esc(c.fonte)} · ${c.largura}×${c.altura}<br><a href="${esc(c.pagina)}" target="_blank" rel="noopener">página de origem</a> · termo: ${esc(c.termo)}</small></figcaption></figure>`).join("");
  await fs.writeFile(path.join(SAIDA, "index.html"), `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Candidatas</title>
<style>body{font:14px system-ui;margin:16px;background:#f4f1ea;color:#222}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px}figure{margin:0;background:#fff;border-radius:10px;padding:8px}img{width:100%;height:190px;object-fit:contain;background:#eee;border-radius:6px}figcaption{margin-top:6px}small{color:#555}</style>
<h1>${cands.length} candidatas com licença livre</h1><p>Escolha pelo ID e rode <code>--aceitar candidatos.json ID…</code>. Confira a licença na página de origem.</p><main>${cards}</main>`);
  return cands;
}

async function aceitar(arq, ids) {
  const cands = JSON.parse(await fs.readFile(arq, "utf8"));
  await fs.mkdir(DESTINO, { recursive: true });
  const cred = "CREDITOS.md";
  let txt = await fs.readFile(cred, "utf8").catch(() => "# Créditos das imagens de terceiros\n\nImagens com licença livre usadas no atlas. Cada linha traz autor, licença e origem.\n\n");
  for (const id of ids) {
    const c = cands.find(x => x.id === id); if (!c) { console.error("ID não encontrado:", id); continue; }
    const ext = (new URL(c.url).pathname.match(/\.(png|jpe?g|webp|gif|svg)$/i)?.[1] ?? "jpg").toLowerCase();
    const nome = c.id + "." + ext;
    await fs.writeFile(path.join(DESTINO, nome), await get(c.url, "buf"));
    if (!txt.includes(c.url)) txt += `- \`${path.join(DESTINO, nome)}\` — "${c.titulo}", de ${c.autor}, licença ${c.licenca}${c.licencaUrl ? " (" + c.licencaUrl + ")" : ""}. Origem: ${c.pagina}\n`;
    console.log("baixada:", path.join(DESTINO, nome));
  }
  await fs.writeFile(cred, txt);
  console.log("créditos em", cred);
}

if (ACEITAR) await aceitar(ACEITAR, args);
else if (args.length) { const r = await pagina(await buscar(args)); console.log(r.length + " candidatas -> " + path.join(SAIDA, "index.html")); }
else console.log("uso: veja o cabeçalho do arquivo");
