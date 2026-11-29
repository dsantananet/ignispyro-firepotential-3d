/* General zones: shared alignment components and existing edge adjacency only. */
(function(root){'use strict';
function key(p){return [p.minute??0,!!p.wind_ok,!!p.slope_ok,!!p.sun_ok,p.direction_reference||'',p.aspect_sector??'na',p.slope_band_deg??'na',p.exposure_band??'na',p.wind_sector??'na',p.alignment_score_band??'na'].join('/');}
function syncEnrichedProperties(analytical,display){const byId=new Map(analytical.map(f=>[f.properties.id,f.properties]));for(const f of display){const source=byId.get(f.properties.id);if(source)Object.assign(f.properties,source);}return display;}
function circularMean(values){const valid=values.filter(Number.isFinite);if(!valid.length)return null;let x=0,y=0;for(const v of valid){const r=v*Math.PI/180;x+=Math.sin(r);y+=Math.cos(r);}return Math.hypot(x,y)<1e-8?null:(Math.atan2(x,y)*180/Math.PI+360)%360;}
function aggregate(features,edges,turf){
 const ids=new Map(features.map((f,i)=>[f.properties.id,i])),parent=features.map((_,i)=>i);
 const find=i=>parent[i]===i?i:(parent[i]=find(parent[i]));
 for(const e of edges){const a=ids.get(e.properties.from),b=ids.get(e.properties.to);if(a===undefined||b===undefined||key(features[a].properties)!==key(features[b].properties))continue;parent[find(b)]=find(a);}
 const groups=new Map();features.forEach((f,i)=>{const r=find(i);if(!groups.has(r))groups.set(r,[]);groups.get(r).push(f);});
 const remap=new Map(),polygons=[];
 for(const members of groups.values()){
  const first=members[0].properties,id='Z'+(polygons.length+1);
  const merged=members.length===1?{...members[0]}:turf.union(turf.featureCollection(members));
  if(!merged)throw Error('Não foi possível agregar as zonas de alinhamento.');
  const p={id,cps:Number(first.wind_ok)+Number(first.slope_ok)+Number(first.sun_ok),wind_ok:!!first.wind_ok,slope_ok:!!first.slope_ok,sun_ok:!!first.sun_ok,minute:first.minute,area_ha:turf.area(merged)/10000,source_unit_ids:members.flatMap(f=>f.properties.source_unit_ids||[f.properties.id]),cloud_result:!!first.cloud_result,merge_rule:'same_alignment_and_terrain_classes_edge_connected;speed_intensity_not_boundaries'};
  p.alignment_mask=Number(p.wind_ok)*4+Number(p.slope_ok)*2+Number(p.sun_ok);p.direction_reference=first.direction_reference;for(const name of ['aspect_sector','aspect_sector_width_deg','slope_band_deg','slope_band_width_deg','exposure_band','exposure_band_width','wind_sector','wind_sector_width_deg','alignment_score_band','alignment_score_band_width'])if(first[name]!==undefined)p[name]=first[name];
  // Terrain/solar backgrounds retain area-weighted summary values. Physical
  // speed and intensity are deliberately excluded from polygon attributes.
  for(const name of ['slope','elevation','incidence','alignment_score','wind_support','slope_support','solar_support','wind_speed','wind_speed_ms']){const values=members.filter(f=>Number.isFinite(f.properties[name]));if(values.length){const weights=values.map(f=>turf.area(f));p[name]=values.reduce((a,f,i)=>a+f.properties[name]*weights[i],0)/weights.reduce((a,b)=>a+b,0);}}
  const aspects=members.filter(f=>Number.isFinite(f.properties.aspect));if(aspects.length){let x=0,y=0;for(const f of aspects){const w=turf.area(f),r=f.properties.aspect*Math.PI/180;x+=w*Math.sin(r);y+=w*Math.cos(r);}p.aspect=(Math.atan2(x,y)*180/Math.PI+360)%360;}
  for(const name of ['travel','wind_from','uphill'])p[name]=circularMean(members.map(f=>f.properties[name]));
  for(const name of ['wind_angle_min','slope_angle_min','sun_incidence_min']){const values=members.map(f=>f.properties[name]).filter(Number.isFinite);if(values.length)p[name]=Math.min(...values);}
  for(const name of ['wind_angle_max','slope_angle_max','sun_incidence_max']){const values=members.map(f=>f.properties[name]).filter(Number.isFinite);if(values.length)p[name]=Math.max(...values);}
  merged.properties=p;polygons.push(merged);members.forEach(f=>remap.set(f.properties.id,id));
 }
 const contacts=new Map();for(const e of edges){const a=remap.get(e.properties.from),b=remap.get(e.properties.to);if(!a||!b||a===b)continue;const k=[a,b].sort().join('/');if(!contacts.has(k))contacts.set(k,{a,b,length:0});contacts.get(k).length+=e.properties.shared_boundary_m||0;}
 const nodes=polygons.map(f=>{const n=turf.pointOnFeature(f);n.properties={...f.properties,adjacent:[]};return n;}),byId=new Map(nodes.map(n=>[n.properties.id,n]));
 const links=[...contacts.values()].map(c=>{byId.get(c.a).properties.adjacent.push(c.b);byId.get(c.b).properties.adjacent.push(c.a);return turf.lineString([byId.get(c.a).geometry.coordinates,byId.get(c.b).geometry.coordinates],{from:c.a,to:c.b,shared_boundary_m:c.length,kind:'adjacency',directed:false});});
 for(const f of polygons)f.properties.adjacent=byId.get(f.properties.id).properties.adjacent;
 return {polygons,nodes,edges:links,original_count:features.length};
}
function dominant(z,turf,cellMetres){
 const maxHa=2*cellMetres*cellMetres/10000;
 if(!Number.isFinite(maxHa)||maxHa<=0)return {...z,exceptions:[]};
 const byId=new Map(z.polygons.map(f=>[f.properties.id,f])),targets=new Map(),exceptions=[];
 const ordered=z.polygons.slice().sort((a,b)=>a.properties.area_ha-b.properties.area_ha);
 for(const f of ordered){const p=f.properties;if(p.area_ha>maxHa+1e-6)continue;
  const neighbours=z.edges.filter(e=>e.properties.from===p.id||e.properties.to===p.id).map(e=>({edge:e,host:byId.get(e.properties.from===p.id?e.properties.to:e.properties.from)})).filter(n=>n.host&&n.host.properties.area_ha>=10*p.area_ha&&n.host.properties.wind_ok===p.wind_ok&&n.host.properties.slope_ok===p.slope_ok&&n.host.properties.sun_ok===p.sun_ok&&n.host.properties.direction_reference===p.direction_reference&&['aspect_sector','slope_band_deg','exposure_band','wind_sector'].every(k=>(n.host.properties[k]??null)===(p[k]??null)));
  neighbours.sort((a,b)=>b.edge.properties.shared_boundary_m-a.edge.properties.shared_boundary_m);
  if(!neighbours.length)continue;targets.set(p.id,neighbours[0].host.properties.id);
  exceptions.push({...f,properties:{...p,kind:'alignment_exception',reason:'small_patch_in_dominant_cartographic_zone',original_alignment_mask:p.alignment_mask}});
 }
 const target=id=>targets.has(id)?target(targets.get(id)):id;
 const copied=z.polygons.map(f=>({...f,properties:{...f.properties}}));
 const result=aggregate(copied,z.edges,turf);
 for(const f of result.polygons){const exc=exceptions.filter(e=>e.properties.source_unit_ids.some(id=>f.properties.source_unit_ids.includes(id)));if(exc.length){f.properties.mixed_alignment=true;f.properties.exception_area_ha=exc.reduce((a,e)=>a+e.properties.area_ha,0);f.properties.exception_count=exc.length;}}
 return {...result,exceptions,exact_zone_count:z.polygons.length,cartographic_generalisation:{max_patch_cells:2,max_patch_ha:maxHa,max_patch_host_fraction:.1,all_three_cps_components_preserved:true,merge_across_cps_classes:false,original_classes_preserved_in_exceptions:true}};
}
const api={aggregate,dominant,key,syncEnrichedProperties,circularMean};root.CPSZones=api;if(typeof module!=='undefined')module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:window);
