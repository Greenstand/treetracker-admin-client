import ProjectCoverageMap from './ProjectCoverageMap';
import React from 'react';
import {
  Box,
  Button,
  Grid,
  List,
  ListItem,
  ListItemText,
  Paper,
  Typography,
} from '@material-ui/core';
import { Link } from 'react-router-dom';
import { useDomain, useDomainData } from './DomainContext';
import { DomainPage, Metric, QueryState, dateTime } from './shared';
export default function Dashboard() {
  const domain = useDomain();
  const query = useDomainData('/dashboard');
  const data = query.data || {};
  return (
    <DomainPage title="Dashboard">
      <QueryState query={query} />
      <Grid container spacing={4}>
        <Metric title="Projects" value={data.projects}>
          <Button component={Link} to="/projects">
            Manage projects
          </Button>
        </Metric>
        <Metric title="Growers" value={data.growers}>
          <Button component={Link} to="/growers">
            View growers
          </Button>
        </Metric>
        <Metric title="Captures" value={data.captures}>
          <Button component={Link} to="/captures">
            View captures
          </Button>
        </Metric>
        <Metric title="Tracking sessions" value={data.sessions}>
          <Button component={Link} to="/tracking-sessions">
            View sessions
          </Button>
        </Metric>
      </Grid>
      <Box mt={5}>
        <Paper variant="outlined">
          <Box p={4}>
            <ProjectCoverageMap />
          </Box>
        </Paper>
      </Box>
      <Box mt={5}>
        <Paper variant="outlined">
          <Box p={5}>
            <Typography component="h2" variant="h6">
              Recent sessions
            </Typography>
            <List>
              {(data.recentSessions || []).map((row) => (
                <ListItem key={row.id} divider>
                  <ListItemText
                    primary={row.grower_name || 'Grower name unavailable'}
                    secondary={
                      (row.start_time
                        ? 'Started ' + dateTime(row.start_time)
                        : 'Uploaded ' + dateTime(row.uploaded_at)) +
                      ' UTC · ' +
                      (row.project_name || 'No project assigned')
                    }
                  />
                  {domain.permissions?.includes('verify_captures') && (
                    <Button
                      component={Link}
                      to={'/verify?sessionId=' + encodeURIComponent(row.id)}
                      color="primary"
                    >
                      Verify session
                    </Button>
                  )}
                </ListItem>
              ))}
            </List>
            {!query.isFetching &&
              !query.error &&
              !data.recentSessions?.length && (
                <Typography color="textSecondary">
                  No recent sessions.
                </Typography>
              )}
          </Box>
        </Paper>
      </Box>
    </DomainPage>
  );
}
