import React from 'react';
import '@testing-library/jest-dom/extend-expect';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import MatchingLink, { matchingLocation } from './MatchingLink';
import { useDomain } from './DomainContext';
jest.mock('./DomainContext', () => ({ useDomain: jest.fn() }));
it('preserves organization, session, project and capture context in the link', () => {
  const url = matchingLocation({
    organizationId: 'org',
    sessionId: 'session',
    projectId: 'project',
    captureId: 'capture',
  });
  const query = new URLSearchParams(url.split('?')[1]);
  expect(query.get('organizationId')).toBe('org');
  expect(query.get('sessionId')).toBe('session');
  expect(query.get('projectId')).toBe('project');
  expect(query.get('captureId')).toBe('capture');
});
it('does not expose a matching action to staff without verification permission', () => {
  useDomain.mockReturnValue({ platform: false, permissions: [] });
  render(
    <MemoryRouter>
      <MatchingLink />
    </MemoryRouter>
  );
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
});
it('uses the row organization instead of a different current platform selection', () => {
  useDomain.mockReturnValue({ platform: true, organizationId: 'current' });
  render(
    <MemoryRouter>
      <MatchingLink organizationId="row" sessionId="session" />
    </MemoryRouter>
  );
  expect(screen.getByRole('link')).toHaveAttribute(
    'href',
    '/capture-matching?organizationId=row&sessionId=session'
  );
});
