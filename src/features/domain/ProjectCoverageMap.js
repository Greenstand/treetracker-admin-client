import React, { useEffect, useRef, useState } from 'react';
import { Box, Typography } from '@material-ui/core';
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
        map = L.map(container.current, { scrollWheelZoom: false });
        L.tileLayer(
          process.env.REACT_APP_MAP_TILE_URL ||
            'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
          {
            attribution:
              process.env.REACT_APP_MAP_ATTRIBUTION ||
              '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
            maxZoom: 19,
          }
        )
          .on('tileerror', () => {
            if (!cancelled) setTilesFailed(true);
          })
          .addTo(map);
        const layers = L.featureGroup();
        rows.forEach((row, index) => {
          if (!row.geometry) return;
          const color = colors[index % colors.length];
          const label = document.createElement('span');
          label.textContent = row.name;
          L.geoJSON(row.geometry, {
            style: { color, weight: 2, fillOpacity: 0.14 },
          })
            .bindTooltip(label)
            .addTo(layers);
        });
        layers.addTo(map);
        const bounds = layers.getBounds();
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
