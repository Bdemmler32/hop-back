import { build } from 'esbuild'; import fs from 'node:fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2020', write: false, legalComments: 'none' });
const js = r.outputFiles[0].text.replaceAll('</script', '<\\/script');
const font = fs.readFileSync('node_modules/@fontsource-variable/grandstander/files/grandstander-latin-wght-normal.woff2').toString('base64');

fs.writeFileSync('index.html', fs.readFileSync('src/template.html', 'utf8').replace('__FONT__', () => font).replace('__JS__', () => js));
console.log((fs.statSync('index.html').size / 1024 | 0) + ' KB');
