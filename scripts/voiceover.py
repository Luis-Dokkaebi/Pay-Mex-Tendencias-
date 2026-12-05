#!/usr/bin/env python3
"""Locución TTS del video «Los 33 agentes» con Piper (local, sin API ni llaves).

Pasos:
  1. synth: sintetiza cada frase del guion, mide su duración y escribe
     src/video/voTimings.ts para que la línea de tiempo se ajuste al audio real.
  2. (volver a compilar y renderizar el video: la duración de las escenas cambió)
  3. mix: coloca cada clip en el segundo exacto de su subtítulo, normaliza el
     volumen y lo mezcla en el MP4.

Uso:
  python scripts/voiceover.py synth --voice es_MX-ald-medium.onnx --clips CARPETA
  python scripts/voiceover.py mix --clips CARPETA --video video/x.mp4 --out video/y.mp4 \
      [--audio-out public/audio/pay-mex-voz.m4a]

Requiere: pip install piper-tts (incluye numpy), ffmpeg y Node (npx vite-node).
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
TIMINGS_TS = ROOT / "src" / "video" / "voTimings.ts"
SILENCE_DB = -45.0  # umbral para recortar silencio al inicio y final de cada clip
EDGE_PAD_SEC = 0.04  # margen que se deja tras recortar


def load_plan() -> list[dict]:
    out = subprocess.run(
        ["npx", "vite-node", "scripts/vo-plan.ts"], cwd=ROOT, check=True, capture_output=True, text=True
    ).stdout
    plan = json.loads(out)
    if not plan:
        raise SystemExit("El plan de locución está vacío.")
    return plan


def clip_name(item: dict) -> str:
    return f"{item['scene']}-{item['index']:02d}.wav"


def read_wav(path: Path) -> tuple[np.ndarray, int]:
    with wave.open(str(path), "rb") as w:
        if w.getsampwidth() != 2 or w.getnchannels() != 1:
            raise SystemExit(f"{path}: se esperaba WAV mono de 16 bits.")
        data = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16)
        return data.astype(np.float32) / 32768.0, w.getframerate()


def write_wav(path: Path, samples: np.ndarray, rate: int) -> None:
    pcm = (np.clip(samples, -1.0, 1.0) * 32767.0).astype(np.int16)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(pcm.tobytes())


def trim(samples: np.ndarray, rate: int) -> np.ndarray:
    threshold = 10 ** (SILENCE_DB / 20)
    loud = np.flatnonzero(np.abs(samples) > threshold)
    if loud.size == 0:
        raise SystemExit("Un clip de TTS salió en silencio.")
    pad = int(EDGE_PAD_SEC * rate)
    return samples[max(loud[0] - pad, 0) : min(loud[-1] + pad, samples.size)]


def synth(args: argparse.Namespace) -> None:
    from piper import PiperVoice, SynthesisConfig

    voice = PiperVoice.load(args.voice)
    config = SynthesisConfig(length_scale=args.length_scale)
    clips = Path(args.clips)
    clips.mkdir(parents=True, exist_ok=True)
    scenes: dict[str, list[float]] = {}
    for item in load_plan():
        raw = clips / f"raw-{clip_name(item)}"
        with wave.open(str(raw), "wb") as w:
            voice.synthesize_wav(item["tts"], w, syn_config=config)
        samples, rate = read_wav(raw)
        samples = trim(samples, rate)
        write_wav(clips / clip_name(item), samples, rate)
        raw.unlink()
        seconds = round(samples.size / rate, 3)
        scenes.setdefault(item["scene"], []).append(seconds)
        print(f"{clip_name(item)}  {seconds:6.2f} s  {item['tts']}")

    body = {"voice": Path(args.voice).stem, "sentenceGapSec": args.gap, "scenes": scenes}
    TIMINGS_TS.write_text(
        "// Archivo generado por scripts/voiceover.py: no editar a mano.\n"
        "// Duración medida (segundos) de cada frase de la locución TTS, por escena.\n"
        "import type { VoTimings } from './timeline';\n\n"
        f"export const VO_TIMINGS: VoTimings | null = {json.dumps(body, indent=2, ensure_ascii=False)};\n",
        encoding="utf-8",
    )
    total = sum(sum(v) for v in scenes.values())
    print(f"Voz total: {total:.1f} s. Escrito {TIMINGS_TS.relative_to(ROOT)}. Vuelve a renderizar el video.")


def mix(args: argparse.Namespace) -> None:
    clips = Path(args.clips)
    plan = load_plan()
    first, rate = read_wav(clips / clip_name(plan[0]))
    video_sec = float(
        subprocess.run(
            ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", args.video],
            check=True, capture_output=True, text=True,
        ).stdout
    )
    track = np.zeros(int(video_sec * rate) + rate, dtype=np.float32)
    for item in plan:
        samples, clip_rate = read_wav(clips / clip_name(item))
        if clip_rate != rate:
            raise SystemExit("Todos los clips deben tener la misma frecuencia de muestreo.")
        at = int(round(item["start"] * rate))
        if at + samples.size > track.size:
            raise SystemExit(f"{clip_name(item)} termina después del video: ¿renderizaste tras synth?")
        track[at : at + samples.size] += samples
    track_path = clips / "voiceover.wav"
    write_wav(track_path, track, rate)
    subprocess.run(
        [
            "ffmpeg", "-v", "error", "-y", "-i", args.video, "-i", str(track_path),
            "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy",
            "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-ar", "48000", "-ac", "2",
            "-c:a", "aac", "-b:a", "160k", "-t", f"{video_sec:.3f}", "-movflags", "+faststart", args.out,
        ],
        check=True,
    )
    print(f"Mezclado: {args.out} ({len(plan)} frases, {video_sec:.1f} s)")
    if args.audio_out:
        Path(args.audio_out).parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(
            ["ffmpeg", "-v", "error", "-y", "-i", args.out, "-vn", "-c:a", "copy", "-movflags", "+faststart", args.audio_out],
            check=True,
        )
        print(f"Audio para el reproductor web: {args.audio_out}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("synth", help="sintetiza las frases y escribe voTimings.ts")
    s.add_argument("--voice", required=True, help="modelo .onnx de Piper (con su .onnx.json al lado)")
    s.add_argument("--clips", required=True, help="carpeta de salida de los clips WAV")
    s.add_argument("--length-scale", type=float, default=1.0, help=">1 habla más lento, <1 más rápido")
    s.add_argument("--gap", type=float, default=0.3, help="silencio entre frases de una escena (s)")
    m = sub.add_parser("mix", help="mezcla los clips en el MP4")
    m.add_argument("--clips", required=True)
    m.add_argument("--video", required=True)
    m.add_argument("--out", required=True)
    m.add_argument("--audio-out", help="además, guarda solo el audio (p. ej. public/audio/pay-mex-voz.m4a)")
    args = parser.parse_args()
    synth(args) if args.cmd == "synth" else mix(args)


if __name__ == "__main__":
    sys.exit(main())
