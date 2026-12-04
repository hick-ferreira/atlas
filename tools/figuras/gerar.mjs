#!/usr/bin/env node
/* Gera as figuras do atlas a partir dos modelos 3D (sem IA de imagem).
   node tools/figuras/gerar.mjs [id ...] [--specs tools/figuras/poses.json] [--saida DIR] [--formato png|jpg]
   Sem ids, gera todas as figuras do arquivo de poses. Requer Google Chrome e internet (three.js vem do jsDelivr). */
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import {spawn, execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const SPECS = path.resolve(opt("--specs", path.join(RAIZ, "tools/figuras/poses.json")));
const SAIDA = path.resolve(opt("--saida", path.join(RAIZ, "membros-superiores/img/alongamentos")));
const FORMATO = opt("--formato", "jpg");
const QUALIDADE = opt("--q", "88");
const EVAL = opt("--eval", null);
const VER_ANCORAS = args.includes("--ancoras") && (args.splice(args.indexOf("--ancoras"), 1), true);
const CHROME = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const MIME = {".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".glb": "model/gltf-binary", ".css": "text/css"};

const servidor = http.createServer(async (req, res) => {
  try {
    const f = path.join(RAIZ, decodeURIComponent(new URL(req.url, "http://x").pathname));
    if (!f.startsWith(RAIZ)) throw 0;
    const b = await fs.readFile(f); res.writeHead(200, {"Content-Type": MIME[path.extname(f)] || "application/octet-stream"}); res.end(b);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise((ok) => servidor.listen(0, "127.0.0.1", ok));
const PORTA = servidor.address().port;

const pDbg = 9300 + Math.floor(Math.random() * 500);
const perfil = await fs.mkdtemp("/tmp/figuras-chrome-");
const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${pDbg}`, `--user-data-dir=${perfil}`, "--no-first-run", "--no-default-browser-check",
  "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--window-size=1300,1000", "about:blank"], {stdio: "ignore"});
const limpa = async () => { chrome.kill(); servidor.close(); await fs.rm(perfil, {recursive: true, force: true}).catch(() => {}); };
process.on("SIGINT", async () => { await limpa(); process.exit(1); });

let alvo;
for (let i = 0; i < 60 && !alvo; i++) {
  await new Promise((r) => setTimeout(r, 250));
  try { alvo = (await (await fetch(`http://127.0.0.1:${pDbg}/json`)).json()).find((t) => t.type === "page"); } catch {}
}
if (!alvo) { await limpa(); throw new Error("não consegui abrir o Chrome"); }

const ws = new WebSocket(alvo.webSocketDebuggerUrl);
await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
let n = 0; const pend = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } };
const cdp = (method, params = {}) => new Promise((ok) => { const id = ++n; pend.set(id, ok); ws.send(JSON.stringify({id, method, params})); });
const js = async (expr) => {
  const r = await cdp("Runtime.evaluate", {expression: expr, awaitPromise: true, returnByValue: true, timeout: 240000});
  if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text);
  return r.result?.result?.value;
};

try {
  await cdp("Page.enable"); await cdp("Runtime.enable");
  await cdp("Page.navigate", {url: `http://127.0.0.1:${PORTA}/tools/figuras/render.html`});
  for (let i = 0; i < 120 && !(await js("typeof window.pronto !== 'undefined'")); i++) await new Promise((r) => setTimeout(r, 250));
  const info = await js("window.pronto"); console.log("modelos carregados:", JSON.stringify(info, (k, v) => typeof v === "number" ? +v.toFixed(3) : v));
  if (EVAL) { console.log(JSON.stringify(await js(EVAL))); await limpa(); process.exit(0); }
  const todas = JSON.parse(await fs.readFile(SPECS, "utf8"));
  const ids = args.length ? args : Object.keys(todas).filter((k) => !k.startsWith("_"));
  await fs.mkdir(SAIDA, {recursive: true});
  for (const id of ids) {
    if (!todas[id]) { console.error("sem pose para", id); continue; }
    const t0 = Date.now();
    const url = await js(`window.render(${JSON.stringify(todas[id])})`);
    if (VER_ANCORAS) console.log("ancoras:", JSON.stringify(await js("window.ancoras()"), (k, v) => typeof v === "number" ? +v.toFixed(3) : v));
    const png = path.join(SAIDA, id + ".png"); await fs.mkdir(path.dirname(png), {recursive: true});
    await fs.writeFile(png, Buffer.from(url.split(",")[1], "base64"));
    if (FORMATO === "jpg") { execFileSync("sips", ["-s", "format", "jpeg", "-s", "formatOptions", QUALIDADE, png, "--out", path.join(SAIDA, id + ".jpg")], {stdio: "ignore"}); await fs.rm(png); }
    console.log("gerada:", path.join(SAIDA, id + "." + FORMATO), `(${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  }
} finally { await limpa(); }
