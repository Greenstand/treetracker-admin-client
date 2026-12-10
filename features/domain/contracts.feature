@ndm @acceptance_spec @manual
Feature: Contracts and authorized documents
  Acceptance criteria for the domain administration integration.
  Roles and fixtures are defined in README.md.

  @UC-CON-001 @implemented
  Scenario: Read organization contracts and their payment information
    Given a user has view_contracts for Organization A
    When the user searches and pages Contracts
    Then matching agreements show worker, organization, status and available payment rates
    And the detail view includes description, notes and signing information when available

  @UC-CON-002 @implemented
  Scenario: Open only listed authorized documents
    Given a contract has listed document versions and an authorized document URL
    When the user opens its details
    Then document names and versions are displayed
    And an Open document action is offered for a supported URL
    And a successful empty document result is distinguished from a failed request

  @UC-CON-003 @implemented
  Scenario: Refuse unauthorized contract and document access
    Given a user lacks view_contracts or requests a contract outside their organization
    When the list or document API is requested directly
    Then private agreements and documents are not returned

  @UC-CON-004 @pending
  Scenario: Generate earnings and execute transfers through owning workflows
    Given earnings consolidation and provider payout integrations have been agreed
    When a user performs those actions from the new admin views
    Then the owning services authorize and audit each action
    And reading a contract alone never signs it or initiates payment

  @UC-CON-005 @implemented
  Scenario: Create an individual unsigned contract using shared agreement terms
    Given an organization administrator selects their organization
    And an open agreement and active project belong to that organization
    When they select a grower in that organization and set a positive capture quota and reason
    Then an unsigned contract references that project, grower and agreement
    And the quota is stored on the individual contract
    And creation records the actor and reason in the contract history

  @UC-CON-006 @implemented
  Scenario: Record manual mobile-money verification without sending money
    Given a Greenstand administrator has checked the registered recipient name using a test payment
    When they record the provider, account reference, transaction reference, check date and review outcome
    Then an immutable review entry records their identity and time
    And no payment, capture approval or contract signature is performed
    And organization users cannot read or record these private verification details

  @UC-CON-007 @implemented
  Scenario: Gate signing and preserve the beta contract lifecycle
    Given an unsigned project contract has a grower and positive quota
    When an authorized administrator records a signed status
    Then the latest worker review must be approved
    And signing records its verification reference and signing time
    And signed contracts can only become completed or cancelled
    And unsigned contracts can alternatively become aborted
    And stale status updates are refused without changing the contract
    And every successful status change records its actor and reason atomically

  @UC-CON-008 @implemented
  Scenario: Browse shared agreements separately from individual contracts
    Given a user has view_contracts for their organization
    When they switch to the Agreements tab
    Then agreements show shared payment terms, default quota, status and individual contract count
    And the detail view shows the earnings calculation rule and lifecycle dates
    And no agreement is opened or contract signed by browsing

  @UC-CON-009 @implemented
  Scenario: Create and open reusable agreement terms
    Given an organization administrator selects their organization
    When they provide shared terms, a funding organization, an authorized calculation rule, payment rate, currency, default quota and reason
    Then a planning agreement is created with an audited snapshot
    And it is unavailable for new contracts until explicitly opened
    And opening or closing requires a current expected status and reason
    And closing prevents new contracts without cancelling existing individual contracts

  @UC-CON-010 @implemented
  Scenario: Restrict the complete feature to Base and Crown subscriptions
    Given an organization has a Seed or Root subscription or no eligible subscription
    When a user opens Contracts or calls a contract or agreement API directly
    Then contract and agreement records and write operations are unavailable
    And the view offers subscription upgrade guidance
    And Base and Crown access still requires the user's organization permissions
    And Greenstand platform administrators retain operational access

  @UC-CON-011 @implemented
  Scenario: Keep contract mutation rules in the owning service
    Given the admin panel sends an authorized contract or agreement mutation
    When the admin API forwards it to the contract service
    Then the original bearer identity is independently verified by the owning service
    And the owning service enforces organization, subscription, role and lifecycle rules
    And legacy contract write routes cannot bypass approval or audit rules
    And forged actor headers never determine the audit reviewer

  @UC-CON-012 @implemented
  Scenario: Fail safely when the contract service is unavailable
    Given the owning contract service is unavailable or unconfigured
    When the admin API receives a contract mutation
    Then it reports service unavailability
    And no fallback database write or automatic mutation retry is attempted

  @UC-CON-013 @implemented
  Scenario: Allocate approved captures to the signed grower project contract
    Given a listed signed contract exists for a grower and project
    When an NDM capture collected after signing has current approved review evidence
    Then the grower, session project and resolved organization must match the contract
    And the contract service appends allocation evidence and advances approved quota progress
    And captures collected before signing or without approved evidence remain unallocated

  @UC-CON-014 @implemented
  Scenario: Preserve quota and prevent duplicate counting
    Given a signed contract has limited remaining quota
    When approved captures are reconciled repeatedly or by concurrent workers
    Then each capture can belong to only one contract ledger
    And locked quota accounting prevents allocations above the individual quota
    And overflow remains unallocated without automatic completion or payment

  @UC-CON-015 @implemented
  Scenario: Recover delayed approvals without a browser callback
    Given the owning contract worker was unavailable during verification
    When the worker resumes with allocation enabled and the service is not read-only
    Then durable NDM approval evidence is reconciled in bounded batches
    And completed or cancelled contracts do not receive new allocations

  @UC-CON-016 @implemented
  Scenario: Protect contract allocation evidence during ownership corrections
    Given a session contains captures allocated to an individual contract
    When a platform administrator tries to change its project or organization allocation
    Then the correction is refused pending explicit contract reconciliation
    And previous quota attribution and audit evidence are not silently moved

  @UC-CON-017 @implemented
  Scenario: View authorized allocation progress and history
    Given a user can view contracts in their organization
    When they refresh progress and open a contract
    Then allocated approved captures and quota are shown separately from payment status
    And a paged capture trail shows capture, verification and allocation times
    And allocation history from another organization is not disclosed

  @UC-CON-018 @implemented
  Scenario: Refuse competing signed contracts for the same grower and project
    Given one listed signed contract exists for a grower and project
    When an administrator signs another draft for that same pair
    Then signing is refused without closing the existing contract
    And a database constraint also protects concurrent signing requests
