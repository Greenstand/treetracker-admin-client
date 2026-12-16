import React, { useContext, useMemo } from 'react';
import { makeStyles } from '@material-ui/core/styles';
import Drawer from '@material-ui/core/Drawer';
import MenuItem from '@material-ui/core/MenuItem';
import ListItemIcon from '@material-ui/core/ListItemIcon';
import ListItemText from '@material-ui/core/ListItemText';
import Box from '@material-ui/core/Box';
import IconLogo from '../IconLogo';
import { useDomain } from '../../features/domain/DomainContext';
import { AppContext } from '../../context/AppContext';
import { Link } from 'react-router-dom';
import Grid from '@material-ui/core/Grid';
import { Divider, Typography } from '@material-ui/core';

export const MENU_WIDTH = 232;
const navigationOrder = {
  '/': 0,
  '/projects': 10,
  '/growers': 20,
  '/verify': 30,
  '/capture-matching': 35,
  '/tracking-sessions': 40,
  '/captures': 50,
  '/organization-binding-requests': 51,
  '/wallets': 52,
  '/contracts': 60,
  '/organization-species': 70,
  '/organization-users': 80,
  '/subscription-plans': 90,
  '/share-app': 95,
  '/account': 1000,
};
const menuPosition = (item) =>
  navigationOrder[item.linkTo] ?? (item.name === 'SaaS' ? 100 : 105);

const useStyles = makeStyles((theme) => ({
  drawerPaper: {
    width: MENU_WIDTH,
    position: 'inherit',
    height: '100vh',
  },
  menuContainer: {
    width: MENU_WIDTH,
    position: 'sticky',
    top: 0,
    height: '100vh',
    overflowY: 'auto',
  },
  menuTitle: {
    letterSpacing: '.05em',
    fontVariantCaps: 'all-small-caps',
    fontSize: '16px',
    fontWeight: '500',
  },
  menuItemWithChildren: {
    padding: theme.spacing(0, 0, 0, 4),
  },
  menuItem: {
    minHeight: 0,
    '&:hover': {
      backgroundColor: theme.palette.primary.lightVery,
      '& .MuiListItemIcon-root, & .MuiListItemText-primary': {
        color: theme.palette.primary.main,
      },
      '& .MuiListItemIcon-root': {
        color: theme.palette.primary.main,
      },
    },
    borderTopRightRadius: 25,
    borderBottomRightRadius: 25,
    marginRight: theme.spacing(4),
    '&.Mui-selected': {
      color: theme.palette.primary.main,
      fontWeight: 400,
      backgroundColor: theme.palette.action.hover,
    },
    '&.Mui-selected .MuiListItemIcon-root': {
      color: theme.palette.primary.main,
    },
  },
  listItemIcon: {
    minWidth: 46,
  },
  listItemText: {
    '& .MuiTypography-body1': {
      fontWeight: 700,
    },
  },
  linkItemText: {
    textDecoration: 'none',
    color: theme.palette.primary.main,
  },
}));

export default function GSMenu(props) {
  const classes = useStyles();
  const appContext = useContext(AppContext);
  const { viewMode } = useDomain();

  const menu = (
    <>
      <Box p={4}>
        <IconLogo />
      </Box>
      <Box height={20} />
      {useMemo(
        () =>
          appContext.routes &&
          appContext.routes
            .filter(
              ({ disabled, menuHidden, name }) =>
                !disabled &&
                !menuHidden &&
                !(
                  viewMode === 'organization' &&
                  ['SaaS', 'Org binding'].includes(name)
                )
            )
            .sort((a, b) => menuPosition(a) - menuPosition(b))
            .map((item, i) => (
              <React.Fragment key={item.linkTo || item.name}>
                {(item.linkTo === '/contracts' ||
                  item.name === 'SaaS' ||
                  item.linkTo === '/account') && (
                  <Divider style={{ margin: '8px 20px' }} />
                )}
                {item?.children ? (
                  <div
                    key={`${item.name}-${i}`}
                    className={classes.menuItemWithChildren}
                  >
                    <Typography className={classes.menuTitle}>
                      {item.name === 'SaaS' ? 'Greenstand Admin' : item.name}
                    </Typography>
                    {item.children
                      .filter(
                        ({ disabled, menuHidden }) => !disabled && !menuHidden
                      )
                      .map((child, i) => (
                        <Link
                          key={`menu_${i}`}
                          className={classes.linkItemText}
                          to={child.linkTo}
                        >
                          <MenuItem
                            className={classes.menuItem}
                            selected={props.active === item.name}
                          >
                            <Grid
                              container
                              direction="row"
                              alignItems="flex-end"
                            >
                              <Grid item>
                                <ListItemIcon className={classes.listItemIcon}>
                                  {child.icon && <child.icon />}
                                </ListItemIcon>
                              </Grid>
                              <Grid item>
                                <ListItemText className={classes.listItemText}>
                                  {child.name}
                                </ListItemText>
                              </Grid>
                            </Grid>
                          </MenuItem>
                        </Link>
                      ))}
                  </div>
                ) : (
                  <Link
                    key={`menu_${i}`}
                    className={classes.linkItemText}
                    to={item.linkTo}
                  >
                    <MenuItem
                      className={classes.menuItem}
                      selected={props.active === item.name}
                    >
                      <Grid container direction="row" alignItems="flex-end">
                        <Grid item>
                          <ListItemIcon className={classes.listItemIcon}>
                            {item.icon && <item.icon />}
                          </ListItemIcon>
                        </Grid>
                        <Grid item>
                          <ListItemText className={classes.listItemText}>
                            {item.name}
                          </ListItemText>
                        </Grid>
                      </Grid>
                    </MenuItem>
                  </Link>
                )}
              </React.Fragment>
            )),
        [appContext.routes, props.active, classes, viewMode]
      )}
    </>
  );

  return props.variant === 'plain' ? (
    <div className={classes.menuContainer}>{menu}</div>
  ) : (
    <Drawer
      PaperProps={{
        elevation: 5,
      }}
      className={classes.drawer}
      classes={{ paper: classes.drawerPaper }}
      onClose={props.onClose}
      open={true}
    >
      {menu}
    </Drawer>
  );
}
