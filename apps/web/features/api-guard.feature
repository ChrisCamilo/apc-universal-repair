@setup
Feature: API guard
  A scenario never reaches whatever API listens on port 3333: the features run with the E2E's own test, whose guard
  answers any API call no stand-in answers and fails the test.

  # Calls an API route no stand-in answers and checks the guard answers it instead of the real API, and fails the
  # scenario once it ends: @fail marks it as failing, so the run reports it failed only if the guard let the call through.
  @fail
  Scenario: Web: an API call no stand-in answers fails the scenario
    Given the Inventory is open
    Then a call to an API route no stand-in answers gets a 501
