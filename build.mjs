import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';

const pages = [
  { output: 'index.html', entry: 'src/home/index.js', template: 'src/home/shell.html', styles: 'src/home/styles.css' },
  { output: 'rackroom.html', entry: 'src/lab.js', template: 'src/shell.html' },
  { output: 'device-guide.html', entry: 'src/catalog/index.js', template: 'src/catalog/shell.html' },
  { output: 'labs.html', entry: 'src/practice/index.js', template: 'src/practice/shell.html', styles: 'src/practice/styles.css' },
];

async function assetUrl(path, type) {
  return 'data:' + type + ';base64,' + (await readFile(path)).toString('base64');
}

async function renderPage({ output, entry, template, styles }) {
  const [shell, scripts, stylesheet] = await Promise.all([
    readFile(template, 'utf8'),
    build({ entryPoints: [entry], bundle: true, minify: true, legalComments: 'inline', write: false }),
    styles ? readFile(styles, 'utf8') : '',
  ]);
  let html = shell.replace('/*STYLES*/', () => stylesheet);
  if (output === 'index.html') {
    const assets = await Promise.all([
      assetUrl('src/home/geist.woff2', 'font/woff2'),
      assetUrl('src/home/rack-preview.jpg', 'image/jpeg'),
      assetUrl('src/home/ports-preview.jpg', 'image/jpeg'),
    ]);
    html = html.replace('/*GEIST*/', () => assets[0])
      .replaceAll('/*RACK_PREVIEW*/', () => assets[1])
      .replace('/*PORT_PREVIEW*/', () => assets[2]);
  }
  return html.replace('/*BUNDLE*/', () => scripts.outputFiles[0].text);
}

await mkdir('outputs', { recursive: true });
await Promise.all(pages.map(async page => {
  await writeFile('outputs/' + page.output, await renderPage(page));
}));
