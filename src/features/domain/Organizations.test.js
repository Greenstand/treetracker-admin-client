import React from 'react';
import '@testing-library/jest-dom/extend-expect';
import { render, screen, fireEvent } from '@testing-library/react';
import Organizations from './Organizations';
import { useDomainData } from './DomainContext';
jest.mock('./DomainContext', () => ({ useDomainData: jest.fn() }));
jest.mock('./OrganizationGrowers', () => () => null);
jest.mock('./shared', () => ({
  DomainPage: ({ children }) => <main>{children}</main>,
  DataTable: () => null,
  OrganizationName: () => null,
  Status: () => null,
  dateTime: () => '',
}));
it('keeps retired rows out by default and provides an explicit management-only history toggle', () => {
  useDomainData.mockReturnValue({ data: { rows: [] }, refetch: jest.fn() });
  render(<Organizations />);
  expect(useDomainData.mock.calls.at(-1)[1].includeInactive).toBe(false);
  fireEvent.click(screen.getByLabelText('Show inactive organizations'));
  expect(useDomainData.mock.calls.at(-1)[1].includeInactive).toBe(true);
});
