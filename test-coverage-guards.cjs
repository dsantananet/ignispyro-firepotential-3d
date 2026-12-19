const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const ctx={};vm.createContext(ctx);vm.runInContext(fs.readFileSync('test-vendor/turf-7.2.0.min.js','utf8'),ctx);const t=ctx.turf;vm.runInContext(fs.readFileSync('dist/zones.js','utf8'),ctx);
const square=(x,y,id)=>t.polygon([[[x,y],[x+.001,y],[x+.001,y+.001],[x,y+.001],[x,y]]],{id,alignment_mask:id%8});
for(let n=2;n<=12;n++){
 const raw=[];for(let x=0;x<n;x++)for(let y=0;y<n;y++)raw.push(square(x*.001,y*.001,x*n+y));
 const before=JSON.stringify(raw),out=ctx.CPSPolygonDisplay.display(raw,t);assert.equal(JSON.stringify(raw),before);assert.equal(out.features.length,raw.length);
 for(let i=0;i<raw.length;i++){assert.equal(out.features[i].properties.alignment_mask,raw[i].properties.alignment_mask);assert.ok(t.booleanValid(out.features[i]));}
}
const hole=t.polygon([[[0,0],[.01,0],[.01,.01],[0,.01],[0,0]],[[.002,.002],[.002,.008],[.008,.008],[.008,.002],[.002,.002]]],{id:'hole'});
const o=ctx.CPSPolygonDisplay.display([hole],t);assert.equal(o.features[0].geometry.coordinates.length,2);assert.equal(t.area(o.features[0]),t.area(hole));
const limit=Array.from({length:501},(_,i)=>square(i*.001,0,i));assert.equal(ctx.CPSPolygonDisplay.display(limit,t).metadata.method,'analytical_boundaries');
console.log('PASS 649 grid polygons / 11 junction coverages, hole preservation and bounded fallback');
