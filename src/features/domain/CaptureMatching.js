import React, { useState, useEffect } from 'react';
import {
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  Grid,
  MenuItem,
  Paper,
  TextField,
  Typography,
  Divider,
  Tooltip,
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import { useLocation } from 'react-router-dom';
import { useDomain, useDomainData } from './DomainContext';
import { domainRequest, errorMessage } from './api';
import { DomainPage, QueryState, dateTime, safeUrl, shortId } from './shared';
import GrowerAccount from './GrowerAccount';
// A review aid, not an estimated probability or an image comparison.
export function proximityScore(distance) {
  if (distance === null || distance === undefined || distance === '')
    return null;
  const metres = Number(distance);
  if (!Number.isFinite(metres) || metres < 0 || metres > 6) return null;
  return Math.max(1, 10 - Math.floor((metres / 6) * 10));
}
function CandidateScore({ tree, selected = true }) {
  const score = proximityScore(tree?.distance_m);
  return (
    <Box my={2}>
      <Typography variant="subtitle2">
        {tree && selected
          ? 'Selected candidate proximity'
          : 'Candidate proximity'}
        {score !== null ? ` · ${score}/10` : ''}
      </Typography>
      {score !== null && (
        <Tooltip title="Distance within the 6 m search radius: 10 is closest, 1 is furthest. Date and project rules are eligibility checks. Photos are not analyzed; this is not a match probability.">
          <Box
            role="meter"
            aria-label={
              selected
                ? 'Selected candidate proximity score'
                : 'Candidate proximity score'
            }
            aria-valuemin={1}
            aria-valuemax={10}
            aria-valuenow={score}
            aria-valuetext={`${score} out of 10, based on distance only`}
            display="flex"
            mt={1}
          >
            {Array.from({ length: 10 }, (_, i) => (
              <Box
                key={i}
                aria-hidden="true"
                bgcolor={i < score ? 'success.main' : 'grey.300'}
                flex={1}
                height={6}
                mr={0.5}
                borderRadius={2}
                style={{ maxWidth: 24 }}
              />
            ))}
          </Box>
        </Tooltip>
      )}
      <Typography variant="caption" color="textSecondary" display="block">
        {tree
          ? score === null
            ? 'Distance unavailable. Review the photos and observation history.'
            : 'Distance only · not visual confidence. Confirm using the photos and history.'
          : 'Select a candidate to see its score. Photos must be reviewed.'}
      </Typography>
    </Box>
  );
}
function Photo({ url, label }) {
  return safeUrl(url) ? (
    <img
      src={safeUrl(url)}
      alt={label}
      loading="lazy"
      style={{
        width: '100%',
        height: 260,
        objectFit: 'contain',
        background: '#f5f5f5',
      }}
    />
  ) : (
    <Typography>Photo unavailable</Typography>
  );
}
function CandidateHistory({ captureId, treeId }) {
  const [page, setPage] = useState(0);
  const history = useDomainData(
    '/matching/' + captureId + '/trees/' + treeId + '/history',
    { page, size: 25 }
  );
  return (
    <Box>
      <QueryState query={history} />
      {(history.data?.rows || []).map((c) => (
        <Box key={c.id} display="flex" alignItems="center" my={1}>
          <img
            src={safeUrl(c.image_url)}
            alt="Earlier tree observation"
            style={{
              width: 64,
              height: 64,
              objectFit: 'cover',
              marginRight: 12,
            }}
          />
          <Typography>
            {dateTime(c.captured_at)} UTC · {shortId(c.id)}
          </Typography>
        </Box>
      ))}
      <Button
        disabled={!page || history.isFetching}
        onClick={() => setPage((p) => p - 1)}
      >
        Previous observations
      </Button>
      <Button
        disabled={!history.data?.hasNext || history.isFetching}
        onClick={() => setPage((p) => p + 1)}
      >
        Next observations
      </Button>
    </Box>
  );
}
function Audit() {
  const [open, setOpen] = useState(false),
    [page, setPage] = useState(0);
  const query = useDomainData('/matching/history', { page, size: 25 }, open);
  return (
    <Box mt={3}>
      <Button onClick={() => setOpen((v) => !v)}>
        {open ? 'Hide' : 'Show'} matching audit trail
      </Button>
      {open && (
        <>
          <QueryState query={query} />
          {(query.data?.rows || []).map((e) => (
            <Box key={e.id} py={1}>
              <Typography>
                {dateTime(e.created_at)} UTC ·{' '}
                {e.decision === 'new_tree' ? 'New tree' : 'Matched tree'} ·
                Capture {shortId(e.capture_id)} → Tree {shortId(e.tree_id)}
              </Typography>
              <Typography variant="body2">
                {e.reason || 'No note added'} · Reviewer{' '}
                {shortId(e.reviewer_id)}
              </Typography>
            </Box>
          ))}
          <Button
            disabled={!page || query.isFetching}
            onClick={() => setPage((p) => p - 1)}
          >
            Previous decisions
          </Button>
          <Button
            disabled={!query.data?.hasNext || query.isFetching}
            onClick={() => setPage((p) => p + 1)}
          >
            Next decisions
          </Button>
        </>
      )}
    </Box>
  );
}
export default function CaptureMatching() {
  const domain = useDomain(),
    location = useLocation();
  const initialParams = new URLSearchParams(location.search);
  const initialSession = initialParams.get('sessionId') || '';
  const [filters, setFilters] = useState({
      sessionId: initialSession,
      projectId: initialParams.get('projectId') || '',
      captureId: initialParams.get('captureId') || '',
      startDate: '',
      endDate: '',
    }),
    [draft, setDraft] = useState(filters),
    [page, setPage] = useState(0),
    [index, setIndex] = useState(0),
    [treeId, setTreeId] = useState(''),
    [reason, setReason] = useState(''),
    [confirmNew, setConfirmNew] = useState(false),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(''),
    [error, setError] = useState(''),
    [historyTree, setHistoryTree] = useState(null),
    [grower, setGrower] = useState(null);
  const permitted =
      domain.platform || domain.permissions?.includes('verify_captures'),
    enabled = Boolean(domain.organizationId) && permitted;
  useEffect(() => {
    const params = new URLSearchParams(location.search),
      requested = params.get('organizationId');
    if (
      domain.platform &&
      requested &&
      /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(requested)
    )
      domain.setOrganizationId(requested);
    const next = {
      sessionId: params.get('sessionId') || '',
      projectId: params.get('projectId') || '',
      captureId: params.get('captureId') || '',
      startDate: '',
      endDate: '',
    };
    setDraft(next);
    setFilters(next);
    setPage(0);
    setIndex(0);
  }, [location.search, domain.platform, domain.setOrganizationId]);
  const projects = useDomainData('/projects', { size: 100 }, enabled),
    queue = useDomainData('/matching', { ...filters, page, size: 25 }, enabled);
  const rows = queue.data?.rows || [],
    current = rows[index],
    detail = useDomainData(
      '/matching/' + current?.id,
      {},
      enabled && Boolean(current)
    );
  const capture = detail.data?.capture,
    candidates = detail.data?.candidates || [],
    chosen = candidates.find((t) => t.id === treeId);
  useEffect(() => {
    setIndex(0);
    setPage(0);
    setNotice('');
    setError('');
  }, [domain.organizationId]);
  useEffect(() => {
    setTreeId('');
    setReason('');
    setConfirmNew(false);
    setHistoryTree(null);
    setError('');
  }, [current?.id]);
  const dropCandidate = (event) => {
    event.preventDefault();
    if (busy || detail.isFetching || !capture) return;
    try {
      const dropped = JSON.parse(
        event.dataTransfer.getData('application/x-treetracker-candidate')
      );
      const candidate = candidates.find(
        (t) => t.id === dropped.treeId && t.version === dropped.treeVersion
      );
      if (
        dropped.captureId !== capture.id ||
        dropped.captureVersion !== capture.version ||
        !candidate
      )
        return;
      setTreeId(candidate.id);
      setConfirmNew(false);
    } catch (_) {
      // Ignore unrelated or stale drag data. Selecting never saves a decision.
    }
  };
  const save = async () => {
    if (!capture) return;
    setBusy(true);
    setError('');
    try {
      const result = await domainRequest(
        '/matching/' + capture.id + '/decision',
        {
          method: 'POST',
          data: {
            organizationId: domain.organizationId,
            mode: treeId ? 'existing_tree' : 'new_tree',
            captureVersion: capture.version,
            treeId: chosen?.id,
            treeVersion: chosen?.version,
            confirmNewTree: confirmNew,
            reason,
            requestId: crypto.randomUUID(),
          },
        }
      );
      setNotice(
        (treeId ? 'Capture matched to tree ' : 'Created tree ') + result.tree_id
      );
      setIndex(0);
      setTreeId('');
      setReason('');
      setConfirmNew(false);
      await queue.refetch();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <DomainPage title="Capture matching">
      {!permitted ? (
        <Alert severity="error">
          Capture verification permission is required.
        </Alert>
      ) : !domain.organizationId ? (
        <Alert severity="info">
          Choose one organization to review its unmatched captures.
        </Alert>
      ) : (
        <>
          <Typography color="textSecondary">
            Compare approved captures with trees in the same organization and
            project. Candidates are within 6 metres, with a first observation at
            least 30 days earlier and no newer observation. GPS proximity is a
            suggestion; confirm using the evidence.
          </Typography>
          <Grid container spacing={2} style={{ marginTop: 8 }}>
            {['sessionId', 'captureId', 'startDate', 'endDate'].map((field) => (
              <Grid item xs={12} sm={3} key={field}>
                <TextField
                  fullWidth
                  variant="outlined"
                  size="small"
                  label={
                    {
                      sessionId: 'Session ID',
                      captureId: 'Capture ID',
                      startDate: 'Start date (UTC)',
                      endDate: 'End date (UTC)',
                    }[field]
                  }
                  type={field.endsWith('Date') ? 'date' : 'text'}
                  InputLabelProps={{ shrink: true }}
                  value={draft[field]}
                  onChange={(e) =>
                    setDraft({ ...draft, [field]: e.target.value })
                  }
                />
              </Grid>
            ))}
            <Grid item xs={12} sm={6}>
              <TextField
                select
                fullWidth
                variant="outlined"
                size="small"
                label="Project"
                value={draft.projectId}
                onChange={(e) =>
                  setDraft({ ...draft, projectId: e.target.value })
                }
              >
                <MenuItem value="">All projects</MenuItem>
                {(projects.data?.rows || []).map((p) => (
                  <MenuItem key={p.id} value={p.id}>
                    {p.name}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item>
              <Button
                disabled={busy}
                onClick={() => {
                  setFilters(draft);
                  setPage(0);
                  setIndex(0);
                }}
              >
                Apply filters
              </Button>
              <Button
                onClick={() => {
                  const cleared = {
                    sessionId: '',
                    captureId: '',
                    projectId: '',
                    startDate: '',
                    endDate: '',
                  };
                  setDraft(cleared);
                  setFilters(cleared);
                  setPage(0);
                  setIndex(0);
                }}
              >
                Reset
              </Button>
              <Button
                disabled={busy}
                onClick={() => {
                  queue.refetch();
                  detail.refetch();
                }}
              >
                Refresh
              </Button>
            </Grid>
          </Grid>
          {notice && <Alert severity="success">{notice}</Alert>}
          {error && (
            <Alert severity="error">
              {error} Refresh before retrying if the result is uncertain.
            </Alert>
          )}
          <QueryState query={queue} />
          {!queue.isFetching && !rows.length && (
            <Alert severity="info">
              No approved unmatched captures found for these filters.
            </Alert>
          )}
          {current && (
            <>
              <Box display="flex" alignItems="center" my={2}>
                <Typography>Capture {page * 25 + index + 1}</Typography>
                <Button
                  disabled={busy || (!page && !index)}
                  onClick={() => {
                    if (index) setIndex((i) => i - 1);
                    else {
                      setPage((p) => p - 1);
                      setIndex(0);
                    }
                  }}
                >
                  Previous
                </Button>
                <Button
                  disabled={
                    busy || (index >= rows.length - 1 && !queue.data?.hasNext)
                  }
                  onClick={() => {
                    if (index < rows.length - 1) setIndex((i) => i + 1);
                    else {
                      setPage((p) => p + 1);
                      setIndex(0);
                    }
                  }}
                >
                  Skip / next
                </Button>
              </Box>
              <QueryState query={detail} />
              {capture && (
                <Grid container spacing={3}>
                  <Grid item xs={12} md={6}>
                    <Paper
                      variant="outlined"
                      style={{ padding: 16 }}
                      role="region"
                      aria-label="Capture matching drop area"
                      onDragOver={(event) => {
                        if (
                          !busy &&
                          !detail.isFetching &&
                          Array.from(event.dataTransfer.types || []).includes(
                            'application/x-treetracker-candidate'
                          )
                        ) {
                          event.preventDefault();
                          event.dataTransfer.dropEffect = 'copy';
                        }
                      }}
                      onDrop={dropCandidate}
                    >
                      <Typography variant="h6">Approved capture</Typography>
                      <Typography variant="caption">
                        Drag a candidate photo here, or use Select tree. Then
                        confirm the match.
                      </Typography>
                      <CandidateScore tree={chosen} />
                      {(capture.token_id || capture.token_issued) && (
                        <Alert severity="warning">
                          This unmatched capture has token links and needs
                          reconciliation before matching.
                        </Alert>
                      )}
                      <Photo
                        url={capture.image_url}
                        label="Unmatched capture"
                      />
                      <Typography>
                        {dateTime(capture.captured_at)} UTC ·{' '}
                        {shortId(capture.id)}
                      </Typography>
                      <Button
                        onClick={() => setGrower(capture.grower_account_id)}
                        disabled={!capture.grower_account_id}
                      >
                        {capture.grower_name || 'Grower unavailable'}
                      </Button>
                      <Typography>
                        {capture.project_name || 'No project'} · GPS accuracy{' '}
                        {capture.gps_accuracy ?? '—'} m
                      </Typography>
                      <Typography
                        variant="body2"
                        style={{ overflowWrap: 'anywhere' }}
                      >
                        Session: {capture.session_id}
                      </Typography>
                      <Button
                        component="a"
                        href={
                          'https://www.google.com/maps/search/?api=1&query=' +
                          encodeURIComponent(capture.lat + ',' + capture.lon)
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        View location
                      </Button>
                      <Typography>{capture.note}</Typography>
                    </Paper>
                  </Grid>
                  <Grid item xs={12} md={6}>
                    <Paper variant="outlined" style={{ padding: 16 }}>
                      <Typography variant="h6">
                        Candidate trees · {candidates.length}
                        {detail.data.candidatesTruncated ? '+' : ''}
                      </Typography>
                      {!candidates.length && (
                        <Alert severity="info">
                          No candidate meets the project, distance and date
                          criteria. Confirm a new tree only after review.
                        </Alert>
                      )}
                      {candidates.map((tree) => (
                        <Box key={tree.id} my={2}>
                          <Box
                            draggable={!busy && !detail.isFetching}
                            aria-label="Draggable candidate photo"
                            onDragStart={(event) => {
                              event.dataTransfer.effectAllowed = 'copy';
                              event.dataTransfer.setData(
                                'application/x-treetracker-candidate',
                                JSON.stringify({
                                  captureId: capture.id,
                                  captureVersion: capture.version,
                                  treeId: tree.id,
                                  treeVersion: tree.version,
                                })
                              );
                            }}
                          >
                            <Photo
                              url={tree.image_url}
                              label="Candidate tree"
                            />
                          </Box>
                          <CandidateScore tree={tree} selected={false} />
                          <Typography>
                            Tree {shortId(tree.id)} ·{' '}
                            {Number(tree.distance_m).toFixed(1)} m away
                          </Typography>
                          <Typography variant="body2">
                            First: {dateTime(tree.first_observed)} · Latest:{' '}
                            {dateTime(tree.last_observed)} UTC ·{' '}
                            {tree.capture_count} observations
                          </Typography>
                          <Button
                            variant={
                              treeId === tree.id ? 'contained' : 'outlined'
                            }
                            color="primary"
                            onClick={() => {
                              setTreeId(tree.id);
                              setConfirmNew(false);
                            }}
                            disabled={busy}
                          >
                            Select tree {shortId(tree.id)}
                          </Button>
                          <Button
                            onClick={() =>
                              setHistoryTree(
                                historyTree === tree.id ? null : tree.id
                              )
                            }
                          >
                            Observation history
                          </Button>
                          {historyTree === tree.id && (
                            <CandidateHistory
                              captureId={capture.id}
                              treeId={tree.id}
                            />
                          )}
                          <Divider style={{ marginTop: 16 }} />
                        </Box>
                      ))}
                      <Box my={2}>
                        <Button
                          onClick={() => {
                            setTreeId('');
                            setConfirmNew(false);
                          }}
                          disabled={busy}
                        >
                          This is a new tree
                        </Button>
                        {!treeId && (
                          <FormControlLabel
                            control={
                              <Checkbox
                                checked={confirmNew}
                                onChange={(e) =>
                                  setConfirmNew(e.target.checked)
                                }
                              />
                            }
                            label="I reviewed the evidence and confirm this is a distinct new tree"
                          />
                        )}
                      </Box>
                      <TextField
                        id="matching-reason"
                        fullWidth
                        multiline
                        variant="outlined"
                        label="Matching reason (optional)"
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        inputProps={{ maxLength: 2000 }}
                      />
                      <Button
                        style={{ marginTop: 12 }}
                        variant="contained"
                        color="primary"
                        disabled={
                          busy ||
                          Boolean(capture.token_id || capture.token_issued) ||
                          detail.isFetching ||
                          (!treeId && !confirmNew) ||
                          Boolean(treeId && !chosen)
                        }
                        onClick={save}
                      >
                        {treeId ? 'Confirm match' : 'Create new tree'}
                      </Button>
                      <Typography variant="caption" display="block">
                        Decisions are logged. This does not transfer ownership,
                        issue tokens or execute payments.
                      </Typography>
                    </Paper>
                  </Grid>
                </Grid>
              )}
            </>
          )}
          <Audit />
          {grower && (
            <GrowerAccount
              growerId={grower}
              organizationId={domain.organizationId}
              onClose={() => setGrower(null)}
            />
          )}
        </>
      )}
    </DomainPage>
  );
}
