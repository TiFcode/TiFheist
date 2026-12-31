const fs=require("fs");let t=fs.readFileSync("node_modules/three/build/three.min.js","utf8");
const nl=t.indexOf("\n");if(t.startsWith("console.warn"))t="void 0,"+t.slice(nl+1);
let h=fs.readFileSync("src.html","utf8").replace("/*THREE*/",()=>t);
fs.writeFileSync("index.html",h);console.log(h.length)