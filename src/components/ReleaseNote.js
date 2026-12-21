import React from 'react';
import {
  Box,
  Button,
  Container,
  CssBaseline,
  Paper,
  Typography,
} from '@material-ui/core';
import { withStyles } from '@material-ui/core/styles';
import IconLogo from './IconLogo';

const styles = (theme) => ({
  paper: {
    marginTop: theme.spacing(8),
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
  },
  note: {
    width: '100%',
    padding: theme.spacing(4),
    borderLeft: `6px solid ${theme.palette.primary.main}`,
    backgroundColor: theme.palette.primary.lightVery,
  },
  case: {
    marginTop: theme.spacing(2.5),
    fontSize: 15,
    lineHeight: 1.5,
  },
  lead: {
    fontWeight: 700,
  },
});

const ReleaseNote = ({ classes, onContinue }) => (
  <Container component="main" maxWidth="sm">
    <CssBaseline />
    <div className={classes.paper}>
      <IconLogo />
      <Box m={4} />
      <Paper elevation={3} className={classes.note}>
        <Typography variant="h5">New Admin Panel</Typography>
        <Typography className={classes.case}>
          Sign in with your account.
        </Typography>
        <Typography className={classes.case}>
          <span className={classes.lead}>Already part of an organization?</span>{' '}
          Bind your account to your existing organization after signing in.
        </Typography>
        <Typography className={classes.case}>
          <span className={classes.lead}>No account yet?</span> Use Register on
          the sign-in page.
        </Typography>
        <Box m={4} />
        <Button
          fullWidth
          size="large"
          variant="contained"
          color="primary"
          onClick={onContinue}
          data-testid="release-note-continue"
        >
          Continue to sign in
        </Button>
      </Paper>
    </div>
  </Container>
);

export default withStyles(styles)(ReleaseNote);
