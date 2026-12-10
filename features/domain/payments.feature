@ndm @acceptance_spec @manual
Feature: Contract payment ledger and private proof
  Manual settlement records are owned by the earnings/payment service.
  No action in this feature sends money through a payment provider.

  @UC-PAY-001 @implemented
  Scenario: Record a partial payment against a calculated earning
    Given an authorized Base or Crown organization administrator opens a contract
    And an active calculated earning identifies the linked grower or verified person
    When they record an exact decimal amount, method, provider, recipient account, external date, reference and reason
    Then the payment reserves the chosen liability amount in the same organization and currency
    And the remaining outstanding and unreserved balances are shown separately

  @UC-PAY-002 @implemented
  Scenario: Confirm settlement separately from recording and proof
    Given a payment is recorded but not confirmed
    When an authorized administrator confirms with its current status and an audit reason
    Then confirmed settlement reduces the outstanding balance exactly once
    And external paid date and application confirmation date remain distinct
    And no transfer is initiated and the legacy earning is not rewritten

  @UC-PAY-003 @implemented
  Scenario: Refuse duplicate or excessive settlement
    Given an earning has existing recorded or confirmed allocations
    When a request exceeds its unreserved balance or duplicates a normalized provider reference
    Then the transaction is refused without partial ledger writes
    And replaying an identical request returns the original record
    And a reused request with a different payload is refused

  @UC-PAY-004 @implemented
  Scenario: Preserve reversals, failures and voids in the ledger
    Given a payment has its current expected status
    When an authorized administrator records an allowed reversal, failure or void with a reason
    Then settlement and reservation balances reflect the new status
    And earlier payment amounts, allocations and audit events are retained
    And terminal records cannot be silently reopened

  @UC-PAY-005 @implemented
  Scenario: Keep receipt uploads private and independent of confirmation
    Given an authorized administrator opens a scoped payment
    When they upload valid PDF, PNG or JPEG bytes up to ten megabytes
    Then evidence is stored outside the public website and application image
    And its checksum, uploader and upload time are recorded
    And repeated identical content is not stored twice
    And uploads and authorized attachment downloads leave audit events
    And uploading a receipt does not confirm settlement

  @UC-PAY-006 @implemented
  Scenario: Enforce identity, organization and subscription boundaries
    Given a caller lacks a verified token, payment-management role or eligible subscription
    When they call the owning payment endpoints directly
    Then private balances, ledger records and receipt files are denied
    And a manager cannot access another organization's payment or receipt
    And the Admin API forwards the original bearer identity without local payment writes

  @UC-PAY-007 @implemented
  Scenario: Do not invent a liability from capture quota
    Given a contract has approved capture allocations but no calculated earnings
    When its payment section is opened
    Then it explains that no payable liability has been recorded
    And no payment form infers money owed from lifetime captures or quota alone
    And an unresolved grower to payee mapping blocks settlement

  @UC-PAY-008 @pending
  Scenario: Generate new liabilities and execute provider transfers
    Given NDM earnings consolidation and provider integrations are implemented and approved
    When a contract accrues eligible earnings and an authorized transfer is requested
    Then the owning services create and settle those liabilities with reconciliation
    And the manual recording workflow is not presented as a provider transfer
