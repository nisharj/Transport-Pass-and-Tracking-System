export function buildMapHTML(
  coords: { lat: number; lng: number; stop: string }[],
  mid: { lat: number; lng: number },
  routeNum: string
): string {
  const waypoints = coords.map(c => `${c.lng},${c.lat}`).join(';');
  const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${waypoints}?overview=full&geometries=geojson`;

  const stopFeatures = JSON.stringify({
    type: 'FeatureCollection',
    features: coords.map((c, i) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [c.lng, c.lat] },
      properties: { name: c.stop, isFirst: i === 0, isLast: i === coords.length - 1 }
    }))
  });

  const fallbackCoords = JSON.stringify(coords.map(c => [c.lng, c.lat]));

  const js = `
function calcBearing(a, b) {
  var dL = (b[0]-a[0])*Math.PI/180;
  var la1 = a[1]*Math.PI/180, la2 = b[1]*Math.PI/180;
  var y = Math.sin(dL)*Math.cos(la2);
  var x = Math.cos(la1)*Math.sin(la2)-Math.sin(la1)*Math.cos(la2)*Math.cos(dL);
  return (Math.atan2(y,x)*180/Math.PI+360)%360;
}

function interpolate(coords, steps) {
  var out = [];
  for (var i = 0; i < coords.length - 1; i++) {
    var a = coords[i], b = coords[i+1];
    for (var s = 0; s < steps; s++) {
      var t = s / steps;
      out.push([a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t]);
    }
  }
  out.push(coords[coords.length-1]);
  return out;
}

window._locked = true;

var map = new maplibregl.Map({
  container: 'map',
  style: {
    version: 8,
    sources: { osm: { type: 'raster', tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], tileSize: 256, attribution: '' } },
    layers: [{ id: 'osm', type: 'raster', source: 'osm', paint: {
      'raster-brightness-min': 0.05,
      'raster-brightness-max': 0.38,
      'raster-saturation': -0.25,
      'raster-contrast': 0.12,
      'raster-hue-rotate': 205
    }}]
  },
  center: [${mid.lng}, ${mid.lat}],
  zoom: ${coords.length <= 2 ? 14 : 13},
  pitch: 50,
  bearing: 0,
  attributionControl: false
});

