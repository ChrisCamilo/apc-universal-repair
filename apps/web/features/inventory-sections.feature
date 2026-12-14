@inventory @smoke
Feature: Inventory by section
  The Inventory shows the stock grouped by location, a section per location, in the order of their numbers.

  Background:
    Given the Inventory is open with the stock by section

  # Switches to the view by section and checks each location is a section in the order of its number, the one with no
  # location last, each counting its items and pieces; an item of two brands counts in each of their sections.
  Scenario: Web: the stock shows grouped by location in section order
    When they switch to the view by section
    Then the sections show in the order of their numbers, the one with no location last
    And each section counts its items and pieces

  # Turns one section off in the bar and checks its items leave the screen while the other sections stay.
  @desktop-only
  Scenario: Web: turning a section off leaves the others
    Given the Inventory shows the stock by section
    When they turn a section off in the section bar
    Then that section's items leave the screen and the other sections stay

  # Types part of a code and checks only the section holding it shows, with only that brand, not its item's other brand
  # kept in another section.
  Scenario: Web: a code search narrows the sections
    Given the Inventory shows the stock by section
    When they type part of a code
    Then only the sections holding a matching code show, each with only those items

  # Chooses the view by section, opens the Inventory again and checks it still shows the stock by section.
  Scenario: Web: the view by section is kept
    Given they chose the view by section
    When they open the Inventory again
    Then it shows the stock by section

  # Presses + twice and − once on a part, waiting for each to be saved, and checks its quantity is one more than
  # before, also once the Inventory loads again.
  Scenario: Web: plus and minus change a part's quantity
    Given the Inventory shows the stock by section
    When they press plus twice and minus once on a part
    Then its quantity is one more than before, and stays so after the Inventory loads again

  # Presses − on a part with one piece left and checks its row shows it out of stock and its − can't be pressed.
  Scenario: Web: a part brought to zero shows out of stock
    Given a part with one piece in stock shows in its section
    When they press minus on it
    Then its row shows it out of stock and its minus can't go lower
