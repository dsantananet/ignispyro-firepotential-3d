(function(root){
'use strict';
const cache=new Map(),onNAS=location.pathname.startsWith('/firepotential/');
let currentResult=null;
async function json(url,options){const r=await fetch(url,options);let d;try{d=await r.json();}catch{throw Error('Motor web indisponível.');}if(!r.ok){const messages={explicit_origin_required:'Escolha um ponto, coordenadas ou um polígono para a origem.',origin_outside_extent_or_invalid:'A origem deve ser válida e ficar dentro da zona escolhida.',outside_forecast_window:'Escolha uma hora dentro da previsão disponível (até seis dias).',invalid_direction_reference:'Escolha vento local ou um azimute entre 0° e 359°.',outside_terrain_coverage:'Relevo disponível apenas entre as latitudes -84.8° e 84.8°.',antimeridian_split_or_invalid_longitude:'Verifique a longitude. Zonas que cruzem o meridiano 180° devem ser divididas.',domain_limit_24km:'Escolha uma zona com menos de 24 km por lado.',two_active_jobs_limit:'Já há dois cálculos ativos. Abra um resultado guardado ou aguarde a conclusão.',github_connection_missing:'A ligação GitHub do NAS não está configurada.',github_authorization_required:'O administrador precisa de renovar a ligação GitHub do motor.',github_unavailable:'O serviço de cálculo GitHub está temporariamente indisponível.',login_required:'Entra na tua conta IGNISPYRO para calcular.',simulation_access_required:'A tua conta precisa de acesso ao simulador.'};throw Error(messages[d.error]||d.error||'Motor indisponível.');}return d;}
function requestFor({origin,radius,time,hours=1,travel_mode='wind',travel_bearing}){const b=turf.bbox(origin),lat=(b[1]+b[3])/2,dy=radius/111.32,dx=dy/Math.cos(lat*Math.PI/180);return {bbox:[b[0]-dx,b[1]-dy,b[2]+dx,b[3]+dy],time,hours,vegetation:'grass',origin:origin.geometry,travel_mode,...(travel_mode==='fixed'?{travel_bearing}: {})};}
async function session(){const s=await json('/api/me');if(!s.authenticated)throw Error('Entre no portal para calcular.');return s;}
async function calculate(scenario,status){
 const q=requestFor(scenario),key=JSON.stringify(q);if(cache.has(key)){currentResult=cache.get(key);return {...currentResult.field,cloud_job_id:currentResult.job_id};}
 if(!onNAS)throw Error('Abra esta zona no motor web do NAS. Os cálculos serão feitos no GitHub.');
 const s=await session(),created=await json('/api/firepotential/jobs',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':s.csrf},body:JSON.stringify(q),signal:AbortSignal.timeout(15000)});
 for(let i=0;i<180;i++){
  const job=await json('/api/firepotential/jobs/'+created.id,{signal:AbortSignal.timeout(15000)});status(job.message);
  if(job.status==='failed')throw Error(job.message);
  if(job.status==='completed'){
   const result=await json('/api/firepotential/jobs/'+created.id+'/result',{signal:AbortSignal.timeout(30000)});
   if(Date.parse(result.field.valid_time)!==Date.parse(q.time)||!result.field.features?.length)throw Error('Resultado fora da hora pedida.');
   currentResult=result;cache.set(key,result);if(cache.size>8)cache.delete(cache.keys().next().value);return {...result.field,cloud_job_id:result.job_id};
  }await new Promise(r=>setTimeout(r,10000));
 }throw Error('O trabalho continua no GitHub. Consulte os resultados guardados no portal.');
}
async function refreshJobs(){if(!onNAS)return;const data=await json('/api/firepotential/jobs');const select=document.getElementById('savedJob');select.replaceChildren();for(const job of data.jobs){const option=document.createElement('option');option.value=job.id;const b=job.bbox,area=Array.isArray(b)&&b.length===4?`${((b[1]+b[3])/2).toFixed(3)}°, ${((b[0]+b[2])/2).toFixed(3)}° · `:'';option.textContent=`${area}${String(job.valid_time||job.created_at).slice(0,16).replace('T',' ')} · ${job.hours||'?'}h · ${job.status}`;option.disabled=job.status!=='completed';select.append(option);}document.getElementById('savedCloud').hidden=false;document.getElementById('openSaved').disabled=!data.jobs.some(j=>j.status==='completed');}
async function getSaved(id){if(!/^[a-f0-9-]{36}$/.test(id))throw Error('Resultado inválido.');currentResult=await json('/api/firepotential/jobs/'+id+'/result');return currentResult;}
async function refreshHealthStatus(info,attempt=0){
 const health=await json('/api/firepotential/status');info.textContent=health.github_connected===true?'Motor web: GitHub ligado; resultados e ligações na base de dados do NAS.':health.github_check_pending?'A verificar a ligação ao motor. Os resultados guardados continuam disponíveis.':health.github_error==='github_authorization_required'?'O administrador precisa de renovar a ligação GitHub do motor.':health.github_configured?'O serviço de cálculo GitHub está temporariamente indisponível.':'Ligação GitHub do NAS por configurar.';
 if(health.github_check_pending&&attempt<5)setTimeout(()=>refreshHealthStatus(info,attempt+1).catch(()=>{}),2000);
}
async function initialize(){
 const form=document.getElementById('cloudConnection'),info=document.getElementById('ninjaInfo');
 if(!onNAS)return;
 document.getElementById('openLocal').hidden=true;
 form.hidden=true;
 try{const actor=await session();form.hidden=!(actor.user?.administrator===true&&actor.administrationGranted===true);await refreshHealthStatus(info);await refreshJobs();
 }catch(error){info.textContent=error.message||'Motor web temporariamente indisponível.';}
 form.addEventListener('submit',async e=>{e.preventDefault();const input=document.getElementById('githubConnectionToken'),message=document.getElementById('connectionStatus');try{const s=await session();await json('/api/firepotential/connection',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':s.csrf},body:JSON.stringify({token:input.value}),signal:AbortSignal.timeout(30000)});message.textContent='Ligação verificada e guardada no NAS. Já pode gerar a análise.';info.textContent='GitHub ligado · cálculo remoto · resultados na base de dados.';}catch(error){message.textContent=error.message;}finally{input.value='';}});
}
root.CPSNinja={calculate,requestFor,initialize,refreshJobs,getSaved,getResult:()=>currentResult,onNAS};
})(globalThis);
