import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const bundle = await build({
  absWorkingDir: process.cwd(),
  entryPoints: ['viewer.js'],
  write: false,
  minify: true,
  bundle: true,
  target: 'es2022',
  loader: { '.vert': 'text', '.frag': 'text', '.glsl': 'text', '.jpg': 'dataurl' },
});
const html = readFileSync('index.html', 'utf8')
  .replace(
    'FONT',
    readFileSync('../../../src/fonts/barlow-condensed-extrabold-italic.ttf').toString('base64'),
  )
  .replace('SCRIPT_HERE', () => bundle.outputFiles[0].text.replaceAll('</script', '<\\/script'));
mkdirSync('../dist', { recursive: true });
writeFileSync(
  '../dist/Zandobot.html',
  html +
    '\n<!-- Earth lights courtesy NASA Earth Observatory, Black Marble 2016, Joshua Stevens, Suomi NPP VIIRS data from Miguel Román, NASA GSFC.\n' +
    readFileSync('../node_modules/@babylonjs/core/license.md', 'utf8') +
    readFileSync('../../../src/fonts/OFL.txt', 'utf8') +
    '-->',
);