map.on('load', function() {

  // ── Stop markers ──
  var stops = ${stopFeatures};
  stops.features.forEach(function(f) {
    var props = f.properties;
    var el = document.createElement('div');
    el.style.cssText = 'display:flex;flex-direction:column;align-items:center;cursor:pointer';
    if (props.isFirst || props.isLast) {
      var color = props.isFirst ? '#0BAA65' : '#EF4444';
      el.innerHTML =
        '<div style="background:'+color+';color:#fff;font-size:10px;font-weight:800;padding:4px 8px;border-radius:12px;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,0.35);margin-bottom:3px;max-width:120px;overflow:hidden;text-overflow:ellipsis">'+props.name+'</div>' +
        '<svg width="22" height="28" viewBox="0 0 22 28"><path d="M11 0C5 0 0 5 0 11c0 8 11 17 11 17s11-9 11-17C22 5 17 0 11 0z" fill="'+color+'"/><circle cx="11" cy="11" r="5" fill="#fff"/></svg>';
    } else {
      el.innerHTML =
        '<div style="background:#fff;color:#176B87;font-size:9px;font-weight:700;padding:2px 6px;border-radius:8px;white-space:nowrap;box-shadow:0 1px 4px rgba(0,0,0,0.25);margin-bottom:2px;max-width:100px;overflow:hidden;text-overflow:ellipsis">'+props.name+'</div>' +
        '<div style="width:10px;height:10px;border-radius:50%;background:#176B87;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,0.3)"></div>';
    }
    new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat(f.geometry.coordinates).addTo(map);
  });

  // ── Bus marker ──
  var busEl = document.createElement('div');
  busEl.style.cssText = 'width:48px;height:48px;display:flex;align-items:center;justify-content:center;will-change:transform';
  busEl.innerHTML =
    '<div style="position:relative;width:48px;height:48px">' +
      '<div style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:72px;height:72px;border-radius:50%;background:rgba(23,107,135,0.15);border:1.5px solid rgba(23,107,135,0.35)"></div>' +
      '<svg width="48" height="48" viewBox="0 0 48 48" style="position:absolute;top:0;left:0;filter:drop-shadow(0 3px 6px rgba(0,0,0,0.5))">' +
        '<circle cx="24" cy="24" r="20" fill="#176B87" stroke="#fff" stroke-width="3"/>' +
        '<polygon points="24,10 34,34 24,28 14,34" fill="#fff"/>' +
        '<rect x="14" y="30" width="20" height="11" rx="5" fill="#153E5C"/>' +
        '<text x="24" y="39" font-family="Arial" font-weight="900" font-size="7" fill="#fff" text-anchor="middle">${routeNum}</text>' +
      '</svg>' +
    '</div>';

  window._busMarker = new maplibregl.Marker({ element: busEl, anchor: 'center', rotationAlignment: 'map' })
    .setLngLat([${mid.lng}, ${mid.lat}])
    .addTo(map);

  window._busLng = ${mid.lng};
  window._busLat = ${mid.lat};
  window._tLng   = ${mid.lng};
  window._tLat   = ${mid.lat};
  window._bearing = 0;
  window._camBearing = 0;
  window._busIdx = 0;
  window._paused = false;
  window._dense  = [];

  function startAnimation(routeCoords) {
    // Dense interpolation — 8 sub-points per road segment for smooth movement
    var dense = interpolate(routeCoords, 40);
    window._dense = dense;
    var TOTAL = dense.length;

    window._busLng = dense[0][0];
    window._busLat = dense[0][1];
    window._tLng   = dense[0][0];
    window._tLat   = dense[0][1];
    window._busMarker.setLngLat(dense[0]);

    setInterval(function() {
      if (window._paused) return;
      var next = window._busIdx + 1;
      if (next >= TOTAL) {
        window._paused = true;
        setTimeout(function() {
          window._busIdx = 0;
          window._busLng = dense[0][0];
          window._busLat = dense[0][1];
          window._tLng   = dense[0][0];
          window._tLat   = dense[0][1];
          map.getSource('travelled').setData({ type:'Feature', geometry:{ type:'LineString', coordinates:[dense[0],dense[0]] } });
          window._paused = false;
        }, 1500);
        return;
      }
      var cur = dense[window._busIdx];
      var nxt = dense[next];
      window._bearing = calcBearing(cur, nxt);
      window._tLng = nxt[0];
      window._tLat = nxt[1];
      window._busIdx = next;
      if (next % 5 === 0 || next === TOTAL - 1) {
        map.getSource('travelled').setData({
          type: 'Feature', geometry: { type: 'LineString', coordinates: dense.slice(0, next+1) }
        });
      }
    }, 120);
  }

  // ── Fetch real road route from OSRM ──
  fetch('${osrmUrl}')
    .then(function(r){ return r.json(); })
    .then(function(data) {
      var routeCoords = data.routes[0].geometry.coordinates; // [[lng,lat],...]
      var geojson = { type:'Feature', geometry: data.routes[0].geometry };

      map.addSource('route', { type:'geojson', data: geojson });
      map.addLayer({ id:'route-bg', type:'line', source:'route',
        layout:{'line-cap':'round','line-join':'round'},
        paint:{'line-color':'#176B87','line-width':10,'line-opacity':0.18}
      });
      map.addLayer({ id:'route-line', type:'line', source:'route',
        layout:{'line-cap':'round','line-join':'round'},
        paint:{'line-color':'#176B87','line-width':5,'line-opacity':0.95}
      });
      map.addSource('travelled', { type:'geojson', data:{ type:'Feature', geometry:{ type:'LineString', coordinates:[routeCoords[0],routeCoords[0]] } } });
      map.addLayer({ id:'travelled', type:'line', source:'travelled',
        layout:{'line-cap':'round','line-join':'round'},
        paint:{'line-color':'#0BAA65','line-width':5,'line-opacity':1}
      });

      startAnimation(routeCoords);
    })
    .catch(function() {
      // Fallback to straight lines if OSRM fails
      var fallback = ${fallbackCoords};
      var geojson = { type:'Feature', geometry:{ type:'LineString', coordinates: fallback } };
      map.addSource('route', { type:'geojson', data: geojson });
      map.addLayer({ id:'route-bg', type:'line', source:'route',
        layout:{'line-cap':'round','line-join':'round'},
        paint:{'line-color':'#176B87','line-width':10,'line-opacity':0.18}
      });
      map.addLayer({ id:'route-line', type:'line', source:'route',
        layout:{'line-cap':'round','line-join':'round'},
        paint:{'line-color':'#176B87','line-width':5,'line-opacity':0.95}
      });
      map.addSource('travelled', { type:'geojson', data:{ type:'Feature', geometry:{ type:'LineString', coordinates:[fallback[0],fallback[0]] } } });
      map.addLayer({ id:'travelled', type:'line', source:'travelled',
        layout:{'line-cap':'round','line-join':'round'},
        paint:{'line-color':'#0BAA65','line-width':5,'line-opacity':1}
      });
      startAnimation(fallback);
    });

  // ── rAF: smooth lerp + camera follow ──
  function frame() {
    var dlat = window._tLat - window._busLat;
    var dlng = window._tLng - window._busLng;
    window._busLat += dlat * 0.15;
    window._busLng += dlng * 0.15;
    window._busMarker.setLngLat([window._busLng, window._busLat]);
    window._busMarker.setRotation(window._bearing);
    var db = window._bearing - window._camBearing;
    if (db > 180) db -= 360;
    if (db < -180) db += 360;
    window._camBearing += db * 0.04;
    requestAnimationFrame(frame);
  }
  frame();

  setInterval(function() {
    if (!window._locked) return;
    map.easeTo({
      center: [window._busLng, window._busLat],
      bearing: window._camBearing,
      pitch: 50,
      zoom: ${coords.length <= 2 ? 15 : 14},
      duration: 900,
      easing: function(t){ return t*(2-t); }
    });
  }, 900);
});
`;

  const css = `
