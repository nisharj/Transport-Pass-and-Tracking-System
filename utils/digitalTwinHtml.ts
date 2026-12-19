import { translate, type AppLanguage } from './i18n';

export function buildDigitalTwinHTML(language: AppLanguage = 'en'): string {
  const t = (value: string) => translate(value, language);
  const sensors = JSON.stringify([
    { name: "Weather Sensor",     lat: 11.018,  lng: 76.958, temperature: 31 },
    { name: "Traffic Sensor",     lat: 11.014,  lng: 76.952, temperature: 32 },
    { name: "Flood Sensor",       lat: 11.020,  lng: 76.960, temperature: 30 },
    { name: "Air Quality Sensor", lat: 11.011,  lng: 76.956, temperature: 31 },
  ].map(sensor => ({ ...sensor, name: t(sensor.name) })));

  const vehicles = JSON.stringify([
    { id: 1, lat: 11.015, lng: 76.950, route: "1A",  color: "#68C59A" },
    { id: 2, lat: 11.018, lng: 76.954, route: "6D",  color: "#E5B665" },
    { id: 3, lat: 11.012, lng: 76.958, route: "11",  color: "#68C59A" },
    { id: 4, lat: 11.020, lng: 76.955, route: "20C", color: "#D97873" },
    { id: 5, lat: 11.016, lng: 76.961, route: "33",  color: "#66C3C1" },
    { id: 6, lat: 11.009, lng: 76.953, route: "15B", color: "#66C3C1" },
  ]);

  const routes = JSON.stringify([
    { pts: [[11.0168,76.9558],[11.0100,76.9620],[11.0050,76.9600],[10.9897,76.9629]], color: "#68C59A" },
    { pts: [[11.0274,77.0278],[11.0021,77.0231],[11.0050,76.9600],[11.0168,76.9558]], color: "#E5B665" },
    { pts: [[10.9897,76.9629],[11.0100,76.9620],[11.0168,76.9558],[11.0274,77.0278]], color: "#D97873" },
  ]);

  const busSvgFn =
    "function makeBusSvg(color,label){" +
    "return '<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"52\" height=\"68\" viewBox=\"0 0 52 68\">' +" +
    "'<defs>' +" +
    "'<linearGradient id=\"bg\" x1=\"0\" y1=\"0\" x2=\"0.3\" y2=\"1\">' +" +
    "'<stop offset=\"0%\" stop-color=\"'+color+'\" stop-opacity=\"1\"/>' +" +
    "'<stop offset=\"100%\" stop-color=\"'+color+'\" stop-opacity=\"0.55\"/>' +" +
    "'</linearGradient>' +" +
    "'<linearGradient id=\"sd\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"0\">' +" +
    "'<stop offset=\"0%\" stop-color=\"'+color+'\" stop-opacity=\"0.4\"/>' +" +
    "'<stop offset=\"100%\" stop-color=\"'+color+'\" stop-opacity=\"0.15\"/>' +" +
    "'</linearGradient>' +" +
    "'<linearGradient id=\"tp\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"0\">' +" +
    "'<stop offset=\"0%\" stop-color=\"'+color+'\" stop-opacity=\"0.9\"/>' +" +
    "'<stop offset=\"100%\" stop-color=\"'+color+'\" stop-opacity=\"0.6\"/>' +" +
    "'</linearGradient>' +" +
    "'</defs>' +" +
    // 3D side face
    "'<polygon points=\"42,14 48,18 48,58 42,54\" fill=\"url(#sd)\"/>' +" +
    // 3D top face
    "'<polygon points=\"4,10 42,10 48,14 10,14\" fill=\"url(#tp)\"/>' +" +
    // Main body
    "'<rect x=\"4\" y=\"14\" width=\"38\" height=\"40\" rx=\"5\" fill=\"url(#bg)\"/>' +" +
    "'<rect x=\"4\" y=\"14\" width=\"38\" height=\"10\" rx=\"5\" fill=\"rgba(255,255,255,0.18)\"/>' +" +
    "'<rect x=\"4\" y=\"19\" width=\"38\" height=\"5\" fill=\"rgba(255,255,255,0.18)\"/>' +" +
    // Windows
    "'<rect x=\"6\" y=\"16\" width=\"8\" height=\"6\" rx=\"1.5\" fill=\"rgba(102,195,193,0.55)\"/>' +" +
    "'<rect x=\"17\" y=\"16\" width=\"8\" height=\"6\" rx=\"1.5\" fill=\"rgba(102,195,193,0.55)\"/>' +" +
    "'<rect x=\"28\" y=\"16\" width=\"10\" height=\"6\" rx=\"1.5\" fill=\"rgba(102,195,193,0.55)\"/>' +" +
    // Door
    "'<rect x=\"28\" y=\"27\" width=\"11\" height=\"14\" rx=\"2\" fill=\"rgba(0,0,0,0.3)\"/>' +" +
    // Route label
    "'<rect x=\"6\" y=\"27\" width=\"18\" height=\"11\" rx=\"2\" fill=\"rgba(0,0,0,0.3)\"/>' +" +
    "'<text x=\"15\" y=\"36\" font-family=\"Arial\" font-weight=\"900\" font-size=\"8\" fill=\"white\" text-anchor=\"middle\">'+label+'</text>' +" +
    // Lights
    "'<rect x=\"4\" y=\"40\" width=\"6\" height=\"3\" rx=\"1\" fill=\"#FFF176\" opacity=\"0.9\"/>' +" +
    "'<rect x=\"36\" y=\"40\" width=\"6\" height=\"3\" rx=\"1\" fill=\"#FFF176\" opacity=\"0.9\"/>' +" +
    // Wheels
    "'<circle cx=\"13\" cy=\"57\" r=\"6\" fill=\"#263238\"/>' +" +
    "'<circle cx=\"13\" cy=\"57\" r=\"4\" fill=\"#455A64\"/>' +" +
    "'<circle cx=\"13\" cy=\"57\" r=\"1.6\" fill=\"#90A4AE\"/>' +" +
    "'<circle cx=\"37\" cy=\"57\" r=\"6\" fill=\"#263238\"/>' +" +
    "'<circle cx=\"37\" cy=\"57\" r=\"4\" fill=\"#455A64\"/>' +" +
    "'<circle cx=\"37\" cy=\"57\" r=\"1.6\" fill=\"#90A4AE\"/>' +" +
    "'<polygon points=\"23,68 18,60 28,60\" fill=\"'+color+'\"/>' +" +
    "'</svg>';" +
    "}";

  const js =
    "var SENSORS=" + sensors + ";" +
    "var vehicles=" + vehicles + ";" +
    "var ROUTES=" + routes + ";" +
    "var map=L.map('map',{zoomControl:false,attributionControl:false}).setView([11.0168,76.9558],14);" +
    "L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,subdomains:'abc'}).addTo(map);" +
    // draw routes
    "ROUTES.forEach(function(r){" +
    "  L.polyline(r.pts,{color:r.color,weight:14,opacity:0.07,lineCap:'round'}).addTo(map);" +
    "  L.polyline(r.pts,{color:r.color,weight:4,opacity:0.55,lineCap:'round'}).addTo(map);" +
    "});" +
    // sensor icon
    "var sensorIcon=L.divIcon({html:'<div style=\"width:14px;height:14px;border-radius:50%;background:#66c3c1;box-shadow:0 0 10px #66c3c1,0 0 20px #66c3c1\"></div>',iconSize:[14,14],iconAnchor:[7,7],className:''});" +
    // sensors
    "SENSORS.forEach(function(s){" +
    "  L.marker([s.lat,s.lng],{icon:sensorIcon}).addTo(map)" +
    "  .bindPopup('<b>'+s.name+'</b><br>" + t('Temperature') + ": '+s.temperature+'C');" +
    "});" +
    // traffic zone
    "L.circle([11.016,76.955],{radius:450,color:'#e5b665',fillColor:'#e5b665',fillOpacity:0.12}).addTo(map).bindPopup('" + t('Traffic Simulation Zone') + "');" +
    // bus markers
    busSvgFn +
    "var vehicleMarkers=[];" +
    "vehicles.forEach(function(v){" +
    "  var svg=makeBusSvg(v.color,v.route);" +
    "  var icon=L.divIcon({html:svg,iconSize:[52,68],iconAnchor:[26,68],className:''});" +
    "  var m=L.marker([v.lat,v.lng],{icon:icon}).addTo(map);" +
    "  m.bindPopup('<b>" + t('Route') + " '+v.route+'</b><br>" + t('Status') + ": " + t('Active') + "');" +
    "  vehicleMarkers.push({marker:m,data:v});" +
    "});" +
    // animate vehicles
    "function updateVehicles(){" +
    "  vehicleMarkers.forEach(function(vm){" +
    "    vm.data.lat+=(Math.random()-0.5)*0.0004;" +
    "    vm.data.lng+=(Math.random()-0.5)*0.0004;" +
    "    vm.marker.setLatLng([vm.data.lat,vm.data.lng]);" +
    "  });" +
    "  document.getElementById('vehicleCount').innerText=vehicleMarkers.length;" +
    "}" +
    "setInterval(updateVehicles,1000);" +
    // animate sensor data
    "function updateSensorData(){" +
    "  var temp=(29+Math.random()*7).toFixed(1)+'C';" +
    "  document.getElementById('temperature').innerText=temp;" +
    "  var tl=" + JSON.stringify(['Low', 'Normal', 'High', 'Heavy'].map(value => t(value))) + ";" +
    "  document.getElementById('traffic').innerText=tl[Math.floor(Math.random()*tl.length)];" +
    "  var fl=" + JSON.stringify(['Low', 'Moderate', 'High'].map(value => t(value))) + ";" +
    "  document.getElementById('flood').innerText=fl[Math.floor(Math.random()*fl.length)];" +
    "  var al=" + JSON.stringify(['Good', 'Moderate', 'Poor'].map(value => t(value))) + ";" +
    "  document.getElementById('air').innerText=al[Math.floor(Math.random()*al.length)];" +
    "}" +
    "setInterval(updateSensorData,2000);" +
    // focus bus from RN
    "function focusBus(routeNo){" +
    "  vehicleMarkers.forEach(function(vm){" +
    "    if(vm.data.route===routeNo){" +
    "      map.setView([vm.data.lat,vm.data.lng],16,{animate:true});" +
    "      vm.marker.openPopup();" +
    "    }" +
    "  });" +
    "}" +
    "window.addEventListener('message',function(e){try{var m=JSON.parse(e.data);if(m.route)focusBus(m.route);}catch(err){}});" +
    "document.addEventListener('message',function(e){try{var m=JSON.parse(e.data);if(m.route)focusBus(m.route);}catch(err){}});";

  const css =
    "*{margin:0;padding:0;box-sizing:border-box}" +
    "body{background:#0c1c29;color:white;font-family:Arial,sans-serif;overflow:hidden}" +
    "html,body,#map{width:100%;height:100%}" +
    ".leaflet-control-attribution,.leaflet-control-zoom{display:none}" +
    ".leaflet-tile-pane{filter:invert(1) hue-rotate(180deg) brightness(0.85) saturate(1.15) contrast(0.9)}" +
    ".dashboard{position:absolute;top:180px;right:16px;width:200px;background:rgba(12,28,41,0.96);border:1px solid rgba(102,195,193,0.35);border-radius:16px;padding:16px;z-index:1000;box-shadow:0 8px 28px rgba(4,18,28,0.28)}" +
    "@media(max-width:970px),(max-height:610px){.dashboard{top:48%;transform:translateY(-50%);width:auto;padding:10px;max-height:26vh;overflow:auto}.dashboard[open]{width:180px}summary{cursor:pointer;font-size:12px;color:#8bd2ce}}" +
    ".dashboard summary{margin:0 0 10px;color:#8bd2ce;font-size:14px}" +
    ".metric{display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid rgba(255,255,255,0.08);font-size:12px}" +
    ".value{color:#8bd2ce;font-weight:bold}" +
    ".status{margin-top:10px;padding:8px;border-radius:8px;background:rgba(104,197,154,0.12);color:#68c59a;font-size:11px}";

  const dashboard =
    "<details class='dashboard'>" +
    "<summary>" + t('Live monitoring') + "</summary>" +
    "<div class='metric'><span>" + t('Vehicles') + "</span><span class='value' id='vehicleCount'>6</span></div>" +
    "<div class='metric'><span>" + t('Traffic') + "</span><span class='value' id='traffic'>" + t('Normal') + "</span></div>" +
    "<div class='metric'><span>" + t('Temperature') + "</span><span class='value' id='temperature'>31C</span></div>" +
    "<div class='metric'><span>" + t('Air Quality') + "</span><span class='value' id='air'>" + t('Good') + "</span></div>" +
    "<div class='metric'><span>" + t('Flood Risk') + "</span><span class='value' id='flood'>" + t('Low') + "</span></div>" +
    "<div class='status'>&#9679; " + t('Digital Twin Connected') + "</div>" +
    "</details>";

  return (
    "<!DOCTYPE html><html><head>" +
    "<meta name='viewport' content='width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no'>" +
    "<link rel='stylesheet' href='https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css'/>" +
    "<script src='https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js'></scr" + "ipt>" +
    "<style>" + css + "</style>" +
    "</head><body>" +
    "<div id='map'></div>" +
    dashboard +
    "<script>" + js + "</scr" + "ipt>" +
    "</body></html>"
  );
}
