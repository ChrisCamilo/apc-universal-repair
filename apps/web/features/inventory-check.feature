@inventory @smoke
Feature: Inventory fields to check
  An item's fields typed from paper, such as a code hard to read, show as to be checked until someone confirms them.

  # Opens the details of an item whose code and location are to check, confirms the code and checks it no longer shows as
  # to be checked, there and in the list, while the location still does.
  Scenario: Web: a field to check shows until it is confirmed
    Given the Inventory shows an item whose code is to be checked
    When they open its details and confirm the code
    Then the code no longer shows as to be checked in its details and in the list

  # Turns on "A conferir" in a stock with two items to check out of four, and checks only those two show.
  Scenario: Web: the filter lists the items to check
    Given the Inventory shows items with and without fields to check
    When they filter by the items to check
    Then only the items with fields to check show
