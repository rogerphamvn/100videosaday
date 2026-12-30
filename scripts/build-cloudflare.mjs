import { mkdir, copyFile, readdir } from 'node:fs/promises';
const root = new URL('../', import.meta.url);
const allowed = ['index.html', 'styles.css', 'app.js', 'login.html', 'account.html', 'auth.css', 'auth.js', 'review.html', 'studio.html', 'studio.css', 'studio.js', 'studio-fonts.css', 'shared-shell.css', 'shared-shell.js', 'canvas-agent.css', 'canvas-agent.js', 'workflow.html', 'workflow.css', 'workflow.js', 'workflow-canvas.js', 'workflow-canvas.css', 'rd-report-parser.js', 'evg-handoff-ui.js', 'agent-bridge-ui.js', 'studio-views.css', 'studio-views.js', 'studio-atelier.css', 'studio-guided.css', 'studio-v4.css', 'studio-guided.js', 'studio-nightlab.css', 'studio-nightlab.js', 'angle-radar.css', 'angle-radar.js', 'winning-angles.json', 'onboarding-guide.js', 'motion-stage.js', 'rust-motion-engine.wasm', 'deliverables-export.js', 'video-clone-canvas.js', 'brand-performance-ui.js', 'caption-studio-ui.js', 'template-gallery.css', 'template-gallery-ui.js', 'legacy-redirect.html', 'legacy-redirect.js'];
const images = ['01-insight.png', '02-creative-lab.png', '03-remix.png', '04-video-studio.png'];
await mkdir(new URL('dist/', root), { recursive: true });
for (const name of await readdir(new URL('dist/', root))) {
  if (!allowed.includes(name) && name !== 'mockups' && name !== 'angle-media' && name !== 'fonts' && name !== 'voice-samples' && name !== 'style-previews') throw new Error(`Unexpected deploy asset: ${name}`);
}
for (const name of allowed) {
  await copyFile(new URL(`prototype-v2/${name}`, root), new URL(`dist/${name}`, root));
}
await mkdir(new URL('dist/mockups/', root), { recursive: true });
for (const name of await readdir(new URL('dist/mockups/', root))) {
  if (!images.includes(name)) throw new Error(`Unexpected deploy image: ${name}`);
}
for (const name of images) {
  await copyFile(new URL(`mockups/v2/${name}`, root), new URL(`dist/mockups/${name}`, root));
}
await mkdir(new URL('dist/angle-media/', root), { recursive: true });
const angleThumbs = (await readdir(new URL('prototype-v2/angle-media/', root))).filter((name) => /^[A-Za-z0-9_-]{4,60}\.(?:jpg|jpeg|webp|png|avif)$/u.test(name));
for (const name of await readdir(new URL('dist/angle-media/', root))) {
  if (!angleThumbs.includes(name)) throw new Error(`Unexpected angle thumbnail: ${name}`);
}
for (const name of angleThumbs) {
  await copyFile(new URL(`prototype-v2/angle-media/${name}`, root), new URL(`dist/angle-media/${name}`, root));
}
await mkdir(new URL('dist/fonts/', root), { recursive: true });
const fontFiles = (await readdir(new URL('prototype-v2/fonts/', root))).filter((name) => /^[0-9a-f]{10}\.woff2$/u.test(name));
for (const name of await readdir(new URL('dist/fonts/', root))) {
  if (!fontFiles.includes(name)) throw new Error(`Unexpected font asset: ${name}`);
}
for (const name of fontFiles) {
  await copyFile(new URL(`prototype-v2/fonts/${name}`, root), new URL(`dist/fonts/${name}`, root));
}
await mkdir(new URL('dist/voice-samples/', root), { recursive: true });
const voiceSamples = (await readdir(new URL('prototype-v2/voice-samples/', root)).catch(() => []))
  .filter((name) => /^[a-z0-9_-]{3,60}\.(?:mp3|wav)$/u.test(name));
for (const name of await readdir(new URL('dist/voice-samples/', root))) {
  if (!voiceSamples.includes(name)) throw new Error(`Unexpected voice sample asset: ${name}`);
}
for (const name of voiceSamples) {
  await copyFile(new URL(`prototype-v2/voice-samples/${name}`, root), new URL(`dist/voice-samples/${name}`, root));
}
let stylePreviewCount = 0;
for (const sub of ['muse', 'explainer', 'templates']) {
  await mkdir(new URL(`dist/style-previews/${sub}/`, root), { recursive: true });
  const files = (await readdir(new URL(`prototype-v2/style-previews/${sub}/`, root)).catch(() => []))
    .filter((name) => /^[a-z0-9_-]{3,90}\.(?:webp|jpg|mp4)$/u.test(name));
  for (const existing of await readdir(new URL(`dist/style-previews/${sub}/`, root))) {
    if (!files.includes(existing)) throw new Error(`Unexpected style preview asset: ${sub}/${existing}`);
  }
  for (const name of files) {
    await copyFile(new URL(`prototype-v2/style-previews/${sub}/${name}`, root), new URL(`dist/style-previews/${sub}/${name}`, root));
    stylePreviewCount += 1;
  }
}
console.log(`Prepared ${allowed.length} UI files, ${images.length} design concepts, ${angleThumbs.length} local angle thumbnails, ${fontFiles.length} self-hosted woff2 fonts, ${voiceSamples.length} VieNeu voice samples, and ${stylePreviewCount} product-agnostic style previews; no source docs or secrets.`);
