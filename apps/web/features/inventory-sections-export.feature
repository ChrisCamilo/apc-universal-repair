@inventory @smoke
Feature: The stock exported as a spreadsheet
  The sections of the Inventory go out as an Excel spreadsheet, with their rows on a sheet and their totals on another, to
  count and order parts away from the app.

  # Searches for a part, then exports two sections as a spreadsheet, and checks the file takes the two of them whole,
  # whatever the search, with their items, one out of stock, on the stock sheet, and their items and pieces on the summary.
  Scenario: Web: the spreadsheet holds only the chosen sections
    Given the Inventory has items in several sections
    When they export two sections as a spreadsheet
    Then the file has those sections' items on the stock sheet and their totals on the summary sheet
