import React from 'react';
import '@testing-library/jest-dom/extend-expect';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import CaptureMatching, { proximityScore } from './CaptureMatching';
import { useDomain, useDomainData } from './DomainContext';
import { domainRequest } from './api';
jest.mock('./DomainContext', () => ({
  useDomain: jest.fn(),
  useDomainData: jest.fn(),
}));
jest.mock('./api', () => ({
  domainRequest: jest.fn(),
  errorMessage: (e) => e.message,
}));
jest.mock('./shared', () => ({
  DomainPage: ({ children }) => <main>{children}</main>,
  QueryState: () => null,
  dateTime: (v) => v,
  shortId: (v) => v,
  safeUrl: (v) => v,
}));
const capture = {
    id: 'capture',
    version: '2026-12-08 10:00:00+00',
    image_url: 'https://example.org/photo.jpg',
    session_id: 'session',
    lat: -5,
    lon: 39,
  },
  tree = {
    id: 'tree',
    version: '2026-12-08 09:00:00+00',
    image_url: 'https://example.org/photo.jpg',
    distance_m: 2,
    first_observed: '2026-11-01',
    last_observed: '2026-11-01',
    capture_count: 1,
  };
beforeEach(() => {
  useDomain.mockReturnValue({
    platform: true,
    organizationId: 'org',
    permissions: [],
  });
  useDomainData.mockImplementation((path) => ({
    data:
      path === '/matching'
        ? { rows: [capture] }
        : path === '/matching/capture'
        ? { capture, candidates: [tree] }
        : { rows: [] },
    refetch: jest.fn().mockResolvedValue(),
    isFetching: false,
  }));
  domainRequest.mockReset().mockResolvedValue({ tree_id: 'tree' });
  Object.defineProperty(window, 'crypto', {
    configurable: true,
    value: { randomUUID: () => 'request' },
  });
});
const open = () =>
  render(
    <MemoryRouter>
      <CaptureMatching />
    </MemoryRouter>
  );
