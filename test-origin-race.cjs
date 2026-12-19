const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
for(const app of ['dist']){
 const s=fs.readFileSync(app+'/app.js','utf8');const fn=s.slice(s.indexOf('function updateOrigin(){'),s.indexOf('function setMode(',s.indexOf('function updateOrigin(){')));
 const nodes={},context={ready:false,busy:false,origin:{geometry:{type:'Point',coordinates:[-8,40]}},marker:null,map:{getSource:()=>undefined},turf:{centroid:f=>f},$:id=>nodes[id]??(nodes[id]={}),showSolar(){},document:{createElement:()=>({})},maplibregl:{Marker:class{setLngLat(){return this}addTo(){return this}remove(){}}}};
 vm.createContext(context);vm.runInContext(fn,context);context.updateOrigin();assert.equal(nodes.generate.disabled,true);assert.equal(nodes.originName.textContent,'40.000°, -8.000°');
 let rendered=0;context.ready=true;context.map.getSource=()=>({setData:()=>rendered++});context.fc=features=>({type:'FeatureCollection',features});context.updateOrigin();assert.equal(nodes.generate.disabled,false);assert.equal(rendered,1);console.log('PASS origin before/after load: '+app);
}
