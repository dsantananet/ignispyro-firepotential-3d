/* Display only. Analytical geometry, classification and exported areas remain authoritative. */
(function(root){'use strict';
const cache=new WeakMap();
function display(features,turf,weight=.125){
 if(cache.has(features))return cache.get(features);
 const exact=()=>({features,metadata:{method:'analytical_boundaries',analytical_geometry_preserved:true}});
 let answer=exact();
 const retry=()=>weight>.015625?display(features,turf,weight/2):answer;
 const skip=reason=>{answer.metadata.refinement_skipped=reason;return retry();};
 try{
  if(!features.length||features.length>500||JSON.stringify(features).length>2500000)return answer;
  const topology=PolygonTopology.topology({coverage:JSON.parse(JSON.stringify({type:'FeatureCollection',features}))});
  const owners=topology.arcs.map(()=>new Set());
  function visit(value,owner){if(Array.isArray(value)){for(const v of value)visit(v,owner);}else owners[value<0?~value:value].add(owner);}
  topology.objects.coverage.geometries.forEach((g,i)=>visit(g.arcs,i));
  let changed=0;
  topology.arcs=topology.arcs.map((arc,i)=>{
   // Keep the outside boundary and holes exact, including the analysis-domain limit.
   if(owners[i].size!==2||arc.length<3)return arc;
   const out=[arc[0]];
   for(let j=0;j<arc.length-1;j++){
    const a=arc[j],b=arc[j+1];
    out.push([(1-weight)*a[0]+weight*b[0],(1-weight)*a[1]+weight*b[1]],[weight*a[0]+(1-weight)*b[0],weight*a[1]+(1-weight)*b[1]]);
   }
   out.push(arc[arc.length-1]);changed++;return out;
  });
  if(!changed)return answer;
  const candidate=PolygonTopology.feature(topology,topology.objects.coverage).features;
  let maxDrift=0;
  for(let i=0;i<candidate.length;i++){
   const originalJunctions=new Set(turf.kinks(features[i]).features.map(p=>p.geometry.coordinates.join(',')));
   const newCrossings=turf.kinks(candidate[i]).features.some(p=>!originalJunctions.has(p.geometry.coordinates.join(',')));
   if(!turf.booleanValid(candidate[i])||newCrossings)return skip('invalid_polygon');
   const area=turf.area(features[i]),drift=Math.abs(turf.area(candidate[i])-area)/area;
   if(!Number.isFinite(drift)||drift>.02)return skip('area_change');
   maxDrift=Math.max(maxDrift,drift);
   candidate[i].properties={...features[i].properties};
  }
  // Whole-coverage guard: no new overlaps or uncovered interior gaps.
  const union=fs=>fs.length===1?fs[0]:turf.union(turf.featureCollection(fs));
  const before=union(features),after=union(candidate);
  const sum=candidate.reduce((s,f)=>s+turf.area(f),0),area=turf.area(after);
  if(Math.abs(sum-area)>Math.max(.01,area*1e-8))return skip('overlap');
  const removed=turf.difference(turf.featureCollection([before,after]));
  const added=turf.difference(turf.featureCollection([after,before]));
  if((removed?turf.area(removed):0)+(added?turf.area(added):0)>Math.max(.01,turf.area(before)*1e-8))return skip('coverage_boundary');
  answer={features:candidate,metadata:{method:'shared_internal_arc_chaikin',iterations:1,weight,fixed_outer_boundary:true,fixed_junctions:true,analytical_geometry_preserved:true,max_relative_display_area_change:maxDrift,arcs:changed}};
 }catch(error){answer.metadata.refinement_skipped=error.message;/* Keep the complete analytical result. */}
 cache.set(features,answer);return answer;
}
root.CPSPolygonDisplay={display};
})(globalThis);
