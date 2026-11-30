import React, { useEffect, useRef, useState } from 'react';
import { Box, Button, Typography } from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import { useDomain, useDomainData } from './DomainContext';
import { QueryState } from './shared';
const colors = [
  '#568b22',
  '#2878a4',
  '#a05f23',
  '#8752a5',
  '#1d8a79',
  '#be4675',
];
function CoverageMap({ rows }) {
  const container = useRef(null),
    controls = useRef({ map: null, projects: new Map(), all: null }),
    [error, setError] = useState(''),
    [tilesFailed, setTilesFailed] = useState(false);
  useEffect(() => {
    let map,
      cancelled = false;
    setError('');
    setTilesFailed(false);
    import('leaflet')
      .then((L) => {
        if (cancelled) return;
        map = L.map(container.current, { scrollWheelZoom: false, maxZoom: 22 });
        L.tileLayer(
          process.env.REACT_APP_MAP_TILE_URL ||
            'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
          {
            attribution:
              process.env.REACT_APP_MAP_ATTRIBUTION ||
              '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
            maxZoom: 22,
            maxNativeZoom: 19,
          }
        )
          .on('tileerror', () => {
            if (!cancelled) setTilesFailed(true);
          })
          .addTo(map);
        const layers = L.featureGroup();
        const markers = L.layerGroup().addTo(map);
        map.on('zoomend', () => {
          if (map.getZoom() >= 17) map.removeLayer(markers);
          else if (!map.hasLayer(markers)) markers.addTo(map);
        });
        rows.forEach((row, index) => {
          if (!row.geometry) return;
          const color = colors[index % colors.length];
          const label = document.createElement('span');
          label.textContent = row.name;
          L.geoJSON(row.geometry, {
            style: { color, weight: 3, fillOpacity: 0.22 },
          })
            .bindTooltip(label)
            .addTo(layers);

          const polygons =
            row.geometry.type === 'Polygon'
              ? [row.geometry.coordinates]
              : row.geometry.type === 'MultiPolygon'
              ? row.geometry.coordinates
              : [];
          const firstRing = polygons[0]?.[0];
          if (firstRing?.length)
            controls.current.projects.set(
              row.id,
              L.latLngBounds(firstRing.map(([lon, lat]) => [lat, lon]))
            );
          polygons.forEach((polygon) => {
            const coordinate = polygon[0]?.[0];
            if (!coordinate) return;
            const position = [coordinate[1], coordinate[0]];
            const markerLabel = document.createElement('span');
            markerLabel.textContent = row.name + ' — click to zoom to coverage';
            L.circleMarker(position, {
              radius: 6,
              color,
              fillColor: color,
              fillOpacity: 0.85,
              weight: 2,
            })
              .bindTooltip(markerLabel)
              .on('click', () => map.setView(position, 22))
              .addTo(markers);
          });
        });
        layers.addTo(map);
        const bounds = layers.getBounds();
        controls.current = {
          map,
          projects: controls.current.projects,
          all: bounds,
        };
        if (bounds.isValid())
          map.fitBounds(bounds, { padding: [25, 25], maxZoom: 16 });
        else map.setView([0, 0], 2);
        map.invalidateSize();
      })
      .catch(() => {
        if (!cancelled) setError('The project map could not be loaded.');
      });
    return () => {
      cancelled = true;
      if (map) map.remove();
      controls.current = { map: null, projects: new Map(), all: null };
    };
  }, [rows]);
  return (
    <>
      {error && <Alert severity="error">{error}</Alert>}
      {tilesFailed && (
        <Alert severity="info">
          Background tiles are unavailable. Project coverage outlines are still
          shown.
        </Alert>
      )}
      <Box mb={1} display="flex" flexWrap="wrap" style={{ gap: 8 }}>
        <Button
          size="small"
          variant="outlined"
          onClick={() => {
            const c = controls.current;
            if (c.map && c.all?.isValid())
              c.map.fitBounds(c.all, { padding: [25, 25], maxZoom: 22 });
          }}
        >
          Show all coverage
        </Button>
        {rows
          .filter((row) => row.geometry?.coordinates?.length)
          .map((row) => (
            <Button
              key={row.id}
              size="small"
              variant="outlined"
              onClick={() => {
                const c = controls.current,
                  b = c.projects.get(row.id);
                if (c.map && b?.isValid())
                  c.map.fitBounds(b, { padding: [25, 25], maxZoom: 22 });
              }}
            >
              Focus {row.name}
            </Button>
          ))}
      </Box>
      <Typography variant="caption" display="block">
        Dots keep small coverage areas visible at overview zoom. Click a dot to
        inspect its outline. Focus jumps to one recorded area of a project; dots
        do not represent individual captures.
      </Typography>
      <div
        ref={container}
        role="region"
        aria-label="Organization project coverage map"
        style={{
          height: 420,
          width: '100%',
          background: '#f1f3ef',
          borderRadius: 4,
        }}
      />
    </>
  );
}
export default function ProjectCoverageMap() {
  const domain = useDomain(),
    query = useDomainData(
      '/dashboard/project-coverage',
      {},
      Boolean(domain.organizationId)
    );
  const rows = query.data?.rows || [],
    mapped = rows.filter(
      (row) => row.geometry && row.geometry.coordinates?.length
    );
  return (
    <>
      <Typography component="h2" variant="h6">
        Project map
      </Typography>
      <Typography variant="body2" color="textSecondary" paragraph>
        Recorded coverage from project tracking sessions. These outlines are not
        defined project boundaries or a measurement of planted area.
      </Typography>
      {!domain.organizationId ? (
        <Alert severity="info">
          Select an organization to view its projects on the map.
        </Alert>
      ) : (
        <>
          <QueryState query={query} />
          {query.isSuccess &&
            (mapped.length ? (
              <>
                <CoverageMap rows={rows} />
                <Box mt={2}>
                  {rows.map((row, index) => (
                    <Typography key={row.id} variant="body2">
                      <span style={{ color: colors[index % colors.length] }}>
                        ●{' '}
                      </span>
                      {row.name} ·{' '}
                      {row.geometry?.coordinates?.length
                        ? 'Recorded coverage'
                        : 'No recorded location data'}{' '}
                      · {row.session_count} sessions
                    </Typography>
                  ))}
                </Box>
              </>
            ) : (
              <>
                <Alert severity="info">
                  {rows.length
                    ? 'No recorded project coverage is available yet.'
                    : 'No active or suspended projects found for this organization.'}
                </Alert>
                {rows.map((row) => (
                  <Typography key={row.id} variant="body2">
                    {row.name} · No recorded location data · {row.session_count}{' '}
                    sessions
                  </Typography>
                ))}
              </>
            ))}
        </>
      )}
    </>
  );
}
