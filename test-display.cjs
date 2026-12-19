const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const ctx={};vm.createContext(ctx);vm.runInContext(fs.readFileSync('test-vendor/turf-7.2.0.min.js','utf8'),ctx);const t=ctx.turf;
vm.runInContext(fs.readFileSync('dist/zones.js','utf8'),ctx);
const p=(id,coords)=>t.polygon([coords],{id,wind_ok:true,slope_ok:id==='a',sun_ok:true});
// A zig-zag shared internal boundary; exterior kept fixed.
const a=p('a',[[0,0],[.01,0],[.01,.003],[.012,.003],[.012,.006],[.01,.006],[.01,.01],[0,.01],[0,0]]);
const b=p('b',[[.01,0],[.02,0],[.02,.01],[.01,.01],[.01,.006],[.012,.006],[.012,.003],[.01,.003],[.01,0]]);
const features=[a,b],before=JSON.stringify(features),out=ctx.CPSPolygonDisplay.display(features,t);
console.log(out.metadata);assert.equal(JSON.stringify(features),before);assert.equal(out.features.length,2);
assert.equal(out.metadata.method,'shared_internal_arc_chaikin');
const union=fs=>t.union(t.featureCollection(fs));
assert.ok(Math.abs(t.area(union(features))-t.area(union(out.features)))<.01);
assert.ok(Math.abs(out.features.reduce((s,f)=>s+t.area(f),0)-t.area(union(out.features)))<.01);
for(let i=0;i<2;i++){assert.deepEqual(JSON.parse(JSON.stringify(out.features[i].properties)),features[i].properties);assert.ok(t.booleanValid(out.features[i]));}
const rect=t.polygon([[[0,0],[.001,0],[.001,.001],[0,.001],[0,0]]],{id:'small',wind_ok:true,slope_ok:true,sun_ok:true,alignment_mask:7,direction_reference:'fixed'});
const large=t.polygon([[[.001,0],[.021,0],[.021,.001],[.001,.001],[.001,0]]],{id:'large',wind_ok:true,slope_ok:false,sun_ok:true,alignment_mask:5,direction_reference:'fixed'});
const exact=ctx.CPSZones.aggregate([rect,large],[t.lineString([[0,0],[.01,0]],{from:'small',to:'large',shared_boundary_m:111})],t);
const d=ctx.CPSZones.dominant(exact,t,100);assert.equal(d.polygons.length,2);assert.deepEqual(Array.from(d.polygons,p=>p.properties.alignment_mask).sort(),[5,7]);
console.log('PASS display geometry and class preservation');
