@catalog @smoke
Feature: Catalog
  The Catalog goes from a brand to its models and each engine's sheet.

  # On the desktop, opens the Catalog tab and checks it starts on Chevrolet with its first engine's sheet, then picks the
  # other Opala engine, Fiat and Ford, and checks the sheet follows each choice, Ford saying it has no sheet yet.
  @desktop-only
  Scenario: Web: the Catalog browses brands, models and engine sheets
    Given the Inventory is open
    When they open the Catalog tab
    Then it starts on Chevrolet, with the "Opala 2.5" sheet
    When they pick the model "4.1 L 6 cilindros"
    Then the "Opala 4.1" sheet shows
    When they pick the brand "Fiat"
    Then Fiat's models show, with the "Uno Mille" sheet
    When they pick the brand "Ford"
    Then the Catalog says it has no sheet yet
    And the page doesn't scroll sideways

  # On a phone, opens the Catalog on its brand lines and goes down from Chevrolet to the Opala's 1986 4.1 engine, by
  # the chevrons of the model and the version, as a tap on their names opens their sheets; ← goes back to the models,
  # open on that engine, and ← again to the brands. The bottom bar stays, and nothing scrolls sideways.
  @mobile-only
  Scenario: Web: on a phone the Catalog goes from a brand to an engine sheet and back
    Given the Catalog is open
    Then it lists the brands, with no brand search
    When they tap the brand "Chevrolet"
    Then the header turns to "Chevrolet"
    When they open the Opala down to its 1986 4.1 L 6-cylinder engine
    Then the "Opala 4.1" sheet shows under its path, "Opala › Terceira geração › Diplomata › 1986"
    And the bottom bar stays
    And the page doesn't scroll sideways
    When they go back to the models
    Then the "4.1 L 6 cilindros" engine is the one selected
    When they go back to the brands
    Then the Catalog's title and its brands show
