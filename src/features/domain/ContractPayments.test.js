import React from 'react';
import '@testing-library/jest-dom/extend-expect';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ContractPayments from './ContractPayments';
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
const contract = { id: 'contract', organization_id: 'org' },
  earning = {
    id: 'earning',
    currency: 'USD',
    available: '0.30',
    outstanding: '0.30',
    confirmed: '0',
    recipient_linked: true,
  };
beforeEach(() => {
  useDomain.mockReturnValue({ canManageBilling: true });
  useDomainData.mockImplementation((path) => ({
    data: path.includes('liabilities')
      ? { rows: [earning] }
      : path === '/payments'
      ? { rows: [] }
      : {
          payment: {
            id: 'payment',
            status: 'recorded',
            amount: '0.10',
            currency: 'USD',
            recipient_snapshot: {},
          },
          events: [],
          evidence: [],
        },
    refetch: jest.fn().mockResolvedValue(),
    isFetching: false,
  }));
  domainRequest.mockReset().mockResolvedValue({ id: 'payment' });
  Object.defineProperty(window, 'crypto', {
    configurable: true,
    value: { randomUUID: () => 'request' },
  });
});
it('does not show payment controls to verification-only staff', () => {
  useDomain.mockReturnValue({ canManageBilling: false });
  render(<ContractPayments contract={contract} />);
  expect(screen.queryByText('Payments and settlement')).not.toBeInTheDocument();
});
it('explains that capture quota is not a payable liability', () => {
  useDomainData.mockReturnValue({ data: { rows: [] }, refetch: jest.fn() });
  render(<ContractPayments contract={contract} />);
  expect(
    screen.getByText(/No calculated earnings are linked/)
  ).toBeInTheDocument();
  expect(screen.queryByText('Record manual payment')).not.toBeInTheDocument();
});
it('records a partial decimal amount without confirming or initiating a transfer', async () => {
  render(<ContractPayments contract={contract} />);
  fireEvent.mouseDown(screen.getByLabelText('Earning to settle'));
  fireEvent.click(screen.getByRole('option'));
  fireEvent.change(screen.getByLabelText('Amount (USD)'), {
    target: { value: '0.10' },
  });
  for (const [label, value] of [
    ['Provider / bank', 'Test provider'],
    ['Transaction / receipt reference', 'REF-TEST'],
    ['Registered recipient name', 'Test recipient'],
    ['Recipient account / phone', 'TEST-ACCOUNT'],
    ['Reason / audit note', 'Test recording only'],
    ['External payment date', '2026-12-01T12:00'],
  ])
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  fireEvent.click(screen.getByText('Record manual payment'));
  await waitFor(() =>
    expect(domainRequest).toHaveBeenCalledWith(
      '/payments',
      expect.objectContaining({
        method: 'POST',
        data: expect.objectContaining({
          amount: '0.10',
          currency: 'USD',
          allocations: [{ earnings_id: 'earning', amount: '0.10' }],
        }),
      })
    )
  );
  expect(domainRequest).toHaveBeenCalledTimes(1);
  expect(await screen.findByText('Confirm settlement')).toBeInTheDocument();
});
