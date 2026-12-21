import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Router } from 'react-router-dom';
import { createMemoryHistory } from 'history';
import LoginRoute from '../LoginRoute';
import { AppContext } from '../../context/AppContext';
import * as keycloak from '../../auth/keycloak';
import { isReleaseNoteDue, markReleaseNoteSeen } from '../../auth/releaseNote';

jest.mock(
  '../Login',
  () =>
    function LoginMock() {
      return <div>Login</div>;
    }
);

function renderLoginRoute({ isKeycloakEnabled = true } = {}) {
  const history = createMemoryHistory({
    initialEntries: [
      {
        pathname: '/login',
        state: {
          from: {
            pathname: '/captures',
            search: '?status=open',
            hash: '#section',
          },
        },
      },
    ],
  });

  return render(
    <AppContext.Provider
      value={{
        isKeycloakEnabled,
        user: undefined,
        authStatus: 'unauthenticated',
      }}
    >
      <Router history={history}>
        <LoginRoute />
      </Router>
    </AppContext.Provider>
  );
}

describe('LoginRoute', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    jest.spyOn(keycloak, 'loginToKeycloak').mockResolvedValue(false);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('stores post login path and redirects to keycloak callback', async () => {
    markReleaseNoteSeen();

    renderLoginRoute();

    await waitFor(() => {
      expect(keycloak.loginToKeycloak).toHaveBeenCalledWith(
        '/captures?status=open#section'
      );
    });
  });

  it('shows the legacy login form and no note when keycloak is off', () => {
    renderLoginRoute({ isKeycloakEnabled: false });

    expect(screen.getByText('Login')).toBeInTheDocument();
    expect(screen.queryByText('New Admin Panel')).not.toBeInTheDocument();
    expect(keycloak.loginToKeycloak).not.toHaveBeenCalled();
  });

  it('holds the redirect while the release note is unread', async () => {
    renderLoginRoute();

    expect(await screen.findByText('New Admin Panel')).toBeInTheDocument();
    expect(keycloak.loginToKeycloak).not.toHaveBeenCalled();
  });

  it('redirects once the release note is read, and remembers it', async () => {
    renderLoginRoute();

    userEvent.click(screen.getByTestId('release-note-continue'));

    await waitFor(() => {
      expect(keycloak.loginToKeycloak).toHaveBeenCalledWith(
        '/captures?status=open#section'
      );
    });

    expect(screen.queryByText('New Admin Panel')).not.toBeInTheDocument();
    expect(isReleaseNoteDue()).toBe(false);
  });
});
