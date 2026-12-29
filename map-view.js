import * as L from './vendor/leaflet/leaflet-src.esm.js';

const root = document.querySelector('#footprint-map');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let map, regionLayers = new Map(), markers = new Map(), route, traveler, animation, report, mode='year';
let mapReady = false, pendingReport;

async function initialize(data) {
  if(mapReady)return;mapReady=true;report=data;
  try {
    const response=await fetch('geo/provinces.geojson');
    if(!response.ok)throw new Error(`Basemap HTTP ${response.status}`);
    const geography=await response.json();
    map=L.map(root,{center:[38.2,116.5],zoom:6,minZoom:5,maxZoom:9,zoomControl:false,scrollWheelZoom:false,tapHold:false,attributionControl:true,maxBounds:[[27,98],[48,134]],maxBoundsViscosity:.8});
    L.control.zoom({position:'bottomright'}).addTo(map);
    L.control.scale({position:'bottomleft',imperial:false,maxWidth:90}).addTo(map);
    map.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>');
    map.attributionControl.addAttribution('<a href="https://www.geoboundaries.org/" target="_blank" rel="noopener">geoBoundaries</a> · 省级示意');
    map.createPane('grid');map.getPane('grid').style.zIndex=210;
    map.createPane('regions');map.getPane('regions').style.zIndex=320;
    map.createPane('routes');map.getPane('routes').style.zIndex=430;
    const grid=[];
    for(let latitude=28;latitude<=48;latitude+=2)grid.push([[latitude,98],[latitude,134]]);
    for(let longitude=98;longitude<=134;longitude+=2)grid.push([[27,longitude],[48,longitude]]);
    L.polyline(grid,{pane:'grid',color:'#30445d',weight:.6,opacity:.35,interactive:false}).addTo(map);
    L.geoJSON(geography,{pane:'regions',style:feature=>({color:feature.properties.visited?'#6d96ca':'#3b506b',weight:feature.properties.visited?1.5:.7,fillColor:feature.properties.visited?'#224c79':'#19293e',fillOpacity:feature.properties.visited?.78:.95}),onEachFeature(feature,layer){
      if(feature.properties.visited){regionLayers.set(feature.properties.label,layer);layer.on('click',()=>selectRegion(feature.properties.label));layer.on('mouseover',()=>layer.setStyle({fillColor:'#2e659a',weight:2}));layer.on('mouseout',()=>layer.setStyle({fillColor:'#224c79',weight:1.5}));}
      if(feature.properties.label && !feature.properties.visited){const center=layer.getBounds().getCenter();if(center.lat>30&&center.lat<44&&center.lng>107&&center.lng<124)L.marker(center,{interactive:false,icon:L.divIcon({className:'context-label',html:feature.properties.label.replace('自治区','').replace('省','').replace('市',''),iconSize:[80,20],iconAnchor:[40,10]})}).addTo(map);}
    }}).addTo(map);
    for(const region of report.regions){
      const layer=regionLayers.get(region.name);if(!layer)continue;
      const center=layer.getBounds().getCenter();
      const marker=L.marker(center,{keyboard:true,title:`${region.name}，${region.trips} 次已解析端点涉及的行程`,icon:L.divIcon({className:`region-marker${region.name==='北京市'?' main-marker':''}`,html:`<span class="marker-halo"></span><span class="marker-core"></span><span class="marker-name">${region.name.replace('省','').replace('市','')}<small>${region.trips} 次</small></span>`,iconSize:[22,22],iconAnchor:[11,11]})}).addTo(map);
      marker.on('click',()=>selectRegion(region.name));markers.set(region.name,marker);
    }
    const visitBounds=L.latLngBounds([...regionLayers.values()].flatMap(layer=>[layer.getBounds().getSouthWest(),layer.getBounds().getNorthEast()]));
    const reset=()=>{cancelAnimation();map.invalidateSize();map.fitBounds(visitBounds,{padding:innerWidth<760?[36,70]:[80,50],animate:!reduced.matches,maxZoom:6.3});};
    document.querySelector('#map-reset').addEventListener('click',reset);
    document.querySelectorAll('[data-region]').forEach(button=>button.addEventListener('click',()=>selectRegion(button.dataset.region)));
    document.querySelectorAll('[data-map-mode]').forEach(button=>button.addEventListener('click',()=>setMode(button.dataset.mapMode)));
    document.querySelector('#map-play').addEventListener('click',playRoute);
    new ResizeObserver(()=>{map.invalidateSize({pan:false});}).observe(root);
    new IntersectionObserver(entries=>{if(!entries[0].isIntersecting)cancelAnimation();},{threshold:.1}).observe(root);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelAnimation();});
    reset();setMode('year');
    root.dataset.ready='true';document.querySelector('#map-loading').hidden=true;
    window.yearbookMap={map,setMode,selectRegion,playRoute,getState:()=>({mode,regions:[...regionLayers.keys()],markers:markers.size,zoom:map.getZoom(),routePoints:route?.getLatLngs().length||0,playing:!!animation,version:L.version})};
  } catch(error){console.warn('Footprint map unavailable',error.message);root.dataset.ready='failed';document.querySelector('#map-loading').textContent='地图暂时没有加载完成，可刷新重试；左侧记录仍可阅读。';document.querySelectorAll('[data-map-mode], [data-region], #map-play, #map-reset').forEach(b=>b.disabled=true);}
}

