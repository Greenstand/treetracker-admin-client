import React, { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  Grid,
  IconButton,
  Typography,
} from '@material-ui/core';
import { Skeleton } from '@material-ui/lab';
import CloseIcon from '@material-ui/icons/Close';
import { makeStyles } from '@material-ui/core/styles';
import fieldDataApi from '../api/fieldData';
import SessionMap from './SessionMap';
import log from 'loglevel';

const useStyles = makeStyles((theme) => ({
  title: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  section: {
    marginBottom: theme.spacing(2),
  },
}));

function SessionDetailDialog({ open, sessionId, onClose }) {
  const classes = useStyles();
  const [session, setSession] = useState(null);
  const [captures, setCaptures] = useState([]);
  const [captureCount, setCaptureCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!open || !sessionId) return;

    let cancelled = false;
    setIsLoading(true);
    setError(null);
    setSession(null);
    setCaptures([]);
    setCaptureCount(0);

    const load = async () => {
      const [sessionData, captureData] = await Promise.all([
        fieldDataApi.getSession(sessionId),
        fieldDataApi.getCapturesBySession(sessionId),
      ]);

      if (cancelled) return;
      setSession(sessionData);
      setCaptures(captureData.captures);
      setCaptureCount(captureData.count);
    };

    load()
      .catch((e) => {
        log.error('session details failed', e);
        if (!cancelled) setError('Could not load this session.');
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, sessionId]);

  const details = [
    { label: 'Session ID', value: session?.id },
    {
      label: 'Started',
      value:
        session?.start_time && new Date(session.start_time).toLocaleString(),
    },
    { label: 'Grower ID', value: session?.grower_account_id },
    { label: 'Wallet', value: session?.wallet },
    { label: 'Device Identifier', value: session?.device_identifier },
    { label: 'Captures', value: session ? String(captureCount) : null },
  ];

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle disableTypography className={classes.title}>
        <Typography variant="h6">Session</Typography>
        <IconButton onClick={onClose} aria-label="close session details">
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent>
        {error && <Typography color="error">{error}</Typography>}
        <Grid container spacing={2} className={classes.section}>
          {details.map((item) => (
            <Grid item xs={6} sm={4} key={item.label}>
              <Typography variant="subtitle1">{item.label}</Typography>
              <Typography variant="body1">
                {isLoading ? <Skeleton variant="text" /> : item.value || '---'}
              </Typography>
            </Grid>
          ))}
        </Grid>
        {isLoading && <Skeleton variant="rect" height={360} />}
        {!isLoading && !error && <SessionMap captures={captures} />}
      </DialogContent>
    </Dialog>
  );
}

export default SessionDetailDialog;
