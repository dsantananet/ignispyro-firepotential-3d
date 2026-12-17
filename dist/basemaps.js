/* Swap raster base layers without recreating terrain or analysis sources. */
(function(root){
'use strict';
const dgtBounds=[-9.60,36.85,-6.05,42.20];
const dgt=band=>({tiles:['https://geo.dgterritorio.gov.pt/wms/ortos2025?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=Ortos2025-'+band+'&STYLES=&FORMAT=image/png&TRANSPARENT=TRUE&SRS=EPSG:3857&WIDTH=256&HEIGHT=256&BBOX={bbox-epsg-3857}'],bounds:dgtBounds,maxzoom:19,attribution:'Fonte: Direção-Geral do Território (DGT) · Ortofotografia 2025 · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>'});
const definitions={
 topo:{name:'Topográfico',tiles:['https://a.tile.opentopomap.org/{z}/{x}/{y}.png'],maxzoom:17,attribution:'Dados © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, SRTM | Estilo © OpenTopoMap (CC BY-SA)'},
 street:{name:'OpenStreetMap'},
 'dgt-rgb':{name:'Ortofoto DGT 2025 · RGB',...dgt('RGB')},
 'dgt-irg':{name:'Ortofoto DGT 2025 · infravermelho',...dgt('IRG')},
 military:{name:'Militar · CIGeoE 1:500 000'}
};
const rasters=['topo','dgt-rgb','dgt-irg'];
const isDgt=key=>key==='dgt-rgb'||key==='dgt-irg';
async function install(map){
 const panel=document.getElementById('basemapPanel'),toggle=document.getElementById('basemapToggle');
 for(const key of rasters){map.addSource('base-'+key,{type:'raster',tileSize:256,...definitions[key]});map.addLayer({id:'base-'+key,type:'raster',source:'base-'+key,layout:{visibility:'none'}},'shade');}
 let militaryReady=false;try{const r=await fetch('data/cigeoe-itineraria.json',{signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error();const meta=await r.json();map.addSource('base-military',{type:'image',url:'data/cigeoe-itineraria.png',coordinates:meta.coordinates});map.addLayer({id:'base-military',type:'raster',source:'base-military',layout:{visibility:'none'},paint:{'raster-opacity':1}},'shade');militaryReady=true;}catch{panel.querySelector('[data-basemap=military]').disabled=true;}
 const select=key=>{
  for(const [name,id] of [['street','base'],...rasters.map(k=>[k,'base-'+k]),...(militaryReady?[['military','base-military']]:[])])map.setLayoutProperty(id,'visibility',name===key||name==='street'?'visible':'none');
  map.setPaintProperty('shade','hillshade-exaggeration',isDgt(key)?.12:key==='military'?0:.45);
  for(const button of panel.querySelectorAll('[data-basemap]'))button.setAttribute('aria-checked',String(button.dataset.basemap===key));
  document.getElementById('basemapName').textContent=definitions[key].name;document.getElementById('basemapCredit').hidden=key!=='military';document.getElementById('basemapNote').textContent=key==='military'?'CIGeoE · Portugal continental · escala regional 1:500 000. Cartas 1:25 000 e 1:50 000 sujeitas a licenciamento.':isDgt(key)?'Ortofotografia de Portugal continental. Fora da cobertura ou se a imagem falhar, mantém-se OpenStreetMap. Não altera CPS ou WindNinja.':'O mapa base não altera os cálculos CPS ou WindNinja.';
  try{localStorage.setItem('firepotential-basemap',key);}catch{}
 };
 toggle.onclick=()=>{panel.hidden=!panel.hidden;toggle.setAttribute('aria-expanded',String(!panel.hidden));};
 for(const button of panel.querySelectorAll('[data-basemap]'))button.onclick=()=>select(button.dataset.basemap);
 panel.onkeydown=e=>{const buttons=[...panel.querySelectorAll('[data-basemap]:not([disabled])')],keys=buttons.map(b=>b.dataset.basemap);let i=buttons.indexOf(document.activeElement);if(['ArrowRight','ArrowDown','ArrowLeft','ArrowUp'].includes(e.key)){e.preventDefault();i=(i+(e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:1)+keys.length)%keys.length;buttons[i].focus();select(keys[i]);}if(e.key==='Escape'){panel.hidden=true;toggle.setAttribute('aria-expanded','false');toggle.focus();}};
 let initial='street';try{initial=localStorage.getItem('firepotential-basemap')||initial;}catch{}const center=map.getCenter();
 if(initial==='satellite'||initial==='hybrid')initial=center.lng>=dgtBounds[0]&&center.lng<=dgtBounds[2]&&center.lat>=dgtBounds[1]&&center.lat<=dgtBounds[3]?'dgt-rgb':'street';
 if(initial==='esritopo')initial='topo'; if(initial==='gray')initial='street';
 select(Object.hasOwn(definitions,initial)&&(initial!=='military'||militaryReady)?initial:'street');
}
root.CPSBasemaps={install};
})(globalThis);