it('asks platform users to choose an organization before matching', () => {
  useDomain.mockReturnValue({ platform: true, organizationId: null });
  open();
  expect(screen.getByText(/Choose one organization/)).toBeInTheDocument();
  expect(screen.queryByText('Create new tree')).not.toBeInTheDocument();
});
it('requires an explicit selected tree and an optional note then forwards both versions', async () => {
  open();
  fireEvent.click(screen.getByText('Select tree tree'));
  expect(screen.getByRole('button', { name: 'Confirm match' })).toBeEnabled();
  fireEvent.change(screen.getByLabelText('Matching reason (optional)'), {
    target: { value: 'Same tree on revisit' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm match' }));
  await waitFor(() =>
    expect(domainRequest).toHaveBeenCalledWith(
      '/matching/capture/decision',
      expect.objectContaining({
        data: expect.objectContaining({
          mode: 'existing_tree',
          treeId: 'tree',
          captureVersion: capture.version,
          treeVersion: tree.version,
          reason: 'Same tree on revisit',
        }),
      })
    )
  );
  expect(domainRequest).toHaveBeenCalledTimes(1);
});
it('does not create a tree without explicit distinct-tree confirmation', async () => {
  open();
  fireEvent.change(screen.getByLabelText('Matching reason (optional)'), {
    target: { value: 'Distinct tree' },
  });
  expect(
    screen.getByRole('button', { name: 'Create new tree' })
  ).toBeDisabled();
  fireEvent.click(screen.getByLabelText(/I reviewed the evidence/));
  fireEvent.click(screen.getByRole('button', { name: 'Create new tree' }));
  await waitFor(() =>
    expect(domainRequest).toHaveBeenCalledWith(
      '/matching/capture/decision',
      expect.objectContaining({
        data: expect.objectContaining({
          mode: 'new_tree',
          confirmNewTree: true,
        }),
      })
    )
  );
});
it('skip advances the review without writing a match', () => {
  useDomainData.mockImplementation((path) => ({
    data:
      path === '/matching'
        ? { rows: [capture, { ...capture, id: 'other' }] }
        : path.startsWith('/matching/')
        ? { capture, candidates: [tree] }
        : { rows: [] },
    refetch: jest.fn(),
    isFetching: false,
  }));
  open();
  fireEvent.click(screen.getByText('Skip / next'));
  expect(domainRequest).not.toHaveBeenCalled();
});

it('keeps session navigation usable while capture details are loading', () => {
  useDomainData.mockImplementation((path) => ({
    data:
      path === '/matching'
        ? { rows: [capture, { ...capture, id: 'other' }] }
        : path === '/matching/capture'
        ? undefined
        : { rows: [] },
    isFetching: path === '/matching/capture',
    refetch: jest.fn(),
  }));
  open();
  expect(screen.getByRole('button', { name: 'Skip / next' })).toBeEnabled();
  expect(screen.queryByText('Create new tree')).not.toBeInTheDocument();
});
it('carries a deep-linked capture/session and preselects platform organization context', () => {
  const org = '11111111-2222-4333-8444-555555555555',
    setOrganizationId = jest.fn();
  useDomain.mockReturnValue({
    platform: true,
    organizationId: 'org',
    permissions: [],
    setOrganizationId,
  });
  render(
    <MemoryRouter
      initialEntries={[
        '/capture-matching?organizationId=' +
          org +
          '&sessionId=session&captureId=capture',
      ]}
    >
      <CaptureMatching />
    </MemoryRouter>
  );
  expect(setOrganizationId).toHaveBeenCalledWith(org);
  expect(useDomainData).toHaveBeenCalledWith(
    '/matching',
    expect.objectContaining({ sessionId: 'session', captureId: 'capture' }),
    true
  );
});

it('shows the selected candidate score on the capture side without saving', () => {
  open();
  expect(
    screen.getByRole('meter', { name: 'Candidate proximity score' })
  ).toHaveAttribute('aria-valuenow', '7');
  expect(
    screen.queryByRole('meter', { name: 'Selected candidate proximity score' })
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByText('Select tree tree'));
  expect(
    screen.getByRole('meter', { name: 'Selected candidate proximity score' })
  ).toHaveAttribute('aria-valuenow', '7');
  expect(
    screen.getAllByText(/Distance only · not visual confidence/)[0]
  ).toBeInTheDocument();
  expect(domainRequest).not.toHaveBeenCalled();
});
it('scores only valid distances within the candidate radius', () => {
  expect(proximityScore(0)).toBe(10);
  expect(proximityScore(3)).toBe(5);
  expect(proximityScore(6)).toBe(1);
  [null, undefined, '', -1, 6.1, NaN, Infinity, 'unknown'].forEach(
    (distance) => {
      expect(proximityScore(distance)).toBeNull();
    }
  );
});

it('selects a dropped current candidate without saving and accepts an empty note', async () => {
  open();
  const data = new Map();
  const dataTransfer = {
    setData: (k, v) => data.set(k, v),
    getData: (k) => data.get(k),
    types: ['application/x-treetracker-candidate'],
  };
  fireEvent.dragStart(screen.getByLabelText('Draggable candidate photo'), {
    dataTransfer,
  });
  fireEvent.drop(
    screen.getByRole('region', { name: 'Capture matching drop area' }),
    { dataTransfer }
  );
  expect(domainRequest).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Confirm match' }));
  await waitFor(() =>
    expect(domainRequest).toHaveBeenCalledWith(
      '/matching/capture/decision',
      expect.objectContaining({
        data: expect.objectContaining({ treeId: 'tree', reason: '' }),
      })
    )
  );
});
it('ignores foreign and stale drag data', () => {
  open();
  for (const payload of [
    {
      captureId: 'other',
      captureVersion: capture.version,
      treeId: tree.id,
      treeVersion: tree.version,
    },
    {
      captureId: capture.id,
      captureVersion: capture.version,
      treeId: tree.id,
      treeVersion: 'stale',
    },
  ]) {
    fireEvent.drop(
      screen.getByRole('region', { name: 'Capture matching drop area' }),
      { dataTransfer: { getData: () => JSON.stringify(payload) } }
    );
    expect(
      screen.queryByRole('button', { name: 'Confirm match' })
    ).not.toBeInTheDocument();
  }
  expect(domainRequest).not.toHaveBeenCalled();
});
