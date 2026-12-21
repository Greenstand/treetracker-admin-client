import '@testing-library/jest-dom/extend-expect';
import React from 'react';
import {
  render,
  screen,
  fireEvent,
  waitFor,
  act,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Verify from './Verify';
import { domainRequest } from './api';
jest.mock('./api', () => ({
  domainRequest: jest.fn(),
  errorMessage: (error) => error.message,
}));
jest.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: jest.fn().mockResolvedValue() }),
}));
jest.mock('./VerificationSession', () => ({
  VerificationSessionPicker: () => null,
  VerificationSessionSummary: () => null,
}));
jest.mock('./GrowerAccount', () => () => null);
jest.mock('./SessionMap', () => () => null);
jest.mock('./DomainContext', () => {
  const queue = {
      rows: [
        {
          id: 'capture',
          status: 'unprocessed',
          updated_at: '2026-11-22T00:00:00Z',
          can_review: true,
          can_approve: true,
        },
      ],
    },
    catalog = { rows: [] };
  const queries = jest.fn();
  const session = { rows: [{ pending: 50 }] };
  return {
    _queries: queries,
    _queue: queue,
    _session: session,
    useDomain: () => ({
      permissions: ['verify_captures'],
      organizationId: 'org',
    }),
    useDomainData: (path, ...args) => {
      queries(path, ...args);
      return {
        isSuccess: true,
        refetch: jest.fn().mockResolvedValue(),
        data:
          path === '/verification'
            ? queue
            : path === '/sessions'
            ? session
            : catalog,
      };
    },
  };
});
jest.mock('./shared', () => ({
  DomainPage: ({ children }) => <div>{children}</div>,
  QueryState: () => null,
  Status: () => null,
  shortId: (value) => value || '',
  dateTime: (value) => value || '',
  safeUrl: (value) => value,
}));
it('retires legacy classification and remembered choices without adding hidden tags', async () => {
  Object.defineProperty(window, 'crypto', {
    configurable: true,
    value: { randomUUID: () => 'request' },
  });
  domainRequest.mockResolvedValue({ reviewed: 1 });
  render(
    <MemoryRouter>
      <Verify />
    </MemoryRouter>
  );
  expect(screen.queryByText('Classification')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('Simple leaf')).not.toBeInTheDocument();
  expect(
    screen.queryByLabelText('Remember form choices')
  ).not.toBeInTheDocument();
  fireEvent.change(screen.getByRole('textbox', { name: 'Additional tags' }), {
    target: { value: 'Field audit' },
  });
  fireEvent.click(screen.getByLabelText('Select capture capture'));
  fireEvent.click(screen.getByLabelText('Direct seeding'));
  fireEvent.click(screen.getByText('Submit approval'));
  await waitFor(() =>
    expect(domainRequest).toHaveBeenCalledWith(
      '/verification',
      expect.objectContaining({
        data: expect.objectContaining({
          morphology: 'direct_seeding',
          tags: ['Field audit'],
        }),
      })
    )
  );
  await waitFor(() => expect(screen.getByLabelText('Seedling')).toBeChecked());
});

it('loads effective organization species rather than the global catalogue', () => {
  const { _queries: useDomainData } = require('./DomainContext');
  useDomainData.mockClear();
  render(
    <MemoryRouter>
      <Verify />
    </MemoryRouter>
  );
  expect(useDomainData).toHaveBeenCalledWith(
    '/species-choices',
    expect.objectContaining({ organizationId: 'org', projectIds: 'none' }),
    true,
    true
  );
  expect(useDomainData.mock.calls.some(([path]) => path === '/species')).toBe(
    false
  );
});

const makeCapture = (id) => ({
  id,
  status: 'unprocessed',
  session_id: 'session-a',
  organization_id: 'org',
  updated_at: '2026-12-19T00:00:00Z',
  can_review: true,
  can_approve: true,
});
const renderSession = () =>
  render(
    <MemoryRouter initialEntries={['/verify?sessionId=session-a']}>
      <Verify />
    </MemoryRouter>
  );
