@inventory @smoke
Feature: The sections printed as cards
  The sections of the Inventory print as colored cards on A4 sheets, one card per section, to check the shelves on paper.

  Background:
    Given the Inventory is open with the stock by section

  # Chooses two sections in the print dialog, prints them and checks the page has those two cards, in section order, each
  # with its items and two blank rows, and that it prints as A4 sheets.
  Scenario: Web: the cards hold only the chosen sections
    Given the Inventory shows the stock by section
    When they print the cards of two sections
    Then the print page holds one card for each of them with their items, and no other section

  # Presses a section's own print button and checks only that section is chosen in the dialog.
  Scenario: Web: a section's own print button chooses only it
    Given the Inventory shows the stock by section
    When they press print on a section
    Then the print dialog has only that section chosen

  # Prints a section of 50 items and checks its card goes on to a second sheet, titled as its continuation, the first
  # part saying so, with the blank rows only on the last one.
  Scenario: Web: a section too long for a sheet goes on to the next
    Given a section with more items than one sheet holds
    When they print its card
    Then the card goes on to the next sheet marked as its continuation, and its blank rows come only at its end
