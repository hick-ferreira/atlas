#!/usr/bin/env python3
"""Importa as ilustrações de alongamento do ombro: converte para JPG, redimensiona e salva com o nome certo.

Uso:
  python3 tools/importar-imagens.py ~/Downloads/pasta-com-as-imagens
  python3 tools/importar-imagens.py ~/Downloads/pasta --ordem --confirmar   # arquivos sem nome certo, na ordem dos prompts

As imagens podem se chamar <id>.png, <id>.jpg ou <id>.webp (ids abaixo). Com --ordem, os arquivos restantes
são ligados, pela data de criação, aos alongamentos que ainda faltam, na ordem dos prompts (C1 a C18).
Sem --confirmar, o modo --ordem só mostra o que faria. Usa o `sips` do macOS (nenhuma instalação extra).
Depois, rode `node tools/gerar-indice.mjs` (com o site em localhost:8000) para o folheto e a busca enxergarem as imagens.
"""
import argparse, os, shutil, subprocess, sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
# ordem dos prompts C1..C18 em docs/prompts-gemini-ombro.md
IDS = ["delpos", "delant", "dellat", "supra", "infra", "redmen", "subesc", "redmai", "bic", "braq", "corac", "tric",
       "pecmai", "pecmen", "trapsup", "romb", "levesc", "lat"]
EXT = {".png", ".jpg", ".jpeg", ".webp"}
LARGURA = 1200

def dimensoes(p):
    out = subprocess.run(["sips", "-g", "pixelWidth", "-g", "pixelHeight", str(p)], capture_output=True, text=True).stdout
    v = {l.split(":")[0].strip(): int(l.split(":")[1]) for l in out.splitlines() if ":" in l and l.split(":")[1].strip().isdigit()}
    return v.get("pixelWidth", 0), v.get("pixelHeight", 0)

def converte(origem, destino):
    destino.parent.mkdir(parents=True, exist_ok=True)
    r = subprocess.run(["sips", "-s", "format", "jpeg", "-s", "formatOptions", "85", "--resampleWidth", str(LARGURA), str(origem), "--out", str(destino)],
                       capture_output=True, text=True)
    if r.returncode != 0:
        sys.exit("sips falhou em %s: %s" % (origem, r.stderr.strip()))

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("pasta", help="pasta com as imagens geradas")
    ap.add_argument("--saida", default=str(RAIZ / "ombro" / "img" / "alongamentos"), help="pasta de destino")
    ap.add_argument("--ordem", action="store_true", help="liga arquivos sem nome certo aos ids que faltam, na ordem dos prompts")
    ap.add_argument("--confirmar", action="store_true", help="com --ordem, executa de fato")
    a = ap.parse_args()
    pasta, saida = Path(a.pasta).expanduser(), Path(a.saida)
    if not pasta.is_dir():
        sys.exit("Pasta não encontrada: %s" % pasta)
    arquivos = sorted([p for p in pasta.iterdir() if p.suffix.lower() in EXT], key=lambda p: p.stat().st_mtime)
    por_id = {}
    sobra = []
    for p in arquivos:
        if p.stem.lower() in IDS and p.stem.lower() not in por_id:
            por_id[p.stem.lower()] = p
        else:
            sobra.append(p)
    ja = {i for i in IDS if (saida / (i + ".jpg")).exists()}
    faltam = [i for i in IDS if i not in por_id and i not in ja]
    if a.ordem and sobra:
        plano = list(zip(faltam, sobra))
        print("Ligação pela ordem dos prompts:")
        for i, p in plano:
            print("  %-8s <- %s" % (i, p.name))
        if len(sobra) != len(faltam):
            print("  (atenção: %d arquivos para %d alongamentos que faltam)" % (len(sobra), len(faltam)))
        if not a.confirmar:
            print("Nada foi alterado. Confira a lista e rode de novo com --confirmar.")
            return
        for i, p in plano:
            por_id[i] = p
        faltam = [i for i in faltam if i not in por_id]
    avisos = []
    for i, p in por_id.items():
        w, h = dimensoes(p)
        if w and h and abs(w / h - 4 / 3) > 0.12:
            avisos.append("%s: proporção %dx%d (o esperado é 4:3)" % (i, w, h))
        if w and w < 900:
            avisos.append("%s: só %d px de largura" % (i, w))
        converte(p, saida / (i + ".jpg"))
        print("ok  %-8s %s -> %s" % (i, p.name, (saida / (i + ".jpg")).relative_to(RAIZ) if saida.is_relative_to(RAIZ) else saida / (i + ".jpg")))
    for av in avisos:
        print("aviso:", av)
    prontos = sorted(i for i in IDS if (saida / (i + ".jpg")).exists())
    falta = [i for i in IDS if i not in prontos]
    print("\nProntos: %d de %d" % (len(prontos), len(IDS)))
    if falta:
        print("Faltam:", ", ".join(falta))
    if sobra and not a.ordem:
        print("Arquivos sem nome de alongamento (renomeie para <id>.png ou use --ordem):", ", ".join(p.name for p in sobra))
    if por_id:
        print("\nPróximo passo: node tools/gerar-indice.mjs (com o site em localhost:8000) para atualizar a busca e o folheto.")

main()
