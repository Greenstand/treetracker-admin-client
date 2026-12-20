import React, { useContext, useEffect, useRef, useState } from 'react';
import { Redirect, useLocation } from 'react-router-dom';
import Login from './Login';
import ReleaseNote from './ReleaseNote';
import { AppContext } from '../context/AppContext';
import { loginToKeycloak } from '../auth/keycloak';
import { LOGIN_PATH } from '../auth/constants';
import { isReleaseNoteDue, markReleaseNoteSeen } from '../auth/releaseNote';

function useKeycloakLoginRedirect(hold) {
  const { authStatus, isKeycloakEnabled, user } = useContext(AppContext);
  const location = useLocation();
  const redirectAttemptedRef = useRef(false);

  useEffect(() => {
    if (!isKeycloakEnabled || user) {
      redirectAttemptedRef.current = false;
      return;
    }

    if (authStatus !== 'unauthenticated') {
      return;
    }

    // The release note holds the redirect until the user reads it.
    if (hold) {
      return;
    }

    if (redirectAttemptedRef.current) {
      return;
    }

    redirectAttemptedRef.current = true;

    const fromPathname = location?.state?.from?.pathname;
    const hasValidFrom = fromPathname && fromPathname !== LOGIN_PATH;

    let redirectPath;
    if (hasValidFrom) {
      const search = location.state.from.search || '';
      const hash = location.state.from.hash || '';
      redirectPath = `${fromPathname}${search}${hash}`;
    } else {
      redirectPath = '/';
    }

    Promise.resolve(loginToKeycloak(redirectPath)).catch((error) => {
      console.error('Keycloak login redirect failed', error);
      redirectAttemptedRef.current = false;
    });
  }, [authStatus, isKeycloakEnabled, user, location, hold]);
}

export default function LoginRoute() {
  const appContext = useContext(AppContext);
  const location = useLocation();
  const [showReleaseNote, setShowReleaseNote] = useState(
    () => appContext.isKeycloakEnabled && isReleaseNoteDue()
  );

  useKeycloakLoginRedirect(showReleaseNote);

  if (appContext.user) {
    const from = location?.state?.from || { pathname: '/' };
    return <Redirect to={from} />;
  }

  if (showReleaseNote) {
    return (
      <ReleaseNote
        onContinue={() => {
          markReleaseNoteSeen();
          setShowReleaseNote(false);
        }}
      />
    );
  }

  return <Login />;
}
