#!/usr/bin/env node
// Renderiza video.html a MP4 fotograma por fotograma (determinista) con Playwright y ffmpeg.
// Uso:
//   npm run build && npx vite preview --port 4173 &
//   node scripts/render-video.cjs http://localhost:4173 video/pay-mex-33-agentes.mp4
//   node scripts/render-video.cjs http://localhost:4173 video/stills --stills 5,30,55
// Requisitos: playwright (con Chromium) y ffmpeg en el PATH.
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

async function main() {
  const [base, out, flag, list] = process.argv.slice(2);
  if (!base || !out) throw new Error('Uso: render-video.cjs <url-base> <salida.mp4 | carpeta> [--stills s1,s2]');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${base.replace(/\/$/, '')}/video.html?render=1`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__videoReady === true, null, { timeout: 30000 });
  const meta = await page.evaluate(() => window.__video);
  const frameEl = async (n) => { await page.evaluate((k) => window.__setFrame(k), n); };

  if (flag === '--stills') {
    fs.mkdirSync(out, { recursive: true });
    for (const s of (list || '').split(',').filter(Boolean).map(Number)) {
      await frameEl(Math.min(meta.totalFrames - 1, Math.round(s * meta.fps)));
      await page.screenshot({ path: path.join(out, `still-${String(s).padStart(5, '0')}s.jpg`), type: 'jpeg', quality: 85 });
    }
  } else {
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out.replace(/\.mp4$/, '.srt'), meta.srt);
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(meta.fps), '-c:v', 'mjpeg', '-i', '-',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '24', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
    const done = new Promise((resolve, reject) => ff.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg salió con ${code}`)))));
    for (let n = 0; n < meta.totalFrames; n += 1) {
      await frameEl(n);
      const buf = await page.screenshot({ type: 'jpeg', quality: 90 });
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
      if (n % 300 === 0) process.stdout.write(`fotograma ${n}/${meta.totalFrames}\n`);
    }
    ff.stdin.end();
    await done;
  }
  await browser.close();
  process.stdout.write(`${JSON.stringify({ frames: meta.totalFrames, fps: meta.fps, logo: meta.logo, errors })}\n`);
  if (errors.length) process.exitCode = 1;
}

main().catch((e) => { process.stderr.write(`${e.stack || e}\n`); process.exit(1); });
