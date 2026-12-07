// Baut eine einzelne, eigenständige HTML-Datei (index.html) aus src/.
// Aufruf: node build.mjs   (esbuild muss erreichbar sein: ESBUILD=/pfad/zu/esbuild oder im PATH)
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const esbuild = process.env.ESBUILD || 'esbuild';
const js = execFileSync(esbuild, [join(root, 'src/main.js'), '--bundle', '--format=iife', '--target=es2020', '--minify-syntax', '--minify-whitespace', '--legal-comments=none'], { encoding: 'utf8', maxBuffer: 64 << 20 });
const css = readFileSync(join(root, 'src/style.css'), 'utf8');
const tpl = readFileSync(join(root, 'dev.html'), 'utf8');
const body = tpl.slice(tpl.indexOf('<!--BODY-->') + 11, tpl.indexOf('<!--/BODY-->'));
const version = (readFileSync(join(root, 'src/main.js'), 'utf8').match(/VERSION = '([^']+)'/) || [])[1] || '';
const html = `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="description" content="Fahlmark – ein 2.5D-Pixel-Dark-Fantasy-RPG mit Lifeboard">
<title>Fahlmark</title>
<style>${css}</style>
</head>
<body>
${body}
<script>${js.replace(/<\/script/gi, '<\\/script')}</script>
<!-- Fahlmark ${version} -->
</body>
</html>
`;
writeFileSync(join(root, 'index.html'), html);
console.log('index.html gebaut:', (html.length / 1024).toFixed(1), 'KB', version);
