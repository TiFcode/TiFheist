const fs = require('fs');
const esbuild = require('esbuild');

const res = esbuild.buildSync({
  entryPoints: ['game.js'],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2020'],
  write: false,
});

const js = res.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = fs.readFileSync('shell.html', 'utf8').replace('/*BUNDLE*/', () => js);
const outName = process.argv[2] || 'tifheist.html';
fs.writeFileSync(outName, html);
console.log('Built', outName, html.length, 'bytes');
