import React from 'react';
import {
  Box,
  Button,
  Typography,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  TableContainer,
  LinearProgress,
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import { Link, useHistory } from 'react-router-dom';
import { useDomain, useDomainData } from './DomainContext';
import { QueryState } from './shared';
import SubscriptionUsage from './SubscriptionUsage';
export function DashboardQuota() {
  const history = useHistory();
  const d = useDomain(),
    query = useDomainData('/dashboard/usage', {}, Boolean(d.organizationId));
  if (!d.organizationId)
    return (
      <>
        <Typography variant="h6">Quota usage</Typography>
        <Alert severity="info">
          Select an organization to see its quota usage.
        </Alert>
      </>
    );
  return (
    <>
      {query.data?.billingUnavailable && (
        <Alert severity="warning">
          Subscription limits could not be verified. Usage is still shown; check
          Subscription plans to refresh billing details.
        </Alert>
      )}
      <SubscriptionUsage
        query={{ ...query, data: query.data?.usage }}
        plans={query.data?.plans || []}
        planName={query.data?.plan}
        canManageBilling={d.canManageBilling}
        opening=""
        onUpgrade={() => history.push('/subscription-plans')}
      />
      <Button component={Link} to="/subscription-plans">
        View subscription and upgrade options
      </Button>
    </>
  );
}
function Progress({ value, target, label }) {
  return (
    <>
      <Typography variant="body2">
        {Number(value).toLocaleString()} /{' '}
        {target == null ? 'No target' : Number(target).toLocaleString()}
      </Typography>
      {target > 0 && (
        <LinearProgress
          aria-label={label}
          variant="determinate"
          value={Math.min(100, (Number(value) / Number(target)) * 100)}
        />
      )}
    </>
  );
}
export function DashboardProjectProgress() {
  const d = useDomain(),
    query = useDomainData(
      '/dashboard/project-progress',
      {},
      Boolean(d.organizationId)
    );
  return (
    <>
      <Typography component="h2" variant="h6">
        Project progress
      </Typography>
      <Typography variant="body2" color="textSecondary" paragraph>
        Captures include submissions of all review statuses, counted once. Trees
        are distinct active trees linked to the project’s processed captures.
      </Typography>
      {!d.organizationId ? (
        <Alert severity="info">
          Select an organization to see project progress.
        </Alert>
      ) : (
        <>
          <QueryState query={query} />
          {query.data?.rows.length > 0 ? (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Project</TableCell>
                    <TableCell>Captures / target</TableCell>
                    <TableCell>Trees / target</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {query.data.rows.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell>
                        {p.name}
                        {p.status === 'suspended' ? ' · Suspended' : ''}
                      </TableCell>
                      <TableCell>
                        <Progress
                          value={p.managed_captures}
                          target={p.target_captures}
                          label={p.name + ' capture progress'}
                        />
                      </TableCell>
                      <TableCell>
                        <Progress
                          value={p.recorded_trees}
                          target={p.target_trees}
                          label={p.name + ' tree progress'}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          ) : (
            query.isSuccess && (
              <Typography color="textSecondary">
                No active or suspended projects.
              </Typography>
            )
          )}
        </>
      )}
      <Box mt={2}>
        <Button component={Link} to="/projects">
          Manage projects and targets
        </Button>
      </Box>
    </>
  );
}
export function DashboardPayments() {
  const d = useDomain(),
    query = useDomainData(
      '/dashboard/owed-payments',
      {},
      Boolean(d.organizationId)
    );
  return (
    <>
      <Typography component="h2" variant="h6">
        Recorded payments owed to growers
      </Typography>
      {!d.organizationId ? (
        <Alert severity="info">
          Select an organization to see recorded earnings.
        </Alert>
      ) : (
        <>
          <QueryState query={query} />
          {query.data?.available ? (
            <>
              <Typography variant="body2" color="textSecondary" paragraph>
                Calculated, active earnings with no recorded payment, linked
                through this organization’s contracts. Unlinked or uncalculated
                earnings are excluded; this is not a complete statement of
                liabilities.
              </Typography>
              {query.data.rows.length ? (
                query.data.rows.map((row) => (
                  <Box key={row.currency} mb={2}>
                    <Typography variant="h5">
                      {new Intl.NumberFormat(undefined, {
                        style: 'currency',
                        currency: row.currency,
                      }).format(Number(row.amount))}
                    </Typography>
                    <Typography variant="body2">
                      {row.earnings_count} outstanding earnings records ·{' '}
                      {row.payees} payees
                    </Typography>
                  </Box>
                ))
              ) : (
                <Alert severity="info">
                  No outstanding payments were found in linked earnings records.
                  This does not confirm that no other payments are owed.
                </Alert>
              )}
            </>
          ) : query.data?.reason === 'upgrade_required' ? (
            <Alert severity="info">
              Payments information is available with Base and Crown.{' '}
              <Button component={Link} to="/subscription-plans">
                View upgrade options
              </Button>
            </Alert>
          ) : (
            query.data && (
              <Alert severity="info">
                An organization administrator can view recorded payment
                balances.
              </Alert>
            )
          )}
        </>
      )}
    </>
  );
}
