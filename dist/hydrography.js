/* OSM waterway lines and Y-junctions for FirePotential opening candidates. */
(function(root){
'use strict';
const TYPES=new Set(['river','stream','canal','ditch','drain','tidal_channel']);
const CACHE=new Map(),TTL=15*60*1000;
const fc=features=>({type:'FeatureCollection',features});
function parseOverpass(data){
 if(!data||!Array.isArray(data.elements))throw new Error('Resposta Overpass inválida.');
 const nodes=new Map(),lines=[];
 for(const w of data.elements){
  if(w.type!=='way'||!TYPES.has(w.tags?.waterway)||!Array.isArray(w.nodes)||!Array.isArray(w.geometry)||w.nodes.length!==w.geometry.length||w.nodes.length<2)continue;
  const coords=w.geometry.map(p=>[Number(p.lon),Number(p.lat)]);
  if(coords.some(c=>!Number.isFinite(c[0])||!Number.isFinite(c[1])||Math.abs(c[0])>180||Math.abs(c[1])>90))continue;
  lines.push({type:'Feature',geometry:{type:'LineString',coordinates:coords},properties:{osm_way_id:String(w.id),waterway:w.tags.waterway,name:w.tags.name||null,source:'OpenStreetMap'}});
  for(let i=0;i<w.nodes.length;i++){
   const id=String(w.nodes[i]),rec=nodes.get(id)||{id,coordinates:coords[i],degree:0,branches:[],waterways:new Set(),way_ids:new Set()};
   rec.coordinates=coords[i];rec.waterways.add(w.tags.waterway);rec.way_ids.add(String(w.id));
   const neighbors=[];if(i>0)neighbors.push(coords[i-1]);if(i+1<w.nodes.length)neighbors.push(coords[i+1]);
   rec.degree+=neighbors.length;
   for(const c of neighbors)rec.branches.push({coordinate:c,way_id:String(w.id),waterway:w.tags.waterway});
   nodes.set(id,rec);
  }
 }
 const junctions=[];
 for(const n of nodes.values())if(n.degree>=3)junctions.push({type:'Feature',geometry:{type:'Point',coordinates:n.coordinates},properties:{id:'osm-node-'+n.id,node_id:n.id,degree:n.degree,branch_count:n.branches.length,branches:n.branches,waterways:[...n.waterways].sort(),way_ids:[...n.way_ids].sort(),kind:'waterway_y_junction',source:'OpenStreetMap',license:'ODbL'}});
 return {lines:fc(lines),junctions:fc(junctions),attribution:'© OpenStreetMap contributors',license:'ODbL'};
}
function makeQuery(bbox){
 if(!Array.isArray(bbox)||bbox.length!==4||bbox.some(x=>!Number.isFinite(Number(x))))throw new Error('Limites hidrográficos inválidos.');
 const [w,s,e,n]=bbox.map(Number);if(w>=e||s>=n||w< -180||e>180||s< -90||n>90)throw new Error('Limites hidrográficos fora do intervalo.');
 if((e-w)*(n-s)>0.08)throw new Error('Área demasiado extensa para consultar o serviço público OSM; reduza a zona.');
 return `[out:json][timeout:25];way["waterway"~"^(river|stream|canal|ditch|drain|tidal_channel)$"](${s},${w},${n},${e});out body geom;`;
}
async function load(bbox,{force=false,fetchImpl=root.fetch}={}){
 const query=makeQuery(bbox),key=bbox.map(v=>Number(v).toFixed(4)).join(',');
 const hit=CACHE.get(key);if(!force&&hit&&Date.now()-hit.time<TTL)return hit.value;
 const response=await fetchImpl('https://overpass-api.de/api/interpreter',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded;charset=UTF-8'},body:'data='+encodeURIComponent(query),signal:AbortSignal.timeout(25000)});
 if(!response.ok)throw new Error(`Linhas de água OSM indisponíveis (HTTP ${response.status}).`);
 const value={...parseOverpass(await response.json()),fetched_at:new Date().toISOString(),bbox};
 CACHE.set(key,{time:Date.now(),value});return value;
}
const api={parseOverpass,makeQuery,load,waterwayTypes:[...TYPES]};
root.CPSHydrography=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:window);
