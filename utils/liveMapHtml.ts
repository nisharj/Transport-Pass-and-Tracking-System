const BUS_SVG =
  "<svg xmlns='http://www.w3.org/2000/svg' width='60' height='80' viewBox='0 0 60 80'>" +
  "<defs>" +
  "<linearGradient id='bd' x1='0' y1='0' x2='0.3' y2='1'><stop offset='0%' stop-color='%230A8FFF'/><stop offset='100%' stop-color='%230452B8'/></linearGradient>" +
  "<linearGradient id='rf' x1='0' y1='0' x2='0.3' y2='1'><stop offset='0%' stop-color='%2300D4FF'/><stop offset='100%' stop-color='%230878E8'/></linearGradient>" +
  "<linearGradient id='sd' x1='0' y1='0' x2='1' y2='0'><stop offset='0%' stop-color='%230554C2'/><stop offset='100%' stop-color='%230340A0'/></linearGradient>" +
  "<linearGradient id='tp' x1='0' y1='0' x2='1' y2='0'><stop offset='0%' stop-color='%2300C6FF'/><stop offset='100%' stop-color='%230878E8'/></linearGradient>" +
  "<filter id='sh'><feDropShadow dx='0' dy='5' stdDeviation='5' flood-color='%230452B8' flood-opacity='0.8'/></filter>" +
  "</defs>" +
  "<ellipse cx='30' cy='77' rx='18' ry='4' fill='rgba(4,82,184,0.4)'/>" +
  "<polygon points='48,18 54,22 54,68 48,64' fill='url(%23sd)'/>" +
  "<polygon points='6,12 48,12 54,16 12,16' fill='url(%23tp)'/>" +
  "<rect x='6' y='16' width='42' height='48' rx='6' fill='url(%23bd)' filter='url(%23sh)'/>" +
  "<rect x='6' y='16' width='42' height='12' rx='6' fill='url(%23rf)'/>" +
  "<rect x='6' y='22' width='42' height='6' fill='url(%23rf)'/>" +
  "<rect x='8' y='17' width='3' height='46' rx='1.5' fill='rgba(255,255,255,0.1)'/>" +
  "<rect x='9' y='19' width='11' height='7' rx='2' fill='%23B3E5FC' opacity='0.9'/>" +
  "<rect x='24' y='19' width='9' height='7' rx='2' fill='%23B3E5FC' opacity='0.9'/>" +
  "<rect x='36' y='19' width='10' height='7' rx='2' fill='%23B3E5FC' opacity='0.9'/>" +
  "<rect x='10' y='20' width='3' height='2' rx='1' fill='white' opacity='0.55'/>" +
  "<rect x='25' y='20' width='3' height='2' rx='1' fill='white' opacity='0.55'/>" +
  "<rect x='37' y='20' width='3' height='2' rx='1' fill='white' opacity='0.55'/>" +
  "<rect x='37' y='30' width='10' height='20' rx='3' fill='rgba(0,0,0,0.28)'/>" +
  "<rect x='38' y='31' width='4' height='18' rx='2' fill='rgba(255,255,255,0.08)'/>" +
  "<rect x='9' y='30' width='24' height='14' rx='4' fill='rgba(0,0,0,0.35)'/>" +
  "<text x='21' y='41' font-family='Arial' font-weight='900' font-size='9' fill='white' text-anchor='middle'>335</text>" +
  "<rect x='6' y='46' width='8' height='4' rx='2' fill='%23FFF176' opacity='0.95'/>" +
  "<rect x='46' y='46' width='8' height='4' rx='2' fill='%23FFF176' opacity='0.95'/>" +
  "<rect x='6' y='56' width='7' height='3' rx='1.5' fill='%23FF6B6B' opacity='0.9'/>" +
  "<rect x='47' y='56' width='7' height='3' rx='1.5' fill='%23FF6B6B' opacity='0.9'/>" +
  "<circle cx='16' cy='66' r='7' fill='%23162032'/><circle cx='16' cy='66' r='5' fill='%23263C52'/><circle cx='16' cy='66' r='2.2' fill='%2390A4AE'/><circle cx='16' cy='66' r='0.9' fill='%23CFD8DC'/>" +
  "<circle cx='44' cy='66' r='7' fill='%23162032'/><circle cx='44' cy='66' r='5' fill='%23263C52'/><circle cx='44' cy='66' r='2.2' fill='%2390A4AE'/><circle cx='44' cy='66' r='0.9' fill='%23CFD8DC'/>" +
  "<polygon points='30,80 24,70 36,70' fill='%230452B8'/>" +
  "</svg>";

