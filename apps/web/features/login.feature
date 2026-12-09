@auth @smoke
Feature: Login
  The login screen checks its fields and the user, and keeps the session of whoever it lets in.

  # Sends the login empty, then with a wrong password, then as the test user, and checks each answer: the fields'
  # messages, the refused login, and the session saved on the way to the Inventory, which a reload keeps.
  Scenario: Web: the login checks the fields and the user, and saves the session
    Given the login screen is open
    When they send the login empty
    Then each field says it is needed, and the focus is on the username
    When they type the test user's username
    Then the username's message goes away
    When they send a wrong password
    Then the login says it was refused, and the password is emptied
    When they send the test user's password
    Then the Inventory opens
    And the test user's session is saved, and a reload keeps it
