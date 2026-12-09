@inventory @smoke
Feature: Item form
  Items are added and edited through the item form.

  # Against an API that keeps what it is sent, saves the blank form, then fills it in and saves it, then opens the new
  # item with its pencil and changes its quantity: the form names the required field, the writing rule applies, a toast
  # confirms each save and the list shows each change without a reload. Save is on screen without scrolling.
  Scenario: Web: items are added and edited through the item form
    Given the Inventory is open against an API that keeps what it is sent
    When they open a new item
    Then Save is on screen without scrolling
    When they save the form
    Then the form asks for the part code
    When they fill in the new item and save it:
      | code         | ngk-b7          |
      | name         | vela de ignição |
      | category     | motor           |
      | partBrand    | Mann            |
      | vehicleBrand | Chevrolet       |
      | unitPrice    | 34,9            |
    Then a toast says "Vela de ignição" was added
    And the list shows it first, as "NGK-B7", without a reload
    When they open "Vela de ignição" with its pencil
    Then its price shows as "R$ 34,90"
    When they change its quantity to 9 and save
    Then a toast says "Vela de ignição" was saved
    And the list shows its new quantity, 9