beforeEach(() => {
  const { _queue: queue } = require('./DomainContext');
  queue.rows = [makeCapture('capture')];
  queue.hasNext = false;
  domainRequest.mockReset();
  Object.defineProperty(window, 'crypto', {
    configurable: true,
    value: { randomUUID: () => 'request' },
  });
});
it('defaults first observation off even with the New tree age, and confirms explicit older-tree registration', async () => {
  domainRequest.mockResolvedValue({
    reviewed: 1,
    first_observations: { requested: 1, registered: 1, pending: 0 },
  });
  renderSession();
  const flag = screen.getByLabelText('First observation for capture capture');
  expect(flag).not.toBeChecked();
  fireEvent.click(flag);
  fireEvent.click(screen.getByLabelText('Over two years'));
  fireEvent.click(screen.getByLabelText('Select capture capture'));
  fireEvent.click(screen.getByText('Submit approval'));
  expect(
    screen.getByText('Approve and register 1 new tree(s)?')
  ).toBeInTheDocument();
  expect(domainRequest).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Approve and register trees'));
  await waitFor(() =>
    expect(domainRequest).toHaveBeenCalledWith(
      '/verification',
      expect.objectContaining({
        data: expect.objectContaining({
          age: 2,
          captures: [
            expect.objectContaining({ id: 'capture', first_observation: true }),
          ],
        }),
      })
    )
  );
});
it('marks a whole session across pages, allows individual exceptions and clears on changing session', () => {
  const { _queue: queue } = require('./DomainContext');
  const { Router } = require('react-router-dom');
  const history = require('history').createMemoryHistory({
    initialEntries: ['/verify?sessionId=session-a'],
  });
  queue.rows = [makeCapture('first')];
  queue.hasNext = true;
  render(
    <Router history={history}>
      <Verify />
    </Router>
  );
  fireEvent.click(
    screen.getByText('Mark session as first observations (50 pending)')
  );
  expect(
    screen.getByLabelText('First observation for capture first')
  ).not.toBeChecked();
  fireEvent.click(screen.getByText('Mark session'));
  expect(
    screen.getByLabelText('First observation for capture first')
  ).toBeChecked();
  fireEvent.click(screen.getByLabelText('First observation for capture first'));
  queue.rows = [makeCapture('second')];
  fireEvent.click(screen.getByText('Next'));
  expect(
    screen.getByLabelText('First observation for capture second')
  ).toBeChecked();
  queue.rows = [makeCapture('first')];
  fireEvent.click(screen.getByText('Previous'));
  expect(
    screen.getByLabelText('First observation for capture first')
  ).not.toBeChecked();
  act(() => history.push('/verify?sessionId=session-b'));
  expect(
    screen.getByLabelText('First observation for capture first')
  ).not.toBeChecked();
});
it('never sends first-observation intent when rejecting a flagged capture', async () => {
  domainRequest.mockResolvedValue({ reviewed: 1 });
  renderSession();
  fireEvent.click(
    screen.getByLabelText('First observation for capture capture')
  );
  fireEvent.click(screen.getByLabelText('Select capture capture'));
  fireEvent.click(screen.getByText('Reject'));
  fireEvent.change(screen.getByLabelText(/Rejection reason/), {
    target: { value: 'Duplicate photo' },
  });
  fireEvent.click(screen.getByText('Submit rejection'));
  await waitFor(() => expect(domainRequest).toHaveBeenCalled());
  expect(
    domainRequest.mock.calls[0][1].data.captures[0].first_observation
  ).toBeUndefined();
});
it('retries only tree registration after a saved approval and can recover from the approved list', async () => {
  const { _queue: queue } = require('./DomainContext');
  queue.rows = [
    {
      ...makeCapture('capture'),
      can_review: false,
      can_approve: false,
      status: 'approved',
      processed_capture_id: 'capture',
      first_observation: true,
      first_observation_request_id: 'saved-request',
    },
  ];
  domainRequest.mockResolvedValue({ requested: 1, registered: 1, pending: 0 });
  renderSession();
  fireEvent.click(screen.getByText('Retry tree registration'));
  await waitFor(() =>
    expect(
      domainRequest
    ).toHaveBeenCalledWith('/verification/saved-request/first-observations', {
      method: 'POST',
      data: { organizationId: 'org' },
    })
  );
  expect(
    domainRequest.mock.calls.some(([url]) => url === '/verification')
  ).toBe(false);
});
