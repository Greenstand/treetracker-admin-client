@ndm @acceptance_spec @manual
Feature: Capture matching handoff
  Acceptance criteria for the domain administration integration.
  Roles and fixtures are defined in README.md.

  @UC-MATCH-001 @implemented
  Scenario: Record a matching event as part of approval
    Given an approved capture needs downstream matching
    When the verification transaction commits
    Then one raised CaptureCreated event contains the NDM capture identity and required payload
    And the capture remains explicitly unmatched until matching assigns a real tree

  @UC-MATCH-002 @pending
  Scenario: Publish approved events and reconcile matching safely
    Given a raised capture event has not been published
    When the matching publisher processes it
    Then the event reaches the capture-created queue without legacy tree creation
    And retries do not create duplicate trees or capture associations
    And the panel eventually reflects the real matching outcome

  @UC-MATCH-003 @implemented
  Scenario: Review captures against same-organization trees across projects
    Given a verifier chooses an organization and optionally a project or session
    When they open capture matching
    Then only approved active unmatched NDM captures in that scope are listed
    And candidates are active trees within six metres with an observation at least thirty days earlier
    And all active tree history belongs to the same organization
    And tree observations may span projects, including null-project sessions
    And grower primary membership does not determine ownership

  @UC-MATCH-004 @implemented
  Scenario: Confirm an existing tree using current versions
    Given a verifier compares the capture with a candidate and its observation history
    When they select that tree with current capture and tree versions
    Then the owning Treetracker service links the capture and updates the latest observation atomically
    And reviewer, time, optional reason, project, policy and measured distance are retained in the audit
    And existing token links and capture ownership are unchanged

  @UC-MATCH-005 @implemented
  Scenario: Create a distinct tree only after explicit review
    Given an approved unmatched capture is available
    When the verifier confirms it represents a distinct new tree
    Then one NDM tree and its capture association are created atomically
    And one raised TreeCreated outbox event is recorded but not published by the manual module
    And retries with the same request return the original result
    And a reused request with different contents is rejected

  @UC-MATCH-006 @implemented
  Scenario: Reject stale or unauthorized matching
    Given a capture or candidate has changed or the caller lacks scoped verification permission
    When the caller submits a matching decision
    Then matching fails without partial tree or audit writes
    And token-linked unmatched captures require reconciliation
    And a read-only deployment refuses matching writes

  @UC-MATCH-007 @implemented
  Scenario: Enter matching from the work that needs it
    Given the verifier is in Verify, Tracking Sessions, a grower profile or Projects
    When they follow a matching action
    Then organization and available session, project or capture filters are carried into matching
    And a dashboard or Captures action opens the organization's matching queue
    And a pending or rejected capture is not presented as eligible for matching

  @UC-MATCH-008 @implemented
  Scenario: Protect tree history during project allocation correction
    Given a session contains tree-matched captures
    When an administrator attempts to change its project
    Then the correction is refused until tree history is reconciled
    And the original project and matching audit remain unchanged

  @UC-MATCH-009 @implemented
  Scenario: Explain the selected candidate proximity score
    Given an eligible candidate tree is available
    When the verifier selects the candidate
    Then each candidate shows a proximity score before selection
    And the capture side shows ten segments and a numeric score based only on distance within six metres
    And the score is labelled as proximity rather than visual confidence or match probability
    And missing or invalid distance never receives a score
    And selecting a candidate does not save a matching decision

  @UC-MATCH-010 @implemented
  Scenario: Drag a current candidate without committing a decision
    Given a verifier reviews an unmatched capture and its current candidates
    When they drag a candidate photo onto the capture
    Then that candidate is selected and its proximity score appears on the left
    And no decision is saved until Confirm match is pressed
    And foreign or stale drag payloads are ignored
    And a matching reason may be omitted while reviewer and decision audit are retained

  @UC-MATCH-011 @implemented
  Scenario: Separate comparison work from observations without candidates
    Given approved unmatched captures include revisits and observations with no eligible earlier tree
    When a verifier opens capture matching
    Then the default task lists observations with candidates using the same organization, distance and date policy as the comparison view
    And a separate task lists observations without candidates
    And the screen explains that no candidate does not prove a distinct new tree
    And the queue explains that observations are ordered oldest first within the selected task

  @UC-MATCH-012 @implemented
  Scenario: Compare photographs without losing the selected evidence
    Given a verifier is comparing a capture and an earlier tree in a narrow desktop panel
    When they inspect candidates or enlarge the photographs
    Then both photographs remain available side by side
    And moving to another candidate clears the prior selection
    And background candidate reordering does not silently replace the selected photograph
    And a changed capture or tree version requires review again
    And photographs, history and selection controls do not save a decision

  @UC-MATCH-013 @implemented
  Scenario: Save and continue without returning to deferred observations
    Given a verifier skipped one observation and selected a later capture's tree
    When they explicitly save that decision
    Then the next relevant observation is shown rather than returning to the skipped first row
    And a brief success message and visit count identify the saved decision
    And a failed queue refresh is distinguished from a failed decision
    And the already saved capture cannot be submitted again
    And an uncertain retry of the same command retains its request identity
