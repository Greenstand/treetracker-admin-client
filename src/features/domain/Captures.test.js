import React from 'react';
import '@testing-library/jest-dom/extend-expect';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Captures from './Captures';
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
jest.mock('./GrowerAccount', () => () => null);
jest.mock('./shared', () => ({
  DomainPage: ({ children, actions }) => (
    <main>
      {actions}
      {children}
    </main>
  ),
  DataTable: ({ query, columns }) => (
    <div>
      {query.data?.rows?.map((row) => (
        <div key={row.id}>
          {columns.map((col) => (
            <div key={col.field}>
              {col.render ? col.render(row) : row[col.field]}
            </div>
          ))}
        </div>
      ))}
    </div>
  ),
  dateTime: (v) => v,
  shortId: (v) => v,
  safeUrl: (v) => v,
  Status: ({ value }) => <span>{value}</span>,
}));
const org = '11111111-2222-4333-8444-555555555555';
beforeEach(() => {
  useDomain.mockReturnValue({
    platform: true,
    organizationId: org,
    permissions: ['verify_captures'],
  });
  useDomainData.mockImplementation((path) => ({
    data: {
      rows:
        path === '/captures'
          ? [
              {
                id: 'capture',
                organization_id: org,
                session_id: 'session',
                review_status: 'approved',
                can_match: true,
                captured_at: '2026-12-07',
              },
            ]
          : [],
    },
    refetch: jest.fn(),
  }));
  domainRequest.mockReset().mockResolvedValue(new Blob(['csv']));
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    value: jest.fn(() => 'blob:fixture'),
  });
  Object.defineProperty(URL, 'revokeObjectURL', {
    configurable: true,
    value: jest.fn(),
  });
  jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());
const open = () =>
  render(
    <MemoryRouter>
      <Captures />
    </MemoryRouter>
  );
it('uses the NDM directory and applies search only when Apply is clicked', () => {
  open();
  fireEvent.change(
    screen.getByLabelText('Search captures, growers, projects or notes'),
    { target: { value: 'annual' } }
  );
  expect(
    useDomainData.mock.calls.filter(([p]) => p === '/captures').at(-1)[1].search
  ).toBe('');
  fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }));
  expect(
    useDomainData.mock.calls.filter(([p]) => p === '/captures').at(-1)[1].search
  ).toBe('annual');
});
it('carries the NDM capture and organization into matching', () => {
  open();
  expect(screen.getByRole('link', { name: 'Match capture' })).toHaveAttribute(
    'href',
    '/capture-matching?organizationId=' +
      org +
      '&sessionId=session&captureId=capture'
  );
});
it('canceling export does not issue a download', () => {
  open();
  fireEvent.click(screen.getByRole('button', { name: 'Export captures' }));
  expect(screen.getByText(/first 20,000/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(domainRequest).not.toHaveBeenCalled();
});
it('downloads selected columns with applied filters and catches network failures', async () => {
  open();
  fireEvent.change(
    screen.getByLabelText('Search captures, growers, projects or notes'),
    { target: { value: 'annual' } }
  );
  fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }));
  fireEvent.click(screen.getByRole('button', { name: 'Export captures' }));
  fireEvent.click(screen.getByRole('button', { name: 'Clear columns' }));
  fireEvent.click(screen.getByRole('checkbox', {name:'Capture UUID'}));
  domainRequest.mockRejectedValue(new Error('Network Error'));
  fireEvent.click(screen.getByRole('button', { name: 'Download CSV' }));
  await waitFor(() =>
    expect(domainRequest).toHaveBeenCalledWith(
      '/captures/export',
      expect.objectContaining({
        params: expect.objectContaining({
          organizationId: org,
          search: 'annual',
          columns: 'id',
        }),
        responseType: 'blob',
      })
    )
  );
  expect((await screen.findAllByText('Network Error')).length).toBeGreaterThan(
    0
  );
});

it('starts a CSV attachment download and closes the export dialog on success',async()=>{open();fireEvent.click(screen.getByRole('button',{name:'Export captures'}));fireEvent.click(screen.getByRole('button',{name:'Download CSV'}));await waitFor(()=>expect(URL.createObjectURL).toHaveBeenCalled());expect(HTMLAnchorElement.prototype.click).toHaveBeenCalled();await waitFor(()=>expect(screen.queryByRole('button',{name:'Download CSV'})).not.toBeInTheDocument());});
