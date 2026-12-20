// The Keycloak migration note shown before the sign-in redirect. END_DATE is
// the first day it is gone, so nothing has to be deployed to take it down.
export const END_DATE = '2027-04-01';

const STORAGE_KEY = 'keycloakMigrationNoteSeen';

export function isReleaseNoteDue(now = new Date()) {
  if (now >= new Date(END_DATE)) {
    return false;
  }

  try {
    return localStorage.getItem(STORAGE_KEY) !== 'true';
  } catch {
    // No storage means no way to remember a dismissal, so stay quiet.
    return false;
  }
}

export function markReleaseNoteSeen() {
  try {
    localStorage.setItem(STORAGE_KEY, 'true');
  } catch {
    /* storage unavailable, the note shows again next time */
  }
}