*{margin:0;padding:0;box-sizing:border-box}
html,body,#map{width:100%;height:100%;background:#0d1117}
.maplibregl-ctrl-attrib,.maplibregl-ctrl-logo{display:none!important}
#controls{
  position:absolute;bottom:24px;right:12px;
  display:flex;flex-direction:column;gap:8px;z-index:10;
}
.ctrl-btn{
  width:42px;height:42px;border-radius:14px;
  background:rgba(15,23,42,0.88);border:1px solid rgba(255,255,255,0.12);
  color:#fff;font-size:20px;font-weight:700;
  display:flex;align-items:center;justify-content:center;
  cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,0.4);
  user-select:none;-webkit-user-select:none;
}
.ctrl-btn.active{background:#176B87;border-color:#176B87;}
`;

  const controls = `
<div id="controls">
  <div class="ctrl-btn" id="btn-lock" title="Lock/Follow">🔓</div>
  <div class="ctrl-btn" id="btn-zoomin" title="Zoom In">+</div>
  <div class="ctrl-btn" id="btn-zoomout" title="Zoom Out">−</div>
</div>
<script>
  window._locked = true;
  var lockBtn = document.getElementById('btn-lock');
  lockBtn.textContent = '🔒';
  lockBtn.classList.add('active');
  lockBtn.addEventListener('click', function() {
    window._locked = !window._locked;
    lockBtn.textContent = window._locked ? '🔒' : '🔓';
    window._locked ? lockBtn.classList.add('active') : lockBtn.classList.remove('active');
  });
  document.getElementById('btn-zoomin').addEventListener('click', function() {
    map.zoomIn({ duration: 300 });
  });
  document.getElementById('btn-zoomout').addEventListener('click', function() {
    map.zoomOut({ duration: 300 });
  });
</scr` + `ipt>`;

  return (
    '<!DOCTYPE html><html><head>' +
    '<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">' +
    '<link rel="stylesheet" href="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css"/>' +
    '<script src="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js"></scr' + 'ipt>' +
    '<style>' + css + '</style>' +
    '</head><body><div id="map"></div>' +
    '<script>' + js + '</scr' + 'ipt>' +
    controls +
    '</body></html>'
  );
}
