import React from 'react';
import { Button } from '@material-ui/core';
import { Link } from 'react-router-dom';
import { useDomain } from './DomainContext';
export function matchingLocation({
  organizationId,
  sessionId,
  projectId,
  captureId,
} = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries({
    organizationId,
    sessionId,
    projectId,
    captureId,
  }))
    if (value) query.set(key, value);
  return '/capture-matching' + (query.toString() ? '?' + query.toString() : '');
}
export default function MatchingLink({
  organizationId,
  sessionId,
  projectId,
  captureId,
  children = 'Match captures',
  onClick,
  ...props
}) {
  const domain = useDomain();
  if (!domain.platform && !domain.permissions?.includes('verify_captures'))
    return null;
  return (
    <Button
      component={Link}
      role="link"
      size="small"
      {...props}
      to={matchingLocation({
        organizationId: organizationId || domain.organizationId,
        sessionId,
        projectId,
        captureId,
      })}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}
