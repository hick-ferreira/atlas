#!/usr/bin/env python3
"""Monta tools/figuras/movimentos.json: uma pose por ângulo para as sequências de movimento do ombro.
Depois: node tools/figuras/gerar.mjs --specs tools/figuras/movimentos.json --saida membros-superiores/img/movimento --q 80"""
import json, math, pathlib

CORES_DEL = {n + ".r": "#e0563f" for n in ["Clavicular part of deltoid muscle", "Acromial part of deltoid muscle", "Scapular spinal part of deltoid muscle"]}
ABD_CORES = {**CORES_DEL, "Supraspinatus muscle.r": "#3b6fd0", "Infraspinatus muscle.r": "#27a068", "Teres minor muscle.r": "#9b4fd0", "Subscapularis muscle.r": "#e6b800"}
COT_CORES = {"Long head of biceps brachii.r": "#f08a24", "Short head of biceps brachii.r": "#f08a24", "Brachialis muscle.r": "#e8689c",
             "Long head of triceps brachii.r": "#3d5f94", "Lateral head of triceps brachii.r": "#3d5f94", "Medial head of triceps brachii.r": "#3d5f94"}
out = {}
for a in range(0, 151, 5):
    r = math.radians(a); d = [round(-math.sin(r), 4), round(-math.cos(r), 4), 0]
    out[f"abducao/{a:03d}"] = {"w": 800, "h": 600, "musculos": "todos", "opMusculos": 0.07, "cores": ABD_CORES,
        "pose": {"omoplata_r": {"sobe": round(0.15 * max(0, a - 30), 2)}, "braco_r": {"d1": d, "d2": d}},
        "cam": {"az": 0, "el": 3, "alvo": [-0.12, 1.4, 0], "altura": 1.2}}
for a in range(0, 146, 5):
    r = math.radians(a)
    out[f"cotovelo/{a:03d}"] = {"w": 800, "h": 600, "musculos": "todos", "opMusculos": 0.07, "cores": COT_CORES,
        "pose": {"braco_r": {"d1": [0, -1, 0], "d2": [0, round(-math.cos(r), 4), round(math.sin(r), 4)]}},
        "cam": {"az": -90, "el": 3, "alvo": [0, 1.12, 0.12], "altura": 0.8}}
pathlib.Path(__file__).with_name("movimentos.json").write_text(json.dumps(out, indent=0))
print(len(out), "quadros")
