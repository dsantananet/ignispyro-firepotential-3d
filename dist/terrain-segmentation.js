/* Deterministic classes for finer CPS terrain polygons. */
(function(root){
'use strict';
function sector(value,width){if(!Number.isFinite(value)||!Number.isFinite(width)||width<=0)throw new Error('Invalid sector input');return Math.floor(((((value%360)+360)%360+width/2)%360)/width);}
function signature(c,options={}){
 const aspectWidth=options.aspectWidth||90,slopeWidth=options.slopeWidth||10,exposureWidth=options.exposureWidth||0.3,windWidth=options.windWidth||90;
 const mask=c?.align?.mask,slope=c?.t?.slope,aspect=c?.t?.aspect,incidence=c?.align?.incidence,windFrom=c?.align?.wind_from;
 if(![mask,slope,aspect,incidence,windFrom].every(Number.isFinite))throw new Error('Terrain alignment fields missing');
 const aspectSector=sector(aspect,aspectWidth),slopeBand=Math.floor(Math.max(0,slope)/slopeWidth),exposureBand=Math.floor(Math.min(0.999999,Math.max(0,incidence))/exposureWidth),windSector=sector(windFrom,windWidth);
 const scoreBand=Number.isFinite(c?.align?.alignment_score)?Math.floor(Math.min(99.999,c.align.alignment_score)/20):'legacy';
 return [mask,aspectSector,slopeBand,exposureBand,windSector,scoreBand].join(':');
}
function classes(c,options={}){
 const aspectWidth=options.aspectWidth||90,slopeWidth=options.slopeWidth||10,exposureWidth=options.exposureWidth||0.3,windWidth=options.windWidth||90;
 return {aspect_sector:sector(c.t.aspect,aspectWidth),aspect_sector_width_deg:aspectWidth,slope_band_deg:Math.floor(Math.max(0,c.t.slope)/slopeWidth)*slopeWidth,slope_band_width_deg:slopeWidth,exposure_band:Math.floor(Math.min(0.999999,Math.max(0,c.align.incidence))/exposureWidth),exposure_band_width:exposureWidth,wind_sector:sector(c.align.wind_from,windWidth),wind_sector_width_deg:windWidth,alignment_score_band:Number.isFinite(c.align.alignment_score)?Math.floor(Math.min(99.999,c.align.alignment_score)/20):null,alignment_score_band_width:20};
}
const api={sector,signature,classes};root.CPSSegmentation=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:window);
