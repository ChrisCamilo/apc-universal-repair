@inventory @smoke
Feature: Inventory list
  The Inventory lists every item of the stock, with the counter of its total and its stock alerts.

  Background:
    Given the Inventory is open with the test stock

  # Checks the counter counts every item and the ones low and out of stock, whose rows are tinted, the out-of-stock one
  # saying so, with nothing scrolling sideways.
  Scenario: Web: the inventory lists every item with its stock alerts
    Then the counter shows 4 of 4 items, 1 low and 1 out of stock
    And the low and the out-of-stock rows are tinted, and the out-of-stock one says so
    And the page doesn't scroll sideways

  # On the desktop, checks the table's default columns and how a row writes the price, an item with no vehicle model,
  # and a value that doesn't apply, muted beside the ones that do, with its full name as a tooltip.
  @desktop-only
  Scenario: Web: the inventory's table shows each item's columns
    Then the table shows the default columns, with Material in place of Local
    And the brake pads' row shows their price in reais, and that they fit any model
    And a value that doesn't apply is muted, with its full name as a tooltip

  # On a phone, checks each card shows its code with its part brand, then where it fits and its price, and its stock
  # status under its quantity, with no table header.
  @mobile-only
  Scenario: Web: the inventory's cards show each item's details
    Then the items show as cards, with no table header
    And the shock absorber's card shows its code and brand, its vehicle and its price
    And each card shows its stock status under its quantity
