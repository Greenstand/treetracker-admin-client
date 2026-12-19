import React, { useEffect, useMemo, useRef } from 'react';
import L from 'leaflet';
import Typography from '@material-ui/core/Typography';
import { makeStyles } from '@material-ui/core/styles';

const useStyles = makeStyles((theme) => ({
  map: {
    height: 360,
    width: '100%',
  },
  empty: {
    padding: theme.spacing(2, 0),
  },
}));

function SessionMap({ captures }) {
  const classes = useStyles();
  const container = useRef(null);

  const pins = useMemo(
    () =>
      captures
        .filter((capture) => capture.lat != null && capture.lon != null)
        .map((capture) => ({
          position: [Number(capture.lat), Number(capture.lon)],
          reference_id: capture.reference_id,
        })),
    [captures]
  );

  useEffect(() => {
    if (!pins.length) return undefined;

    const map = L.map(container.current, { scrollWheelZoom: false });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    pins.forEach((pin) => {
      L.circleMarker(pin.position, {
        radius: 6,
        color: '#fff',
        weight: 2,
        fillColor: '#6B9A23',
        fillOpacity: 1,
      })
        .bindTooltip(`Capture ${pin.reference_id}`)
        .addTo(map);
    });

    map.fitBounds(L.latLngBounds(pins.map((pin) => pin.position)), {
      padding: [20, 20],
    });

    return () => map.remove();
  }, [pins]);

  if (!pins.length) {
    return (
      <Typography
        variant="body2"
        color="textSecondary"
        className={classes.empty}
      >
        No capture locations in this session.
      </Typography>
    );
  }

  return <div ref={container} className={classes.map} />;
}

export default SessionMap;