function selectRegion(name){
  const layer=regionLayers.get(name),region=report.regions.find(item=>item.name===name);if(!layer||!region)return;
  cancelAnimation();
  map.fitBounds(layer.getBounds(),{padding:innerWidth<760?[35,50]:[75,65],animate:!reduced.matches,maxZoom:7.2});
  document.querySelectorAll('[data-region]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.region===name)));
  document.querySelector('#map-selection').textContent=`${name} · ${region.trips} 次已解析行程涉及这里`;
}

function setMode(value){
  mode=value;cancelAnimation();
  document.querySelectorAll('[data-map-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mapMode===value)));
  document.querySelectorAll('[data-region]').forEach(b=>b.setAttribute('aria-pressed','false'));
  if(route)map.removeLayer(route);if(traveler)map.removeLayer(traveler);route=undefined;traveler=undefined;
  document.querySelector('#map-play').hidden=value==='year';
  if(value==='trip'){
    const start=markers.get('山东省').getLatLng(),end=markers.get('北京市').getLatLng();
    const mid=L.latLng((start.lat+end.lat)/2,(start.lng+end.lng)/2+.7),points=[];
    for(let i=0;i<=100;i++){const t=i/100;points.push(L.latLng((1-t)**2*start.lat+2*(1-t)*t*mid.lat+t*t*end.lat,(1-t)**2*start.lng+2*(1-t)*t*mid.lng+t*t*end.lng));}
    route=L.polyline(points,{pane:'routes',color:'#efc6a6',weight:3,opacity:.92,dashArray:'7 8',interactive:false,className:'memory-route'}).addTo(map);
    traveler=L.circleMarker(start,{pane:'routes',radius:5,color:'#f9e4cc',fillColor:'#ffffff',fillOpacity:1,weight:3,interactive:false}).addTo(map);
    map.fitBounds(route.getBounds(),{padding:innerWidth<760?[75,95]:[130,85],animate:!reduced.matches,maxZoom:7});
    document.querySelector('#map-selection').textContent='2 月 21 日 · 山东至北京 · 353.0 公里单程记录';
  }else{
    const bounds=L.latLngBounds([...regionLayers.values()].flatMap(layer=>[layer.getBounds().getSouthWest(),layer.getBounds().getNorthEast()]));
    map.fitBounds(bounds,{padding:innerWidth<760?[36,70]:[80,50],animate:!reduced.matches,maxZoom:6.3});
    document.querySelector('#map-selection').textContent='北京、河北、山东 · 已解析的省级足迹';
  }
}

function cancelAnimation(){if(animation)cancelAnimationFrame(animation);animation=undefined;const button=document.querySelector('#map-play');if(button){button.disabled=false;button.textContent='播放旅途示意';}}
function playRoute(){
  if(mode!=='trip')setMode('trip');if(!route||!traveler)return;
  cancelAnimation();const points=route.getLatLngs();
  if(reduced.matches){traveler.setLatLng(points.at(-1));document.querySelector('#map-selection').textContent='山东至北京 · 已显示示意终点';return;}
  const button=document.querySelector('#map-play');button.disabled=true;button.textContent='正在回看这段旅途';
  const started=performance.now();
  const step=time=>{const progress=Math.min(1,(time-started)/6000);traveler.setLatLng(points[Math.round(progress*(points.length-1))]);if(progress<1)animation=requestAnimationFrame(step);else{animation=undefined;button.disabled=false;button.textContent='再看一遍';}};
  animation=requestAnimationFrame(step);
}

function start(data){pendingReport=data;const observer=new IntersectionObserver(entries=>{if(entries[0].isIntersecting){observer.disconnect();initialize(pendingReport);}},{rootMargin:'650px'});observer.observe(root);}
if(window.yearbookData)start(window.yearbookData);else window.addEventListener('yearbook:ready',event=>start(event.detail),{once:true});
