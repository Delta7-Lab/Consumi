# Plan and items to remember
Updated on December 30, 2026. Do not add personal data. Do one phase at a time, each in its own chat and pull request.

## Phase 1: base
- [x] Electricity, gas and water, more than one home, comparisons between years, trend
- [x] Backup with a reminder, file for Excel, deletion
- [x] App divided into files, guide, tests, encryption ready and tested separately
- [x] First merge on GitHub

Done when: the tests on GitHub are green.

## Phase 2: site
- [x] App in English and Italian
- [x] Firebase project and automatic publication after the merge
- [x] Icon for the Home screen and "Update" button
- [ ] Move the bills from the draft with the backup

Done when: the site opens on the phone and the app restores a backup of the draft.

## Phase 3: sections and other costs
- [x] For each home, the user selects the visible sections: electricity, gas and water
- [x] If the user hides a section, the app keeps its data
- [x] Section "Other costs": category, amount and period, without a consumption
- [x] The user can also hide "Other costs"
- [x] Categories: condominium, waste tax (TARI), internet and telephone, other heating, home insurance, boiler maintenance
- [x] The new data format opens the saved bills and the old backups

Done when: a home without gas and water shows only the other sections, and an old backup opens without errors.

## Phase 4: many bills at one time
This phase has three parts, each in its own pull request. The owner selected this sequence on December 30, 2026.

Part 1: many PDF files (branch `many-pdf-files`)
- [x] The user selects more than one PDF file at one time. The app reads them on the device, one after the other.
- [x] The app shows a list with all the bills that it found, before it saves them
- [x] The list shows the bills that are already saved, the bills with missing values and the files that the app cannot read
- [x] The user can open each bill, correct it or not include it
- [x] If one file has a problem, the app continues with the other files
- [x] Update the guide
- [ ] The owner selects many PDF files on the iPhone, on the public site

Part 2: missing bills
- [ ] For each home and utility, the app shows the periods without a bill, between the first and the last bill
- [ ] A period of one missing day is not a missing bill, as in the comparisons
- [ ] The app does not show this for the example data and for the hidden sections
- [ ] The user can open the bill dialog with the dates of the missing period

Part 3: spreadsheet and CSV
- [ ] The user pastes rows from a spreadsheet into a table
- [ ] The app opens a CSV file from "Portale Consumi" (ARERA). First examine a real file, and keep it out of the repository.
- [ ] Before the app saves, it shows all the rows, the errors and the bills that are already there

