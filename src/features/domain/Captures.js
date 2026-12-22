import React, { useState, useEffect } from 'react';
import {
  Button,
  Checkbox,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControlLabel,
  Grid,
  MenuItem,
  TextField,
  Typography,
} from '@material-ui/core';
import { Alert, Autocomplete } from '@material-ui/lab';
import { useDomain, useDomainData } from './DomainContext';
import { domainRequest, errorMessage } from './api';
import {
  DataTable,
  DomainPage,
  dateTime,
  shortId,
  safeUrl,
  Status,
} from './shared';
import MatchingLink from './MatchingLink';
import GrowerAccount from './GrowerAccount';
const empty = {
  search: '',
  status: 'all',
  startDate: '',
  endDate: '',
  growerId: '',
  captureId: '',
  sessionId: '',
  deviceIdentifier: '',
  growerIdentifier: '',
  projectId: '',
  speciesId: '',
  tag: '',
  matchingState: 'all',
  tokenStatus: 'all',
};
const columns = {
  id: 'Capture UUID',
  reference_id: 'Reference ID',
  grower_name: 'Grower',
  grower_account_id: 'Grower UUID',
  grower_identifier: 'Grower identifier',
  device_identifier: 'Device identifier',
  organization_name: 'Organization',
  project_name: 'Project',
  session_id: 'Session UUID',
  review_status: 'Verification status',
  species_name: 'Species',
  tree_id: 'Tree UUID',
  token_id: 'Token UUID',
  tags: 'Tags',
  note: 'Notes',
  captured_at: 'Captured (UTC)',
  uploaded_at: 'Uploaded (UTC)',
  lon: 'Longitude',
  lat: 'Latitude',
  image_url: 'Image URL',
};
export default function Captures() {
  const domain = useDomain(),
    enabled = Boolean(domain.organizationId);
  const [draft, setDraft] = useState(empty),
    [filters, setFilters] = useState(empty),
    [page, setPage] = useState(0),
    [size, setSize] = useState(25),
    [sort, setSort] = useState('captured_at'),
    [direction, setDirection] = useState('desc'),
    [selected, setSelected] = useState(null),
    [grower, setGrower] = useState(null),
    [exportOpen, setExportOpen] = useState(false),
    [exportColumns, setExportColumns] = useState(Object.keys(columns)),
    [downloading, setDownloading] = useState(false),
    [error, setError] = useState(''),
    [speciesSearch, setSpeciesSearch] = useState(''),
    [chosenSpecies, setChosenSpecies] = useState(null);
  const query = useDomainData(
      '/captures',
      { ...filters, page, size, sort, direction },
      enabled
    ),
    projects = useDomainData('/projects', { size: 100 }, enabled),
    species = useDomainData(
      '/species',
      { search: speciesSearch, size: 25 },
      enabled
    );
  const tagSuggestions = useDomainData(
    '/capture-tags',
    { search: draft.tag, projectId: draft.projectId || undefined, size: 25 },
    enabled &&
      (domain.platform || domain.permissions?.includes('verify_captures'))
  );
  useEffect(() => {
    setDraft(empty);
    setFilters(empty);
    setPage(0);
    setSelected(null);
    setError('');
    setChosenSpecies(null);
    setSpeciesSearch('');
    setExportOpen(false);
  }, [domain.organizationId]);
  const change = (key, value) =>
    setDraft((current) => ({ ...current, [key]: value }));
  const download = async () => {
    setDownloading(true);
    setError('');
    try {
      const blob = await domainRequest('/captures/export', {
        params: {
          ...filters,
          organizationId: domain.organizationId,
          sort,
          direction,
          columns: exportColumns.join(','),
        },
        responseType: 'blob',
      });
      const url = URL.createObjectURL(blob),
        link = document.createElement('a');
      link.href = url;
      link.download = 'captures.csv';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setExportOpen(false);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setDownloading(false);
    }
  };
  const tableColumns = [
    {
      field: 'id',
      label: 'Capture',
      sortable: false,
      render: (row) => (
        <Button onClick={() => setSelected(row)} title={row.id}>
          {shortId(row.id)}
        </Button>
      ),
    },
    {
      field: 'grower_name',
      label: 'Grower',
      render: (row) => (
        <Button
          disabled={!row.grower_account_id}
          onClick={() => setGrower(row.grower_account_id)}
        >
          {row.grower_name || 'Unavailable'}
        </Button>
      ),
    },
    { field: 'project_name', label: 'Project' },
    {
      field: 'review_status',
      label: 'Review',
      render: (row) => (
        <Status
          value={
            row.review_status === 'unprocessed'
              ? 'Awaiting verification'
              : row.review_status === 'unknown'
              ? 'Review unavailable'
              : row.review_status
          }
        />
      ),
    },
    {
      field: 'matching',
      label: 'Matching',
      sortable: false,
      render: (row) =>
        row.tree_id ? (
          <Typography title={row.tree_id}>
            Tree {shortId(row.tree_id)}
          </Typography>
        ) : row.can_match ? (
          <MatchingLink
            organizationId={row.organization_id}
            sessionId={row.session_id}
            captureId={row.id}
          >
            Match capture
          </MatchingLink>
        ) : row.review_status === 'approved' ? (
          <Typography>Reconciliation needed</Typography>
        ) : (
          <Typography>—</Typography>
        ),
    },
    { field: 'species_name', label: 'Species', sortable: false },
    { field: 'tags', label: 'Tags', sortable: false },
    {
      field: 'captured_at',
      label: 'Captured (UTC)',
      render: (row) => dateTime(row.captured_at),
    },
    { field: 'lat', label: 'Latitude' },
    { field: 'lon', label: 'Longitude' },
    {
      field: 'image_url',
      label: 'Image',
      sortable: false,
      render: (row) =>
        safeUrl(row.image_url) ? (
          <Button
            component="a"
            href={safeUrl(row.image_url)}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open photo
          </Button>
        ) : (
          'Unavailable'
        ),
    },
  ];
  return (
    <DomainPage
      title="Captures"
      actions={
        <>
          <MatchingLink>Match approved captures</MatchingLink>
          <Button
            variant="outlined"
            disabled={!enabled || downloading}
            onClick={() => setExportOpen(true)}
          >
            Export captures
          </Button>
        </>
      }
    >
      {!enabled ? (
        <Alert severity="info">
          Choose an organization to filter and download its captures.
        </Alert>
      ) : (
        <>
          <Grid container spacing={2} style={{ marginBottom: 16 }}>
            <Grid item xs={12}>
              <TextField
                id="capture-search"
                fullWidth
                label="Search captures, growers, projects or notes"
                variant="outlined"
                size="small"
                value={draft.search}
                onChange={(e) => change('search', e.target.value)}
              />
            </Grid>
            {['status', 'matchingState', 'tokenStatus'].map((field) => (
              <Grid item xs={12} sm={4} key={field}>
                <TextField
                  select
                  fullWidth
                  label={
                    {
                      status: 'Verification status',
                      matchingState: 'Matching status',
                      tokenStatus: 'Token status',
                    }[field]
                  }
                  variant="outlined"
                  size="small"
                  value={draft[field]}
                  onChange={(e) => change(field, e.target.value)}
                >
                  {(field === 'status'
                    ? [
                        ['all', 'All'],
                        ['unprocessed', 'Awaiting verification'],
                        ['approved', 'Approved'],
                        ['rejected', 'Rejected'],
                        ['unknown', 'Review unavailable'],
                      ]
                    : field === 'matchingState'
                    ? [
                        ['all', 'All'],
                        ['unmatched', 'Approved unmatched'],
                        ['matched', 'Matched'],
                      ]
                    : [
                        ['all', 'All'],
                        ['issued', 'Issued'],
                        ['unissued', 'Not issued'],
                      ]
                  ).map(([value, label]) => (
                    <MenuItem key={value} value={value}>
                      {label}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
            ))}
            {[
              'startDate',
              'endDate',
              'growerId',
              'captureId',
              'sessionId',
              'deviceIdentifier',
              'growerIdentifier',
            ].map((field) => (
              <Grid item xs={12} sm={4} key={field}>
                <TextField
                  id={'capture-filter-' + field}
                  fullWidth
                  label={
                    {
                      startDate: 'Start date (UTC)',
                      endDate: 'End date (UTC)',
                      growerId: 'Grower UUID',
                      captureId: 'Capture UUID',
                      sessionId: 'Session UUID',
                      deviceIdentifier: 'Device identifier',
                      growerIdentifier: 'Grower identifier',
                    }[field]
                  }
                  type={field.endsWith('Date') ? 'date' : 'text'}
                  InputLabelProps={{ shrink: true }}
                  variant="outlined"
                  size="small"
                  value={draft[field]}
                  onChange={(e) => change(field, e.target.value)}
                />
              </Grid>
            ))}
            <Grid item xs={12} sm={4}>
              <TextField
                select
                fullWidth
                label="Project"
                variant="outlined"
                size="small"
                value={draft.projectId}
                onChange={(e) => change('projectId', e.target.value)}
              >
                <MenuItem value="">All projects</MenuItem>
                {(projects.data?.rows || []).map((p) => (
                  <MenuItem key={p.id} value={p.id}>
                    {p.name}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={4}>
              <Autocomplete
                options={species.data?.rows || []}
                value={chosenSpecies}
                inputValue={speciesSearch}
                getOptionLabel={(s) =>
                  [s.herbarium_name, s.scientific_name]
                    .filter(Boolean)
                    .join(' · ')
                }
                getOptionSelected={(a, b) => a.id === b.id}
                onInputChange={(_, value) => setSpeciesSearch(value)}
                onChange={(_, value) => {
                  setChosenSpecies(value);
                  change('speciesId', value?.id || '');
                }}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    label="Species"
                    variant="outlined"
                    size="small"
                  />
                )}
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <Autocomplete
                freeSolo
                options={(tagSuggestions.data?.rows || []).map((t) => t.name)}
                inputValue={draft.tag}
                onInputChange={(_, value) => change('tag', value)}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    label="Organization tag"
                    variant="outlined"
                    size="small"
                  />
                )}
              />
            </Grid>
            <Grid item xs={12}>
              <Button
                variant="contained"
                color="primary"
                onClick={() => {
                  setFilters(draft);
                  setPage(0);
                }}
              >
                Apply filters
              </Button>
              <Button
                onClick={() => {
                  setDraft(empty);
                  setFilters(empty);
                  setPage(0);
                  setChosenSpecies(null);
                  setSpeciesSearch('');
                  setError('');
                }}
              >
                Reset filters
              </Button>
              <Button
                disabled={query.isFetching}
                onClick={() => void query.refetch()}
              >
                Refresh
              </Button>
            </Grid>
          </Grid>
          {error && <Alert severity="error">{error}</Alert>}
          <DataTable
            query={query}
            columns={tableColumns}
            page={page}
            setPage={setPage}
            size={size}
            setSize={setSize}
            sort={sort}
            setSort={setSort}
            direction={direction}
            setDirection={setDirection}
          />
        </>
      )}
      <Dialog
        open={exportOpen}
        fullWidth
        maxWidth="sm"
        onClose={() => !downloading && setExportOpen(false)}
      >
        <DialogTitle>Export captures</DialogTitle>
        <DialogContent>
          <Typography>
            Download the currently applied filters. Only the first 20,000
            records will be exported.
          </Typography>
          <Button onClick={() => setExportColumns(Object.keys(columns))}>
            Select all columns
          </Button>
          <Button onClick={() => setExportColumns([])}>Clear columns</Button>
          {Object.entries(columns).map(([key, label]) => (
            <FormControlLabel
              key={key}
              style={{ display: 'flex' }}
              control={
                <Checkbox
                  checked={exportColumns.includes(key)}
                  onChange={(e) =>
                    setExportColumns((current) =>
                      e.target.checked
                        ? [...current, key]
                        : current.filter((c) => c !== key)
                    )
                  }
                />
              }
              label={label}
            />
          ))}
          {error && <Alert severity="error">{error}</Alert>}
        </DialogContent>
        <DialogActions>
          <Button disabled={downloading} onClick={() => setExportOpen(false)}>
            Cancel
          </Button>
          <Button
            disabled={downloading || !exportColumns.length}
            color="primary"
            onClick={download}
          >
            {downloading ? 'Downloading…' : 'Download CSV'}
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={Boolean(selected)}
        fullWidth
        maxWidth="md"
        onClose={() => setSelected(null)}
      >
        <DialogTitle>Capture {selected?.id}</DialogTitle>
        <DialogContent>
          {selected && (
            <>
              <Typography>
                {selected.grower_name} · {selected.project_name || 'No project'}{' '}
                · {dateTime(selected.captured_at)} UTC
              </Typography>
              {safeUrl(selected.image_url) && (
                <img
                  src={safeUrl(selected.image_url)}
                  alt="Capture"
                  style={{
                    width: '100%',
                    maxHeight: 500,
                    objectFit: 'contain',
                  }}
                />
              )}
              <Typography>
                Review: {selected.review_status} · Session:{' '}
                {selected.session_id || 'Unavailable'}
              </Typography>
              <Typography>{selected.note}</Typography>
              {selected.can_match && (
                <MatchingLink
                  organizationId={selected.organization_id}
                  sessionId={selected.session_id}
                  captureId={selected.id}
                >
                  Match this capture
                </MatchingLink>
              )}
            </>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSelected(null)}>Close</Button>
        </DialogActions>
      </Dialog>
      {grower && (
        <GrowerAccount
          growerId={grower}
          organizationId={domain.organizationId}
          onClose={() => setGrower(null)}
        />
      )}
    </DomainPage>
  );
}