const CSS =
  "*{margin:0;padding:0;box-sizing:border-box}" +
  "html,body,#map{width:100%;height:100%;background:#0a0f1e}" +
  ".leaflet-control-attribution,.leaflet-control-zoom{display:none}" +
  ".leaflet-tile-pane{filter:invert(1) hue-rotate(200deg) brightness(0.78) saturate(2) contrast(0.88)}" +
  "@keyframes pulse{0%{transform:translate(-50%,-50%) scale(0.6);opacity:1}100%{transform:translate(-50%,-50%) scale(3.6);opacity:0}}" +
  "@keyframes bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}" +
  ".bw{position:relative;width:60px;height:80px;will-change:transform;filter:drop-shadow(0 10px 24px rgba(8,120,232,1)) drop-shadow(0 2px 8px rgba(0,0,0,1))}" +
  ".pr{position:absolute;top:42%;left:50%;width:90px;height:90px;border-radius:50%;border:2.5px solid rgba(8,120,232,0.95);animation:pulse 1.6s ease-out infinite;pointer-events:none}" +
  ".pr2{position:absolute;top:42%;left:50%;width:58px;height:58px;border-radius:50%;border:2px solid rgba(0,220,255,0.8);animation:pulse 1.6s ease-out infinite 0.55s;pointer-events:none}" +
  ".sl{background:rgba(8,15,35,0.82);color:#e2e8f0;font-size:10px;font-weight:700;padding:3px 8px;border-radius:6px;border:1px solid rgba(100,160,255,0.25);white-space:nowrap;font-family:Arial,sans-serif;backdrop-filter:blur(4px)}";

const JS = `
var coords=[[12.9172,77.6228],[12.9250,77.6150],[12.9400,77.6050],[12.9500,77.5900],[12.9600,77.5800],[12.9700,77.5700],[12.9767,77.5713]];
var names=['Silk Board','Central Silk Board',"St. John's",'Lalbagh','Minerva Circle','KR Market','Majestic'];
var map=L.map('map',{zoomControl:false,attributionControl:false,preferCanvas:true}).setView([12.9320,77.6100],15);
window.map=map;
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,subdomains:'abc',keepBuffer:4}).addTo(map);
L.polyline(coords,{color:'rgba(8,120,232,0.06)',weight:42,lineCap:'round'}).addTo(map);
L.polyline(coords,{color:'rgba(8,120,232,0.14)',weight:26,lineCap:'round'}).addTo(map);
window.travelledLine=L.polyline(coords.slice(0,3),{color:'#00e676',weight:6,lineCap:'round',lineJoin:'round'}).addTo(map);
window.routeLine=L.polyline(coords.slice(2),{color:'#2196f3',weight:5,lineCap:'round',lineJoin:'round',dashArray:'10,8'}).addTo(map);
coords.forEach(function(c,i){
  var f=i===0,l=i===coords.length-1;
  if(f||l){
    L.circleMarker(c,{radius:12,fillColor:f?'#00e676':'#f44336',color:'#fff',weight:3,fillOpacity:1}).addTo(map);
  } else {
    L.circleMarker(c,{radius:6,fillColor:'#90a4ae',color:'#0a0f1e',weight:2,fillOpacity:1}).addTo(map);
  }
  L.marker(c,{icon:L.divIcon({html:'<div class="sl">'+names[i]+'</div>',className:'',iconAnchor:[-10,-4]}),interactive:false}).addTo(map);
});
var busIcon=L.divIcon({html:'<div class="bw"><div class="pr"></div><div class="pr2"></div>` + BUS_SVG + `</div>',iconSize:[60,80],iconAnchor:[30,80],className:''});
window.busMarker=L.marker(coords[0],{icon:busIcon,zIndexOffset:1000}).addTo(map);
var _lat=coords[0][0],_lng=coords[0][1];
var _vLat=0,_vLng=0,_heading=0,_targetHeading=0;
var segIdx=0,prog=0,_lastT=performance.now();
function lerp(a,b,t){return a+(b-a)*t;}
function angleLerp(a,b,t){var d=b-a;while(d>180)d-=360;while(d<-180)d+=360;return a+d*t;}
function tick(now){
  var dt=Math.min((now-_lastT)/1000,0.05);_lastT=now;
  prog+=dt*0.012;
  if(prog>=1){prog=0;segIdx=(segIdx+1)%(coords.length-1);}
  var tLat=lerp(coords[segIdx][0],coords[segIdx+1][0],prog);
  var tLng=lerp(coords[segIdx][1],coords[segIdx+1][1],prog);
  var stiff=14,damp=8;
  _vLat+=((tLat-_lat)*stiff-_vLat*damp)*dt;
  _vLng+=((tLng-_lng)*stiff-_vLng*damp)*dt;
  _lat+=_vLat*dt;_lng+=_vLng*dt;
  if(Math.abs(_vLat)>0.000001||Math.abs(_vLng)>0.000001){
    _targetHeading=Math.atan2(_vLng,_vLat)*180/Math.PI;
  }
  _heading=angleLerp(_heading,_targetHeading,0.1);
  var el=window.busMarker.getElement();
  if(el){
    var bw=el.querySelector('.bw');
    if(bw){
      var bob=Math.sin(now/700)*5;
      bw.style.transform='translateY('+bob+'px) rotate('+(_heading-90)+'deg)';
    }
  }
  window.busMarker.setLatLng([_lat,_lng]);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
`;

export function buildLiveMapHTML(): string {
  return (
    "<!DOCTYPE html><html><head>" +
    "<meta name='viewport' content='width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no'>" +
    "<link rel='stylesheet' href='https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css'/>" +
    "<script src='https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js'></scr" + "ipt>" +
    "<style>" + CSS + "</style>" +
    "</head><body><div id='map'></div>" +
    "<script>" + JS + "</scr" + "ipt>" +
    "</body></html>"
  );
}
