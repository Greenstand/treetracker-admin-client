@ndm @acceptance_spec @manual
Feature: Organization and platform dashboard
  Acceptance criteria for the domain administration integration.
  Roles and fixtures are defined in README.md.

  @UC-DASH-001 @implemented
  Scenario: Show scoped dashboard activity
    Given Organization A has projects, growers, active processed captures and tracking sessions
    When its member opens Dashboard
    Then the dashboard shows Organization A's counts for those resources
    And sessions awaiting review show the grower, UTC start or upload time, assigned project and pending capture count
    And Organization B's activity is excluded

  @UC-DASH-002 @implemented
  Scenario: Review the platform overview
    Given a platform administrator has selected all organizations
    When the administrator opens Dashboard
    Then the overview contains platform-wide domain counts
    And selecting one organization refreshes counts and activity for that organization

  @UC-DASH-003 @implemented
  Scenario: Navigate from a dashboard metric
    Given a user is viewing Dashboard
    When the user chooses Manage projects, View growers, View captures or View sessions
    Then the corresponding view opens with the current organization context

  @UC-DASH-004 @implemented
  Scenario: Distinguish an empty dashboard from a failed request
    Given an organization's dashboard request succeeds with no sessions awaiting review
    When Dashboard is displayed
    Then the recent activity section reports no sessions awaiting review
    But if the request fails an error and retry action are shown

  @UC-DASH-005 @pending
  Scenario: Align all dashboard metrics with total-managed quota definitions
    Given quota usage includes pending and rejected managed captures
    When dashboard and subscription usage are compared
    Then each metric documents whether it counts processed captures or total managed captures
    And the dashboard offers the agreed total-managed metric without silently relabelling processed counts

  @UC-DASH-006 @implemented
  Scenario: Preview only the selected organization's recorded project coverage
    Given the logged-in organization has project-assigned tracking sessions with recorded segment polygons
    When Dashboard loads the project map
    Then the map combines recorded outlines by project without loading individual captures
    And project names identify their outlines
    And overview dots keep small recorded areas visible at distant zoom
    And a dot or project focus action zooms to a recorded footprint without changing stored geometry
    And coverage is explicitly distinguished from defined project boundaries and planted area
    And projects without geometry are identified without invented locations
    And a platform administrator must select an organization before requesting project coverage
    And another organization's projects and sessions are excluded

  @UC-DASH-007 @implemented
  Scenario: Open session verification from the dashboard review queue
    Given the user has capture verification permission
    When they select Verify session in the awaiting-review queue
    Then verification opens with that complete session identifier selected

  @UC-DASH-008 @implemented
  Scenario: Show total-managed quota usage without inventing subscription limits
    Given the organization has managed captures, growers and projects
    When Dashboard loads quota usage
    Then used and allowed amounts are shown for its recognized subscription
    And over-quota resources are red with an upgrade link
    And billing lookup failure preserves usage but leaves limits unknown

  @UC-DASH-009 @implemented
  Scenario: Show project progress with distinct capture and tree targets
    Given an organization project has capture and tree targets
    When Dashboard loads project progress
    Then raw and processed versions of the same capture count only once
    And captures include all submission review statuses
    And tree progress counts distinct active trees linked to the project's active processed captures
    And missing targets are shown as not configured rather than zero targets

  @UC-DASH-010 @implemented
  Scenario: Report only authorized recorded unpaid earnings
    Given an authorized organization administrator has Base or Crown access
    When Dashboard requests recorded payments owed
    Then only active calculated earnings without payment timestamps and linked to the organization's contracts are included
    And balances in different currencies remain separate
    And paid, cancelled, inactive and unlinked records are excluded
    And an empty result is not presented as proof that nothing is owed
    And a failed request is not converted to a zero balance
    And verification-only staff and lower-tier organizations cannot read payment balances
