import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const read = (path) => readFileSync(path, 'utf8');
for (const live of [true, false]) {
  const result = await build({
    define: { PRODUCTION: String(live) },
    entryPoints: [live ? 'live.js' : 'preview.js'],
    bundle: true,
    minify: true,
    write: false,
    target: 'es2022',
    metafile: true,
    loader: { '.jpg': 'dataurl', '.glsl': 'text', '.vert': 'text', '.frag': 'text' },
  });
  if (
    Object.keys(result.metafile.inputs).some(
      (s) => /[/]three[./]|vendor[/]three/.test(s) || (live && s.endsWith('snapshot.json')),
    )
  ) {
    throw Error('Unexpected engine or demo data in the bundle');
  }
  const credits = [
    'Earth lights courtesy of NASA Earth Observatory, Black Marble 2016, Joshua Stevens, Suomi NPP VIIRS data from Miguel Román, NASA GSFC. https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/',
    read('node_modules/@babylonjs/core/license.md'),
    read('../../src/fonts/OFL.txt'),
  ].join('\n');
  const html = read('../../index.html')
    .replace(
      '<!-- MODES -->',
      live
        ? '<div id="modes"><button id="standingsBtn">Standings</button><button id="hangarBtn">Edit ship</button><button id="manageBtn">Join</button></div>'
        : read('simulation.html').split('\n')[0],
    )
    .replace('<!-- TOOLS -->', live ? '' : read('simulation.html').split('\n').slice(1).join('\n'))
    .replace('<!-- LIVE -->', live ? read('live.html') : '')
    .replace(
      'FLIGHT_STYLE',
      () => read('flight.css') + (live ? read('editor.css') + read('live.css') : ''),
    )
    .replace(
      'FONT',
      readFileSync('../../src/fonts/barlow-condensed-extrabold-italic.ttf').toString('base64'),
    )
    .replace('SCRIPT_HERE', () => result.outputFiles[0].text.replaceAll('</script', '<\\/script'));
  mkdirSync('dist', { recursive: true });
  writeFileSync(live ? 'dist/index.html' : 'dist/Babylon.html', html + '\n<!-- ' + credits + '\n-->');
}
