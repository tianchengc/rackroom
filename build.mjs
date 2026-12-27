import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';

const template = await readFile('src/shell.html', 'utf8');
const { outputFiles } = await build({
  entryPoints: ['src/lab.js'],
  bundle: true,
  minify: true,
  legalComments: 'inline',
  write: false,
});

await mkdir('outputs', { recursive: true });
await writeFile('outputs/rackroom.html', template.replace('/*BUNDLE*/', () => outputFiles[0].text));
