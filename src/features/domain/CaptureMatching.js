import React, { useState, useEffect, useRef } from 'react';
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
  Tooltip,
  Collapse,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Snackbar,
  Chip,
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import { useLocation, useHistory } from 'react-router-dom';
import { useDomain, useDomainData } from './DomainContext';
import { domainRequest, errorMessage } from './api';
import { DomainPage, QueryState, dateTime, safeUrl, shortId } from './shared';
import GrowerAccount from './GrowerAccount';
import './CaptureMatching.css';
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
    <Box my={1}>
      <Typography variant="subtitle2">
        {tree && selected
          ? 'Selected candidate proximity'
          : 'Candidate proximity'}
        {score !== null ? ` · ${score}/10` : ''}
      </Typography>
      {score !== null && (
        <Tooltip title="Distance within the 6 m search radius: 10 is closest, 1 is furthest. Date order and organization ownership are eligibility checks; project may change over time. Photos are not analyzed; this is not a match probability.">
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
function Photo({ url, label, onOpen }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [url]);
  const src = safeUrl(url);
  if (!src || failed)
    return (
      <Box className="matching-photo-missing" role="status">
        Photo unavailable. Check observation history or leave this capture for
        later.
      </Box>
    );
  const img = (
    <img
      className="matching-image"
      src={src}
      alt={label}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
  return onOpen ? (
    <button
      type="button"
      className="matching-photo-button"
      aria-label={'Enlarge ' + label.toLowerCase() + ' photo'}
      onClick={onOpen}
    >
      {img}
    </button>
  ) : (
    img
  );
}
const tasks = {
  candidates: 'Compare with earlier trees',
  unregistered: 'No eligible earlier tree',
  all: 'All unmatched observations',
};
function readFilters(search) {
  const p = new URLSearchParams(search);
  return {
    sessionId: p.get('sessionId') || '',
    captureId: p.get('captureId') || '',
    projectId: p.get('projectId') || '',
    startDate: p.get('startDate') || '',
    endDate: p.get('endDate') || '',
    reviewMode:
      p.get('reviewMode') || (p.get('captureId') ? 'all' : 'candidates'),
  };
}
function CandidateHistory({ captureId, treeId, onPhoto }) {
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
          <Button
            onClick={() => onPhoto(c)}
            aria-label="Enlarge historical observation photo"
            style={{ minWidth: 64, marginRight: 8 }}
          >
            <img
              src={safeUrl(c.image_url)}
              alt="Earlier tree observation"
              style={{ width: 56, height: 56, objectFit: 'cover' }}
            />
          </Button>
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
function Audit({ revision = 0, projects = [] }) {
  const [open, setOpen] = useState(false),
    [page, setPage] = useState(0);
  const query = useDomainData('/matching/history', { page, size: 25 }, open);
  const previousRevision = useRef(revision);
  useEffect(() => {
    if (previousRevision.current !== revision && open) query.refetch();
    previousRevision.current = revision;
  }, [revision, open, query.refetch]);

  return (
    <Box mt={3}>
      <Button onClick={() => setOpen((v) => !v)}>
        {open ? 'Hide' : 'Show'} organization matching audit trail
      </Button>
      {open && (
        <>
          <Typography variant="caption" color="textSecondary">
            All projects in this organization.
          </Typography>
          <QueryState query={query} />
          {(query.data?.rows || []).map((e) => (
            <Box key={e.id} py={1}>
              <Typography>
                {dateTime(e.created_at)} UTC ·{' '}
                {e.decision === 'new_tree' ? 'New tree' : 'Matched tree'} ·
                Capture {shortId(e.capture_id)} → Tree {shortId(e.tree_id)}
              </Typography>
              <Typography variant="body2">
                {projects.find((p) => p.id === e.project_id)?.name ||
                  (e.project_id
                    ? 'Project ' + shortId(e.project_id)
                    : 'No project')}{' '}
                · {e.reason || 'No note added'} · Reviewer{' '}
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
    location = useLocation(),
    history = useHistory();
  const [filters, setFilters] = useState(() => readFilters(location.search)),
    [draft, setDraft] = useState(() => readFilters(location.search));
  const [advanced, setAdvanced] = useState(false),
    [rules, setRules] = useState(false),
    [details, setDetails] = useState(false),
    [page, setPage] = useState(0),
    [index, setIndex] = useState(0);
  const [treeId, setTreeId] = useState(''),
    [selectedVersion, setSelectedVersion] = useState(''),
    [candidateIndex, setCandidateIndex] = useState(0),
    [newTree, setNewTree] = useState(false),
    [confirmNew, setConfirmNew] = useState(false);
  const [reason, setReason] = useState(''),
    [noteOpen, setNoteOpen] = useState(false),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(''),
    [error, setError] = useState(''),
    [historyTree, setHistoryTree] = useState(null),
    [grower, setGrower] = useState(null),
    [zoom, setZoom] = useState(null),
    [savedId, setSavedId] = useState(''),
    [decisions, setDecisions] = useState(0);
  const command = useRef(null),
    previousOrg = useRef(domain.organizationId);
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
    const next = readFilters(location.search);
    setDraft(next);
    setFilters(next);
    setPage(0);
    setIndex(0);
    setError('');
    setNotice('');
  }, [location.search, domain.platform, domain.setOrganizationId]);
  const projects = useDomainData('/projects', { size: 100 }, enabled),
    queue = useDomainData('/matching', { ...filters, page, size: 25 }, enabled);
  const appliedTask =
    queue.data?.reviewMode || (queue.data ? 'all' : filters.reviewMode);
  const taskUnavailable =
    Boolean(queue.data) && appliedTask !== filters.reviewMode;
  const rows = queue.data?.rows || [],
    current = rows[index];
  const detail = useDomainData(
    '/matching/' + current?.id,
    {},
    enabled && Boolean(current)
  );
  // Never let cached details from another capture remain actionable.
  const capture =
      current && detail.data?.capture?.id === current.id
        ? detail.data.capture
        : null,
    candidates = capture ? detail.data?.candidates || [] : [];
  const chosen = candidates.find(
    (t) => t.id === treeId && t.version === selectedVersion
  );
  const visibleIndex = chosen
    ? candidates.indexOf(chosen)
    : Math.min(candidateIndex, Math.max(0, candidates.length - 1));
  const visible = candidates[visibleIndex];
  const working = busy || queue.isFetching,
    canSave =
      Boolean(capture) &&
      !working &&
      !detail.isFetching &&
      savedId !== capture?.id &&
      !capture?.token_id &&
      !capture?.token_issued &&
      Boolean(newTree ? confirmNew : chosen);
  useEffect(() => {
    setIndex(0);
    setPage(0);
    setNotice('');
    setError('');
    if (
      previousOrg.current &&
      domain.organizationId &&
      previousOrg.current !== domain.organizationId
    ) {
      const next = { ...readFilters(''), reviewMode: filters.reviewMode };
      setFilters(next);
      setDraft(next);
    }
    previousOrg.current = domain.organizationId;
    // Project/session IDs from another organization are never carried into its queue.
  }, [domain.organizationId, filters.reviewMode]);
  useEffect(() => {
    setTreeId('');
    setSelectedVersion('');
    setCandidateIndex(0);
    setConfirmNew(false);
    setNewTree(false);
    setReason('');
    setNoteOpen(false);
    setHistoryTree(null);
    setDetails(false);
    setZoom(null);
    setSavedId('');
    setError('');
    command.current = null;
  }, [current?.id, capture?.version]);
  function changeFilters(next) {
    setFilters(next);
    setDraft(next);
    setPage(0);
    setIndex(0);
    setNotice('');
    setError('');
    const p = new URLSearchParams();
    if (domain.organizationId) p.set('organizationId', domain.organizationId);
    Object.entries(next).forEach(([key, value]) => {
      if (value) p.set(key, value);
    });
    history.replace({
      pathname: location.pathname,
      search: '?' + p.toString(),
    });
  }
  function select(tree) {
    setTreeId(tree.id);
    setSelectedVersion(tree.version);
    setNewTree(false);
    setConfirmNew(false);
  }
  function candidateMove(next) {
    setCandidateIndex(next);
    setTreeId('');
    setSelectedVersion('');
    setConfirmNew(false);
    setNewTree(false);
    setHistoryTree(null);
  }
  function move(next) {
    setNotice('');
    setError('');
    if (next > 0) {
      if (index < rows.length - 1) setIndex((i) => i + 1);
      else {
        setPage((p) => p + 1);
        setIndex(0);
      }
    } else if (index) setIndex((i) => i - 1);
    else {
      setPage((p) => p - 1);
      setIndex(24);
    }
  }
  function dropCandidate(event) {
    event.preventDefault();
    if (working || detail.isFetching || !capture) return;
    try {
      const d = JSON.parse(
          event.dataTransfer.getData('application/x-treetracker-candidate')
        ),
        tree = candidates.find(
          (t) => t.id === d.treeId && t.version === d.treeVersion
        );
      if (
        d.captureId !== capture.id ||
        d.captureVersion !== capture.version ||
        !tree
      )
        return;
      setCandidateIndex(candidates.indexOf(tree));
      select(tree);
    } catch (_) {
      /* Unrelated/stale drags never select or save a tree. */
    }
  }
  async function save() {
    if (!canSave) return;
    const savedCapture = capture.id,
      mode = newTree ? 'new_tree' : 'existing_tree';
    const body = {
      organizationId: domain.organizationId,
      mode,
      captureVersion: capture.version,
      treeId: newTree ? undefined : chosen?.id,
      treeVersion: newTree ? undefined : chosen?.version,
      confirmNewTree: newTree && confirmNew,
      reason,
    };
    const signature = JSON.stringify(body);
    if (command.current?.signature !== signature)
      command.current = { signature, id: crypto.randomUUID() };
    setBusy(true);
    setError('');
    try {
      const result = await domainRequest(
        '/matching/' + savedCapture + '/decision',
        { method: 'POST', data: { ...body, requestId: command.current.id } }
      );
      setSavedId(savedCapture);
      setDecisions((n) => n + 1);
      setNotice(
        (newTree ? 'New tree registered' : 'Capture matched') +
          ' · ' +
          shortId(result.tree_id)
      );
      setTreeId('');
      setSelectedVersion('');
      setConfirmNew(false);
      setReason('');
      try {
        const refreshed = await queue.refetch();
        if (refreshed?.isError || refreshed?.error)
          throw new Error('Queue refresh failed');
        const nextRows =
          refreshed?.data?.rows || rows.filter((r) => r.id !== savedCapture);
        const desired = rows[index + 1]?.id;
        if (!nextRows.length && page) {
          setPage((p) => p - 1);
          setIndex(24);
        } else {
          const at = nextRows.findIndex((r) => r.id === desired);
          setIndex(
            at >= 0 ? at : Math.min(index, Math.max(0, nextRows.length - 1))
          );
        }
      } catch (_) {
        setError(
          'Your decision was saved. Refresh the queue to continue; do not submit this capture again.'
        );
      }
    } catch (e) {
      setError(
        errorMessage(e) +
          ' Your decision may not have reached the server. Refresh to check, or retry the same decision.'
      );
    } finally {
      setBusy(false);
    }
  }
  function enlarge(tree = visible) {
    setZoom({
      url: tree?.image_url || null,
      date: tree?.last_observed || tree?.captured_at,
      label: 'Earlier tree observation',
    });
  }
  const empty = !queue.isFetching && !queue.isError && !rows.length;
  return (
    <DomainPage title="Capture matching" compact>
      {!permitted ? (
        <Alert severity="error">
          Capture verification permission is required.
        </Alert>
      ) : !domain.organizationId ? (
        <Alert severity="info">
          Choose one organization to review its unmatched captures.
        </Alert>
      ) : (
        <Box className="matching-workspace">
          <Paper variant="outlined" className="matching-filters">
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <TextField
                  select
                  fullWidth
                  size="small"
                  variant="outlined"
                  label="Review task"
                  value={draft.reviewMode}
                  disabled={busy}
                  onChange={(e) =>
                    changeFilters({ ...filters, reviewMode: e.target.value })
                  }
                >
                  {Object.entries(tasks).map(([key, label]) => (
                    <MenuItem key={key} value={key}>
                      {label}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  select
                  fullWidth
                  size="small"
                  variant="outlined"
                  label="Project"
                  value={draft.projectId}
                  disabled={busy}
                  onChange={(e) =>
                    changeFilters({
                      ...filters,
                      projectId: e.target.value,
                      sessionId: '',
                      captureId: '',
                    })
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
            </Grid>
            <Box display="flex" flexWrap="wrap" alignItems="center" mt={1}>
              <Button
                size="small"
                aria-expanded={advanced}
                onClick={() => setAdvanced((v) => !v)}
              >
                {advanced ? 'Hide filters' : 'More filters'}
              </Button>
              <Button
                size="small"
                aria-expanded={rules}
                onClick={() => setRules((v) => !v)}
              >
                How matching works
              </Button>
              <Button
                size="small"
                disabled={working}
                onClick={() => {
                  setTreeId('');
                  setSelectedVersion('');
                  setConfirmNew(false);
                  setNotice('');
                  setError('');
                  queue.refetch();
                  detail.refetch();
                }}
              >
                Refresh
              </Button>
              {(filters.sessionId ||
                filters.captureId ||
                filters.startDate ||
                filters.endDate) && (
                <Chip
                  size="small"
                  label="Additional filters active"
                  onClick={() => setAdvanced(true)}
                  onDelete={() =>
                    changeFilters({
                      ...filters,
                      sessionId: '',
                      captureId: '',
                      startDate: '',
                      endDate: '',
                    })
                  }
                />
              )}
            </Box>
            <Collapse in={advanced}>
              <Grid container spacing={2} style={{ marginTop: 4 }}>
                {['sessionId', 'captureId', 'startDate', 'endDate'].map(
                  (field) => (
                    <Grid key={field} item xs={12} sm={6}>
                      <TextField
                        fullWidth
                        size="small"
                        variant="outlined"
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
                  )
                )}
              </Grid>
              <Box mt={1}>
                <Button disabled={busy} onClick={() => changeFilters(draft)}>
                  Apply filters
                </Button>
                <Button
                  disabled={busy}
                  onClick={() => changeFilters(readFilters(''))}
                >
                  Reset filters
                </Button>
              </Box>
            </Collapse>
            <Collapse in={rules}>
              <Alert severity="info">
                Only approved, unmatched captures are listed. Eligible trees
                must belong to the same organization, within 6 metres. A tree's
                project can differ or change over time.
                Their first observation must be at least 30 days earlier, and
                this capture must be newer than their latest observation.
                Proximity measures distance only; compare photos and history. No
                candidate does not prove this is a new tree.
              </Alert>
            </Collapse>
          </Paper>
          <Box className="matching-progress">
            <Typography variant="body2">
              {tasks[appliedTask]} · oldest first
              {current ? ' · Queue position ' + (page * 25 + index + 1) : ''}
            </Typography>
            <Typography variant="body2" color="textSecondary">
              {decisions} saved this visit
            </Typography>
          </Box>
          {taskUnavailable && (
            <Alert severity="info">
              Showing all unmatched observations because the selected review
              task is unavailable. Choose All unmatched observations or refresh
              after the update.
            </Alert>
          )}
          {error && <Alert severity="error">{error}</Alert>}
          <QueryState query={queue} />
          {empty && (
            <Alert severity="info">
              {filters.reviewMode === 'candidates'
                ? 'No observations have an eligible earlier tree in this scope. You can review observations without candidates and establish a baseline tree after checking the evidence.'
                : filters.reviewMode === 'unregistered'
                ? 'No observations without candidates remain in this scope.'
                : 'No approved unmatched captures found for these filters.'}
              <Box mt={1}>
                <Button
                  onClick={() =>
                    changeFilters({
                      ...filters,
                      reviewMode:
                        filters.reviewMode === 'candidates'
                          ? 'unregistered'
                          : 'candidates',
                    })
                  }
                >
                  {filters.reviewMode === 'candidates'
                    ? 'Review observations without candidates'
                    : 'Compare with earlier trees'}
                </Button>
              </Box>
            </Alert>
          )}
          {current && (
            <>
              <QueryState query={detail} />
              {capture && (
                <>
                  <Box className="matching-board">
                    <Paper
                      variant="outlined"
                      className="matching-card"
                      role="region"
                      aria-label="Capture matching drop area"
                      onDrop={dropCandidate}
                      onDragOver={(e) => {
                        if (
                          !working &&
                          !detail.isFetching &&
                          Array.from(e.dataTransfer.types || []).includes(
                            'application/x-treetracker-candidate'
                          )
                        ) {
                          e.preventDefault();
                          e.dataTransfer.dropEffect = 'copy';
                        }
                      }}
                    >
                      <Typography variant="subtitle1" component="h2">
                        Current capture
                      </Typography>
                      <Typography variant="caption" display="block">
                        Approved · {dateTime(capture.captured_at)} UTC
                      </Typography>
                      <Photo
                        url={capture.image_url}
                        label="Current capture"
                        onOpen={() => enlarge()}
                      />
                      <Button
                        size="small"
                        onClick={() => setGrower(capture.grower_account_id)}
                        disabled={!capture.grower_account_id}
                      >
                        {capture.grower_name || 'Grower unavailable'}
                      </Button>
                      <Typography variant="caption" display="block">
                        {capture.project_name || 'No project'} · GPS accuracy{' '}
                        {capture.gps_accuracy ?? 'unknown'} m
                      </Typography>
                      {chosen && <CandidateScore tree={chosen} />}
                    </Paper>
                    <Paper
                      variant="outlined"
                      className={
                        'matching-card' +
                        (chosen ? ' matching-card-selected' : '')
                      }
                      role="region"
                      aria-label="Earlier tree comparison"
                    >
                      <Typography variant="subtitle1" component="h2">
                        {visible
                          ? 'Earlier tree photo'
                          : 'No eligible earlier tree'}
                      </Typography>
                      {visible ? (
                        <>
                          <Typography variant="caption" display="block">
                            Last seen {dateTime(visible.last_observed)} UTC
                          </Typography>
                          <Box
                            draggable={!working && !detail.isFetching}
                            aria-label="Draggable candidate photo"
                            onDragStart={(e) => {
                              e.dataTransfer.effectAllowed = 'copy';
                              e.dataTransfer.setData(
                                'application/x-treetracker-candidate',
                                JSON.stringify({
                                  captureId: capture.id,
                                  captureVersion: capture.version,
                                  treeId: visible.id,
                                  treeVersion: visible.version,
                                })
                              );
                            }}
                          >
                            <Photo
                              url={visible.image_url}
                              label="Candidate tree"
                              onOpen={() => enlarge()}
                            />
                          </Box>
                          <Box className="matching-candidate-nav">
                            <Button
                              size="small"
                              disabled={working || visibleIndex === 0}
                              onClick={() => candidateMove(visibleIndex - 1)}
                            >
                              Previous tree
                            </Button>
                            <Typography variant="caption">
                              {visibleIndex + 1} / {candidates.length}
                              {detail.data?.candidatesTruncated ? '+' : ''}
                            </Typography>
                            <Button
                              size="small"
                              disabled={
                                working || visibleIndex >= candidates.length - 1
                              }
                              onClick={() => candidateMove(visibleIndex + 1)}
                            >
                              Next tree
                            </Button>
                          </Box>
                          <Typography variant="body2">
                            {Number(visible.distance_m).toFixed(1)} m away ·
                            Tree {shortId(visible.id)}
                          </Typography>
                          <Typography variant="caption" display="block">
                            First recorded {dateTime(visible.first_observed)}{' '}
                            UTC
                          </Typography>
                          <CandidateScore tree={visible} selected={false} />
                          <Button
                            fullWidth
                            variant={chosen ? 'contained' : 'outlined'}
                            color="primary"
                            disabled={working || detail.isFetching}
                            onClick={() => select(visible)}
                          >
                            {chosen
                              ? 'Selected — confirm below'
                              : 'Select this tree'}
                          </Button>
                        </>
                      ) : (
                        <Box className="matching-empty-comparison">
                          <Typography>
                            No earlier tree meets the current search rules.
                          </Typography>
                          <Typography variant="body2" color="textSecondary">
                            This may be a first observation, or an existing tree
                            may fall outside those rules. Check the evidence
                            before registering a new tree.
                          </Typography>
                        </Box>
                      )}
                    </Paper>
                  </Box>
                  {visible && (
                    <Box mt={1}>
                      <Button
                        size="small"
                        onClick={() =>
                          setHistoryTree(
                            historyTree === visible.id ? null : visible.id
                          )
                        }
                      >
                        {historyTree === visible.id ? 'Hide' : 'View'}{' '}
                        observation history · {visible.capture_count}
                      </Button>
                      <Button size="small" onClick={() => enlarge()}>
                        Enlarge comparison
                      </Button>
                    </Box>
                  )}
                  {historyTree && (
                    <Paper variant="outlined" className="matching-details">
                      <CandidateHistory
                        captureId={capture.id}
                        treeId={historyTree}
                        onPhoto={(c) =>
                          setZoom({
                            url: c.image_url,
                            date: c.captured_at,
                            label: 'Earlier observation',
                          })
                        }
                      />
                    </Paper>
                  )}
                  <Box>
                    <Button
                      size="small"
                      aria-expanded={details}
                      onClick={() => setDetails((v) => !v)}
                    >
                      Capture details
                    </Button>
                    <Button
                      size="small"
                      component="a"
                      href={
                        'https://www.google.com/maps/search/?api=1&query=' +
                        encodeURIComponent(capture.lat + ',' + capture.lon)
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      View location ↗
                    </Button>
                  </Box>
                  <Collapse in={details}>
                    <Paper variant="outlined" className="matching-details">
                      <Typography
                        variant="body2"
                        style={{ overflowWrap: 'anywhere' }}
                      >
                        Capture: {capture.id}
                        <br />
                        Session: {capture.session_id}
                        <br />
                        GPS accuracy: {capture.gps_accuracy ?? 'Unknown'} m
                      </Typography>
                      <Typography variant="body2">{capture.note}</Typography>
                      <Typography variant="caption">
                        {capture.attributes?.session_kind ===
                        'legacy_upload_batch_not_confirmed_tracking_session'
                          ? 'Imported historical upload batch; not a confirmed tracking session.'
                          : ''}
                      </Typography>
                    </Paper>
                  </Collapse>
                  <Paper
                    variant="outlined"
                    className="matching-decision"
                    role="region"
                    aria-label="Matching decision"
                  >
                    {(capture.token_id || capture.token_issued) && (
                      <Alert severity="warning">
                        This capture has token links. Reconcile them before
                        matching.
                      </Alert>
                    )}
                    {treeId && !chosen && (
                      <Alert severity="warning">
                        The selected tree changed. Compare and select it again.
                      </Alert>
                    )}
                    {!visible || newTree ? (
                      <FormControlLabel
                        control={
                          <Checkbox
                            checked={confirmNew}
                            disabled={working || savedId === capture.id}
                            onChange={(e) => {
                              setNewTree(true);
                              setConfirmNew(e.target.checked);
                              setTreeId('');
                              setSelectedVersion('');
                            }}
                          />
                        }
                        label="I reviewed the evidence and confirm this is a distinct new tree"
                      />
                    ) : (
                      <Typography variant="body2">
                        {chosen
                          ? 'Selected tree ' +
                            shortId(chosen.id) +
                            ' — ready to confirm.'
                          : 'Compare the photos, then select a tree or drag its photo onto the current capture.'}
                      </Typography>
                    )}
                    {visible && (
                      <Button
                        size="small"
                        disabled={working}
                        onClick={() => {
                          setNewTree((v) => !v);
                          setConfirmNew(false);
                          setTreeId('');
                          setSelectedVersion('');
                        }}
                      >
                        {newTree
                          ? 'Return to comparing trees'
                          : 'None of these — review as a new tree'}
                      </Button>
                    )}
                    <Box>
                      <Button
                        size="small"
                        onClick={() => setNoteOpen((v) => !v)}
                      >
                        {noteOpen ? 'Hide note' : 'Add note (optional)'}
                      </Button>
                    </Box>
                    <Collapse in={noteOpen}>
                      <TextField
                        id="matching-reason"
                        fullWidth
                        multiline
                        rowsMax={3}
                        size="small"
                        variant="outlined"
                        label="Matching reason (optional)"
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        inputProps={{ maxLength: 2000 }}
                      />
                    </Collapse>
                    <Box className="matching-actions">
                      <Button
                        disabled={working || (!page && !index)}
                        onClick={() => move(-1)}
                      >
                        Previous capture
                      </Button>
                      <Button
                        disabled={
                          working ||
                          (index >= rows.length - 1 && !queue.data?.hasNext)
                        }
                        onClick={() => move(1)}
                      >
                        Next without saving
                      </Button>
                      <Button
                        variant="contained"
                        color="primary"
                        disabled={!canSave}
                        onClick={save}
                      >
                        {busy
                          ? 'Saving…'
                          : newTree || !visible
                          ? 'Register new tree'
                          : 'Confirm match'}
                      </Button>
                    </Box>
                    <Typography variant="caption" color="textSecondary">
                      Decisions are logged. Leaving for later saves nothing.
                    </Typography>
                  </Paper>
                  <Dialog
                    open={Boolean(zoom)}
                    onClose={() => setZoom(null)}
                    fullWidth
                    maxWidth="lg"
                    aria-labelledby="matching-photo-title"
                    className="matching-photo-dialog"
                  >
                    <DialogTitle id="matching-photo-title">
                      {zoom?.url ? 'Compare photographs' : 'Capture photograph'}
                    </DialogTitle>
                    <DialogContent>
                      <Box
                        className={
                          zoom?.url ? 'matching-board' : 'matching-single-photo'
                        }
                      >
                        <Box>
                          <Typography>
                            Current · {dateTime(capture.captured_at)} UTC
                          </Typography>
                          <Photo
                            url={capture.image_url}
                            label="Enlarged current capture"
                          />
                        </Box>
                        {zoom?.url && (
                          <Box>
                            <Typography>
                              {zoom.label} · {dateTime(zoom.date)} UTC
                            </Typography>
                            <Photo
                              url={zoom.url}
                              label="Enlarged earlier observation"
                            />
                          </Box>
                        )}
                      </Box>
                    </DialogContent>
                    <DialogActions>
                      <Button onClick={() => setZoom(null)}>
                        Close photographs
                      </Button>
                    </DialogActions>
                  </Dialog>
                </>
              )}
              {!capture && (
                <Box className="matching-loading-navigation">
                  <Button
                    disabled={working || (!page && !index)}
                    onClick={() => move(-1)}
                  >
                    Previous capture
                  </Button>
                  <Button
                    disabled={
                      working ||
                      (index >= rows.length - 1 && !queue.data?.hasNext)
                    }
                    onClick={() => move(1)}
                  >
                    Next without saving
                  </Button>
                </Box>
              )}
            </>
          )}
          <Audit
            key={domain.organizationId}
            revision={decisions}
            projects={projects.data?.rows || []}
          />
          {grower && (
            <GrowerAccount
              growerId={grower}
              organizationId={domain.organizationId}
              onClose={() => setGrower(null)}
            />
          )}
          <Snackbar
            open={Boolean(notice)}
            autoHideDuration={6000}
            onClose={() => setNotice('')}
          >
            <Alert severity="success" onClose={() => setNotice('')}>
              {notice}
            </Alert>
          </Snackbar>
        </Box>
      )}
    </DomainPage>
  );
}