Decisions of the owner (December 30, 2026, Issue #34):
- One button saves all the ready bills. A bill with a missing or uncertain value stays in the list until the user completes it.
- A bill is already saved if the home, the utility and the dates are the same. The app does not save it again.
- If only some days are the same, the user must open the bill and confirm it.
- The user selects one home for all the files, and can change it for each bill.
- The app shows the missing bills above the list of the bills of each utility. The button "Add" opens the bill dialog with the dates.
- The user can hide a period without a bill. The hidden notice is in the encrypted data of the home and in the backup.
- The owner approved the screens of the two parts.

Notes:
- One file with one bill opens the bill dialog directly. In all other cases, `pdf-list.js` shows the list.
- For part 2, `homeText()` and `saved` in `account.js` contain the encrypted data of a home. The database rules do not change.
- For part 2, the notice shows the period and two buttons: "Add" and "Hide the notice".

Done when: the user adds 24 bills in one operation, the app does not save a bill two times, and it shows a missing period.

## Phase 5: encrypted accounts
This phase comes before phase 4. It has three pull requests (Issue #26).
- [x] Optional access with Google: without access, the data stays on the device
- [x] Recovery code made and confirmed before the save
- [x] Save of the encrypted bills, protection rules with their tests
- [x] A second phone opens the data with the code. The user can make a new code.
  - Use the approved texts of the screens "Second phone" and "Lost code": "Open your bills" and "You cannot find the code?".
  - Examine the code with the locked `id` in `users/{uid}`, then open the keys and the homes. Add the bills that are already on the phone, without duplicates.
  - Get the changes of the other phone when the app opens. If two phones change the same bill, the last change is the valid one. A document with `gone` deletes the bill on the other phone.
  - The user can make a new code only on a connected device. The new code locks the keys again, and the old code is not valid.
  - [x] With an account and no bills, the app shows an empty home, not the example data
  - [x] The access with a real Google account works on the public site (December 29, 2026)
  - [x] The owner added a bill on the phone (December 29, 2026)
  - [x] The owner opened the data on a second device: a phone and a computer (December 29, 2026)
- [x] Easier recovery code. The owner found the code difficult to enter (December 29, 2026).
  - Let the password manager of the phone or browser save the code and fill it in. The user can still write or paste it.
  - Do not weaken the encryption. The app must not keep the code or send it to the database.
  - The app offers a new code to the password manager only after the new code is active.
  - [x] The owner did the test on the public site, and it works (December 29, 2026)
- [x] Guide on the site, in English and Italian, with simple words. "Your data" and the dialog for the code contain a link to it. Subjects:
  - what an account does, and what occurs without an account
  - what the recovery code is, where to keep it, and what to do if it is lost
  - how to connect a second device
  - why the Home screen app and the browser can show different data
  - who can read the data, and how to make a backup
- [x] A document of a deleted home or bill (`gone`) contains no data, but it stays. The deletion of the account must also delete it. This needs a change of the rules.
- [x] Deletion of the account, privacy page. Then show the section "Account" to all users.
  - The guide also contains the deletion of the account and a link to the privacy page.
  - [x] The owner copied the new rules to Firebase before the merge (December 29, 2026)
  - [x] The owner did the test of the deletion on the public site, and it works (December 30, 2026)

Done when: the database shows no readable consumption or amount, and a second phone opens all the data with the code.

## Phase 6: bills from PDF files
- [x] The user selects a PDF file and the app reads it on the device. The file does not go to a server.
- [x] The app keeps only the dates, the consumption, the time bands and the amount
- [x] Before the user selects a file, a notice tells that a bill contains personal data (name, address, codes). It recommends that the user hide this data first, and gives a link to BlackoutPDF: https://blackout-pdf.web.app
- [x] The notice also tells that the file stays on the device. The user can continue without BlackoutPDF.
- [x] Test a file from BlackoutPDF with copyable text and without it. Without the text, the pages are only images. Then the app tells the user to make the file again with the text.
- [x] The user examines the values before the app saves them
- [x] First version of the reader for Hera, Enel and Eni Plenitude (electricity and gas) and Elca (water), with invented PDF files
- [x] Compare the reader with seven real bills from the owner: Hera, Enel, Eni Plenitude and Elca (December 30, 2026). The files are not in the repository.
- [x] If a file contains more than one bill, for example gas and electricity, the user examines and saves them one at a time
- [ ] Compare the reader with more bills: Enel before July 2025 with the first page, Eni Plenitude before July 2025, Hera since July 2025
- [ ] The owner reads a PDF file on the iPhone, on the public site
- [x] If the app does not know the supplier, the user writes the values by hand
- [x] Update the guide, the privacy page and its date

Notes:
- PDF.js from Mozilla reads the text. It is a file in `public/pdfjs`, the same version as in BlackoutPDF. The app loads it only when the user selects a file.
- Since July 2025, the first page of all the electricity and gas bills has the same labels. Older bills can be different.
- The title of each page tells the utility. If a file has two utilities and no titles, the user writes the values by hand.
- The app uses the total of the utility, without the license fee and other items. It shows the amount that is not included.
- If the time bands are not on the bill, the app calculates them from the readings of the meter.
- Elca counts the day of the reading in two bills. Thus, the app removes the last day of the period.
- The files of Eni Plenitude had no text. BlackoutPDF read the images, and then the app found the values.
- The button "Read from a PDF" is visible to all users. A setting in "Your data" hides it.
- The owner approved the screens, PDF.js and this button (December 30, 2026).

Done when: the app reads the bills of the first suppliers correctly, and does not keep an address or a POD.

## Phase 7: shared homes
- [ ] Invitation for only one home, valid one time and for 7 days
- [ ] A person leaves or is removed, with a new key
- [ ] The deletion of an account must not delete a home that other persons share. Now `emptyAccount()` deletes all the homes of the person.

Done when: an invited person sees only that home, and a person who left cannot read the new bills.

## On hold: bills from Gmail
The second person of the project will do this work, after phase 6. Refer to Issue #16.
- [ ] When the user opens the app, it finds new bills in Gmail and shows them for confirmation
- [ ] The app reads the attached PDF with the code of phase 6

Limits:
- There is no server that reads the mail. Thus, the app finds new bills only while it is open.
- Google gives "restricted" status to the permission to read the mail. An app without verification has a limit of 100 new users.
- If the mail data goes through a server, Google also makes a security assessment necessary.

## Tests of the rules
If Claude cannot download the Firestore emulator, open a draft pull request. GitHub then does the tests of the rules.

## To evaluate
- [ ] Backup with password protection
- [ ] Solar panels: energy produced and sold

These are ideas from the chat of December 30, 2026. The owner did not approve them yet:
- [ ] Why the cost increased: the part from the consumption and the part from the price
- [ ] The end date of the offer, read from the PDF file, with a reminder
- [ ] A warning for an unusual consumption, for example a loss of water
- [ ] An estimate of the cost at the end of the year
- [ ] Unrelated items also for gas and water, for example a deposit or an activation
- [ ] A page for each year that the user can print
- [ ] Tests with the engine of Safari on GitHub
- [ ] The app opens without an internet connection

## Decisions
- The user selects how to add the bills: by hand, many at one time, from PDF files or from Gmail. The app shows only the selected methods.
- The section "Other costs" is green and is visible in all homes at the start.
- The last day of an other cost can be in the future, because some costs are paid before the period. For bills, the app rejects a future date.
- For other costs, the comparison between years includes only the categories that are in the two years.
- For other costs, the app shows the overlap warning only if the category is the same.
- Access is always optional. Access with Google does not decrypt the bills. The recovery code is also necessary.
- The sequence is: phase 5, phase 6, phase 4, phase 7. In phase 4, many PDF files and the missing bills come first. The owner already has the PDF files of the bills since 2023, but no file from "Portale Consumi".
- Phase 5 comes before phase 4. Phase 4 adds a method to enter the bills and does not change the data format.
- The user signs in with Google again before the deletion of the account. The bills on the device stay, unless the user selects their deletion.
- The app asks Google only for the email. It does not use the Firebase library.
- The app never saves the PDF file of a bill. It keeps only the numbers.
- The app does not record rent, mortgage or television subscriptions. It is not an app for the full family budget.
- The publication uses no secret key. Google accepts only the branch `main` of this repository.
- The device encrypts the bills, with a recovery code (refer to `CLAUDE.md`)
- The project language is English, in ASD-STE100 Simplified Technical English (refer to `CLAUDE.md`)
- The app is in English and Italian. The project stays in English.
- The name of the app and of the repository is "Track my Bills"
