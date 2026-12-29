import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
export async function buildPreview(folder, file, { name, pilot, icon, extra = '', style = '' }) {
  const root = fileURLToPath(new URL('.', folder));
  const bundle = await build({
    absWorkingDir: root,
    entryPoints: ['viewer.js'],
    write: false,
    minify: true,
    bundle: true,
    target: 'es2022',
    loader: { '.vert': 'text', '.frag': 'text', '.glsl': 'text', '.jpg': 'dataurl' },
  });
  const html = readFileSync(new URL('index.html', import.meta.url), 'utf8')
    .replaceAll('{{name}}', name)
    .replace('{{title}}', name.toUpperCase())
    .replace('{{pilotTitle}}', pilot ? ` · ${pilot}` : '')
    .replace('{{pilotLabel}}', pilot ? `<small>${icon ?? ''}${pilot}</small>` : '')
    .replace('{{extra}}', extra)
    .replace('{{style}}', style)
    .replace(
      'FONT',
      readFileSync(root + '../../../src/fonts/barlow-condensed-extrabold-italic.ttf').toString(
        'base64',
      ),
    )
    .replace('SCRIPT_HERE', () => bundle.outputFiles[0].text.replaceAll('</script', '<\\/script'));
  mkdirSync(root + '../dist', { recursive: true });
  writeFileSync(
    root + '../dist/' + file + '.html',
    html +
      '\n<!-- Earth lights courtesy NASA Earth Observatory, Black Marble 2016, Joshua Stevens, Suomi NPP VIIRS data from Miguel Román, NASA GSFC.\n' +
      readFileSync(root + '../node_modules/@babylonjs/core/license.md', 'utf8') +
      readFileSync(root + '../../../src/fonts/OFL.txt', 'utf8') +
      '-->',
  );
}
