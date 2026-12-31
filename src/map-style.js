// BOKU専用地図: OpenFreeMapのタイルと出典はそのままに、
// 紙色・墨色・暖色へ寄せ、九州の外側だけ静かに霧へ落とす。

const DAY = {
  paper: '#f4f1ea',
  land: '#f7f3ea',
  water: '#d9e2df',
  green: '#e2e7d8',
  building: '#e9e2d5',
  road: '#fffaf0',
  roadLine: '#d8d0bf',
  boundary: '#9b9280',
  ink: '#454139',
  halo: '#f7f3ea',
  fog: '#f4f1ea',
};

const NIGHT = {
  paper: '#111110',
  land: '#1b1b19',
  water: '#17201f',
  green: '#1d241d',
  building: '#24231f',
  road: '#34322c',
  roadLine: '#4a463d',
  boundary: '#777064',
  ink: '#d8d2c4',
  halo: '#111110',
  fog: '#0a0a0a',
};

function setPaint(map, layer, property, value) {
  try {
    if (layer.paint && Object.prototype.hasOwnProperty.call(layer.paint, property)) {
      map.setPaintProperty(layer.id, property, value);
    }
  } catch {}
}

export function styleBokuMap(map, night, outline) {
  const palette = night ? NIGHT : DAY;
  try {
    const layers = map.getStyle()?.layers || [];
    layers.forEach((layer) => {
      const id = layer.id.toLowerCase();
      if (layer.type === 'background') {
        setPaint(map, layer, 'background-color', palette.paper);
        return;
      }
      if (layer.type === 'fill') {
        if (/water|ocean|sea|lake|river/.test(id)) setPaint(map, layer, 'fill-color', palette.water);
        else if (/park|wood|forest|grass|landcover|vegetation/.test(id)) setPaint(map, layer, 'fill-color', palette.green);
        else if (/building/.test(id)) setPaint(map, layer, 'fill-color', palette.building);
        else if (/land|earth|residential|commercial|industrial/.test(id)) setPaint(map, layer, 'fill-color', palette.land);
        setPaint(map, layer, 'fill-outline-color', palette.roadLine);
        return;
      }
      if (layer.type === 'line') {
        if (/boundary|border|admin/.test(id)) {
          setPaint(map, layer, 'line-color', palette.boundary);
          setPaint(map, layer, 'line-opacity', night ? 0.72 : 0.62);
        } else if (/water|river|stream|canal/.test(id)) {
          setPaint(map, layer, 'line-color', palette.water);
        } else if (/road|highway|street|path|rail|transit/.test(id)) {
          setPaint(map, layer, 'line-color', /casing|outline/.test(id) ? palette.roadLine : palette.road);
          setPaint(map, layer, 'line-opacity', night ? 0.82 : 0.92);
        }
        return;
      }
      if (layer.type === 'symbol') {
        if (/poi|housenumber|airport|railway|transit|ferry/.test(id)) {
          try { map.setLayoutProperty(layer.id, 'visibility', 'none'); } catch {}
          return;
        }
        const placeLabel = /place|state|country|city|town|village|capital/.test(id);
        setPaint(map, layer, 'text-color', palette.ink);
        setPaint(map, layer, 'text-halo-color', palette.halo);
        setPaint(map, layer, 'text-halo-width', 1.15);
        setPaint(map, layer, 'text-opacity', placeLabel ? 0.72 : 0.42);
        setPaint(map, layer, 'icon-opacity', 0.38);
      }
    });

    // 九州の外側を霧にする。輪郭は少し外へ広げ、海岸近くの店を覆わない。
    const center = outline.reduce(
      (acc, [lng, lat]) => [acc[0] + lng / outline.length, acc[1] + lat / outline.length],
      [0, 0],
    );
    const expanded = outline.map(([lng, lat]) => [
      center[0] + (lng - center[0]) * 1.045,
      center[1] + (lat - center[1]) * 1.045,
    ]);
    const fogData = {
      type: 'Feature',
      geometry: {
        type: 'Polygon',
        coordinates: [
          [[124, 27], [136, 27], [136, 37], [124, 37], [124, 27]],
          [...expanded, expanded[0]],
        ],
      },
    };
    if (map.getSource('boku-kyushu-fog')) {
      map.getSource('boku-kyushu-fog').setData(fogData);
    } else {
      map.addSource('boku-kyushu-fog', { type: 'geojson', data: fogData });
    }
    if (!map.getLayer('boku-kyushu-fog')) {
      const firstSymbol = layers.find((layer) => layer.type === 'symbol')?.id;
      map.addLayer({
        id: 'boku-kyushu-fog',
        type: 'fill',
        source: 'boku-kyushu-fog',
        paint: { 'fill-color': palette.fog, 'fill-opacity': night ? 0.58 : 0.46 },
      }, firstSymbol);
    } else {
      map.setPaintProperty('boku-kyushu-fog', 'fill-color', palette.fog);
      map.setPaintProperty('boku-kyushu-fog', 'fill-opacity', night ? 0.58 : 0.46);
    }

    const outlineData = {
      type: 'Feature',
      geometry: { type: 'LineString', coordinates: [...outline, outline[0]] },
    };
    if (map.getSource('boku-kyushu-outline')) {
      map.getSource('boku-kyushu-outline').setData(outlineData);
    } else {
      map.addSource('boku-kyushu-outline', { type: 'geojson', data: outlineData });
    }
    if (!map.getLayer('boku-kyushu-outline')) {
      const firstSymbol = layers.find((layer) => layer.type === 'symbol')?.id;
      map.addLayer({
        id: 'boku-kyushu-outline',
        type: 'line',
        source: 'boku-kyushu-outline',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': night ? '#ffd68c' : '#8a7f6b',
          'line-width': 1.15,
          'line-opacity': night ? 0.5 : 0.42,
        },
      }, firstSymbol);
    }
  } catch {}
}
