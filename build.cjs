const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const esbuild = require('esbuild');
process.chdir(__dirname);

const res = esbuild.buildSync({
  entryPoints: ['game.js'],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2020'],
  write: false,
});

let js = res.outputFiles[0].text;
const voiceSource = fs.readFileSync('voice/voice_data.js', 'utf8');
const match = voiceSource.match(/export const VOICE_MP3_B64 = "([^"]*)";/);
if (!match) throw new Error('voice audio missing');
const voice = match[1].replace(/\\n/g, '');
const voiceWithNewlines = JSON.parse('"' + match[1] + '"');
let removed = 0;
for (const candidate of [voice, match[1], voiceWithNewlines]) {
  if (js.includes(candidate)) {
    js = js.split(candidate).join('');
    removed++;
  }
}
if (!removed) throw new Error('could not remove embedded voice from bundle');
if (!js.includes('__AMBIENCE_B64__')) throw new Error('ambience placeholder missing');
js = js.replace('__AMBIENCE_B64__', '');
const code = zlib.gzipSync(Buffer.from(js, 'utf8'), { level: 9 }).toString('base64');

const ambience = fs.readFileSync('audio/ambience-aac.b64', 'utf8').trim();

const wrap = s => (s.match(/.{1,4000}/g) || []).join('\n');
const loader = [
  '<script id="packed-code" type="application/octet-stream">', wrap(code), '</script>',
  '<script id="packed-voice" type="application/octet-stream">', wrap(voice), '</script>',
  '<script id="packed-ambience" type="application/octet-stream">', wrap(ambience), '</script>',
  '<script>(async()=>{try{const el=document.getElementById("packed-code");const bin=atob(el.textContent);const bytes=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);const text=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).text();el.remove();const s=document.createElement("script");s.textContent=text;document.body.appendChild(s);}catch(e){console.error(e);}})();</script>'
].join('\n');

const html = fs.readFileSync('shell.html', 'utf8').replace('<script>/*BUNDLE*/</script>', () => loader);
const outName = process.argv[2] || 'tifheist.html';
fs.writeFileSync(path.resolve(outName), html);
console.log('Built', outName, Buffer.byteLength(html), 'bytes');
