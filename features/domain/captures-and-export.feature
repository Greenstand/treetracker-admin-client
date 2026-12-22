@ndm @acceptance_spec @manual
Feature: Capture search and export
  Acceptance criteria for the domain administration integration.
  Roles and fixtures are defined in README.md.

  @UC-CAP-001 @implemented
  Scenario: Filter and inspect the NDM capture directory
    Given an authorized user opens Captures
    When they apply available status, date, grower, capture, device, species, tag and organization filters
    Then matching rows and the active filter state are displayed under NDM session/capture ownership
    And Apply and Reset controls operate on the table filters

  @UC-CAP-002 @implemented
  Scenario: Export selected columns from the NDM directory
    Given a capture filter has been applied
    When the user opens Export Captures and selects columns
    Then the download contains the selected columns for the filtered records
    And the export's twenty-thousand-record cap is disclosed
    And cancellation does not start a download

  @UC-CAP-003 @implemented
  Scenario: Read and export captures through NDM APIs
    Given an organization needs captures from the new domain model
    When Captures and its export are migrated
    Then capture identity, review status, grower, organization, project and coordinates come from NDM ownership
    And organization filters cannot be overridden to export another organization's data
    And pagination and export limits are applied consistently without duplicate raw/processed records

  @UC-CAP-004 @implemented
  Scenario: Use scoped tag suggestions in capture filters
    Given the capture filters request tag suggestions for the selected organization
    When the user searches the organization tag dictionary
    Then only the organization's authorized dictionary is offered
    And no public-schema tag ownership is guessed or silently copied

  @UC-CAP-005 @implemented
  Scenario: Keep network errors recoverable without a runtime overlay
    Given the capture directory or export request fails
    When the response reaches the client
    Then a handled error is displayed and the user can refresh or retry
    And no legacy local API request is launched by the NDM capture view

  @UC-CAP-006 @implemented
  Scenario: Protect selected-column CSV export
    Given an authorized user exports a filtered organization directory
    When fields contain spreadsheet formula prefixes, quotes or newlines
    Then CSV escaping preserves the data without executing formulas
    And only selected allowed columns and at most twenty thousand rows are downloaded
