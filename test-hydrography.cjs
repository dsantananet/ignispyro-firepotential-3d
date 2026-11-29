const assert=require('node:assert/strict');
const h=require('./dist/hydrography.js');
const way=(id,waterway,nodes,geometry)=>({type:'way',id,nodes,geometry:geometry.map(([lon,lat])=>({lon,lat})),tags:{waterway}});
const sample={elements:[
 way(1,'stream',[10,20,30],[[-7.1,40.2],[-7.099,40.2],[-7.098,40.2]]),
 way(2,'ditch',[40,20],[[-7.1,40.201],[-7.099,40.2]]),
 way(3,'river',[50,55],[[-7.101,40.2],[-7.102,40.2]]),
 way(4,'road',[60,70],[[-7.1,40.2],[-7.09,40.2]])
]};
const out=h.parseOverpass(sample);
assert.equal(out.lines.features.length,3);
assert.equal(out.junctions.features.length,1,'a Y node with three incident segments is identified');
assert.equal(out.junctions.features[0].properties.degree,3,'internal trunk contributes two branches and tributary one');
assert.equal(out.junctions.features[0].properties.branch_count,3);
assert.equal(out.junctions.features[0].geometry.coordinates[0],-7.099);
assert.ok(out.junctions.features[0].properties.branches.every(b=>Array.isArray(b.coordinate)));
assert.equal(h.parseOverpass({elements:[]}).junctions.features.length,0,'no waterways means no invented junctions');
assert.throws(()=>h.makeQuery([-7.1,40.2,-6.7,40.6]),/demasiado extensa/);
assert.match(h.makeQuery([-7.12,40.2,-7.1,40.22]),/waterway/);
console.log('Hydrography: OSM waterways, Y-junction topology and area guards passed.');
