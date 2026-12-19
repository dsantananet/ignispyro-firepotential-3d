const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8').replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
const license=read('vendor/topojson/topojson-server-3.0.1-LICENSE');
const header='/* Vendored TopoJSON server 3.0.1 / client 3.1.0; ISC license.\n'+license+'\n*/\n';
const bundle=header+'var PolygonTopology=(function(){var exports={},module={exports:exports},define=undefined;\n'+['topojson-server-3.0.1.min.js','topojson-client-3.1.0.min.js'].map(n=>read('vendor/topojson/'+n)+'\n').join('')+'return exports;})();\n'+read('source/polygon-display.js')+'\n'+read('source/zones-core.js');
fs.writeFileSync(path.join(root,'dist/zones.js'),bundle);
console.log('Built shared-boundary display bundle');
