@ndm @acceptance_spec @manual
Feature: Platform grower memberships and allocation corrections
  Acceptance criteria for the domain administration integration.
  Roles and fixtures are defined in README.md.

  @UC-MOVE-001 @implemented
  Scenario: Add an organization membership with a required reason
    Given a platform administrator opens a grower with a known profile version
    When the administrator selects a different active organization and supplies a reason
    Then the selected organization membership is added or reactivated atomically
    And the legacy primary organization and other memberships are preserved
    And the history records a membership_add operation, the organization, real actor and reason

  @UC-MOVE-002 @implemented
  Scenario: Preserve concurrent memberships and project enrollments
    Given a grower has active projects in their old primary organization
    When another organization membership is added
    Then those active assignments and previous memberships remain active
    And historical sessions, captures, contracts and payments retain their ownership
    And staff Keycloak membership and Stripe metadata are not changed by this action

  @UC-MOVE-003 @implemented
  Scenario: Reject unauthorized or invalid transfers
    Given an organization member is not a platform administrator
    When they request a transfer through a forged direct API call
    Then the transfer is refused
    And inactive targets, missing reasons and duplicate active membership additions are refused

  @UC-MOVE-004 @implemented
  Scenario: Protect against stale versions and duplicate transfer retries
    Given a grower changed after the transfer dialog opened
    When the old profile version is submitted
    Then the transfer is rejected without partial updates
    But retrying an identical successful request returns the original audit outcome once

  @UC-MOVE-005 @implemented
  Scenario: Explicitly allocate ownerless observations with a grower
    Given a Greenstand administrator selects a destination organization and an active project owned by that organization
    And a preview identifies the grower's ownerless and projectless sessions and captures
    When the administrator confirms allocation and supplies a reason
    Then the eligible sessions and processed capture ownership are updated in the membership transaction
    And the transfer audit records their exact IDs and previous ownership
    And captures already owned by another organization or linked to tree or token assets are not claimed
    And sessionless legacy captures are excluded from this project allocation

  @UC-MOVE-006 @implemented
  Scenario: Refuse a stale allocation preview
    Given eligible observations changed after the allocation preview
    When the administrator confirms the old preview
    Then membership and observation allocation both roll back
    And a refreshed preview is required

  @UC-MOVE-007 @implemented
  Scenario: Keep first allocation restricted to Greenstand admins
    Given an organization administrator finds an unassigned grower
    When they request an allocation preview or submit an allocation directly
    Then the API refuses access
    And no ownership is changed

  @UC-MOVE-008 @implemented
  Scenario: Explicitly reassign existing observations as a Greenstand administrator
    Given a grower has observations allocated to an organization or project
    When a Greenstand administrator explicitly includes existing allocations in the preview and confirms a destination with a reason
    Then eligible observations are reassigned atomically and previous ownership is recorded
    And changing the destination or inclusion mode clears the confirmation
    And organization administrators cannot perform this correction

  @UC-MOVE-009 @implemented
  Scenario: Show unassigned sessions in the platform grower profile
    Given a grower has linked sessions with no organization
    When a Greenstand administrator opens the profile in Admin view
    Then the linked sessions are listed with an Unassigned organization label
    And an organization user cannot see another scope's unassigned sessions

  @UC-MOVE-010 @implemented
  Scenario: Do not mistake inclusion scope for transfer confirmation
    Given a Greenstand administrator includes existing allocations in the preview
    When the transfer confirmation has not been checked
    Then saving is disabled and the missing confirmation is explained
    And a membership-only outcome explicitly states that no captures or sessions moved

  @UC-MOVE-011 @implemented
  Scenario: View the same grower in multiple organizations without sharing observations
    Given one grower has active organization memberships A and B
    When each organization opens its Growers list or profile
    Then that grower appears in both authorized scopes
    And each organization sees only its own sessions and capture ownership
    And changing the primary profile organization is not used to route captures
