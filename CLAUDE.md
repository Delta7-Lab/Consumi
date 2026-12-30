# Track my Bills: guide for work on this project

This web app records electricity, gas and water consumption from bills that the user enters by hand or reads from a PDF file. Two persons work on the project, and each person has a separate chat. The person who manages the project is not a developer. Reply in the language of the person, with simple words and numbered steps.

## Language: ASD-STE100 Simplified Technical English
All text in this repository must be in English and must obey ASD-STE100. This rule applies to the text of the app, documents, comments, test names, commits, Issues and pull requests. File names and names in the code must also be in English.

**Words**
1. Use only words that the ASD-STE100 dictionary approves, technical names and technical verbs. "Bill", "backup" and "time band" are technical names. "Download" and "tap" are technical verbs.
2. Use one word for one meaning. Use the terms in the table below.
3. Do not use contractions, idioms or slang. Write "do not", not "don't".
4. Do not make a noun cluster of more than three words.
5. Use American spelling.

**Sentences**
1. Write a maximum of 20 words in an instruction and 25 words in a description.
2. Give only one instruction in each sentence. Start with the verb: "Tap a month."
3. If an instruction has a condition, write the condition first: "If the test fails, find the cause."
4. Use the active voice. Use only the simple present, the simple past, the simple future and the imperative.
5. Do not use the "-ing" form of a verb, unless it is part of a technical name.
6. Keep the articles: "the bill", "a home".
7. Write a maximum of six sentences in a paragraph. Use a list for complex text.

| Term | Meaning | Do not use |
|---|---|---|
| bill | one bill from a supplier | invoice |
| home | one house or apartment of the user | house, property |
| utility | electricity, gas or water | service |
| other cost | a cost without a consumption, for example the condominium | extra |
| consumption | the quantity in kWh, Smc or m³ | usage |
| cost | the amount in euros, without unrelated items | expense, spend |
| backup | the JSON file that the user downloads | copy, export |
| time band | F1, F2 or F3 | slot |

**Before each commit**, read all the new text again and compare it with these rules. Correct the text that does not obey them. If a pull request contains text in a different language, do not say that it is ready.

**Exceptions.** These items stay in Italian:
- The translations in `public/language.js`. The users can select English or Italian. Do not write Italian text in other files of the app.
- The stored codes `luce`, `gas`, `acqua` and `casa`, and the key `consumi.v1.guasto`. They are in the saved data.
- The labels in `encryption.js`. They are part of the encrypted format.
- The file pattern `consumi-copia-*.json`. Backups from the Italian version have this name.
- Italian names without a translation: RAI, TARI, POD, PDR, Smc. Also the words of the bills in `pdf-reader.js` and `tests/fake_pdf.py`.

## Rules that always apply
1. **The repository is public: all persons can read all of it.** This includes old commits, Issues and pull requests. **Keep private data and keys out.** Do not put real bills, downloaded backups, names or addresses in the repository, commits, pull requests or tests. Use only invented data.
2. **The app does not ask** for the address, POD, PDR, customer code or bill number. Do not add fields for them.
3. **The data stays on the device**, and in the account of the user if the user selects it. Do not use statistics, fonts or scripts from other sites. The user must be able to delete all data from the app.
4. **Use one branch for each change**, then open a pull request. Do not write to `main`. **Only the owner of the repository does the merge**, after the owner examines the change.
5. **"Done" means tested.** `python3 tests/test_app.py` must pass. For each correction, add the test that finds the error. For an error, first find and confirm the cause. Then correct only that cause.
6. Put the link of the site at the end of each summary before the merge: https://track-my-energy-bills.web.app

## Work of two persons
- Before you start, write in an Issue what you will do and which files you will change. Make sure that the other person does not work on the same files.
- Always start from the latest version of `main`. Make small pull requests, with one subject each.
- Before each commit, format the files with `npx prettier --write public`. Then the differences show only the real changes.

## Pull requests
- **To open or update a pull request, always use the skill `create-pr`.** Do not write the text without it.
- **To examine a pull request, always use the skill `assess-pr`.** It gives a report and does not do the merge.
- All pull requests have the four sections of `.github/pull_request_template.md`: Description, Changes, Checks and Screenshots. Do not add other sections.
- A hook in `.claude/settings.json` stops a pull request that does not obey the template. Correct the text. Do not go around the hook.
- If you change the save function, access, protection rules or publication, write this first in the description.

## One chat for each task
- Use a new chat for each phase or change. It starts clean and reads this guide. Write the decisions from the chat here or in the plan, or they are lost.
- For large changes, agree on the plan first. Then write the code.
- Read only the necessary files. The table below shows where to look.
- Keep this guide below 200 lines. Include rules and known problems, not data that the code shows clearly.

## Quick start
- Read `PLAN.md`: it contains the plan in phases. Mark the items that you complete.
- Read `README.md` for the specifications and the tech stack. If a change makes them incorrect, update them in the same pull request.
- To see the app, open `public/index.html`. A build is not necessary.
- `python3 tests/test_app.py` does all the tests of the app. It needs Playwright with Chrome or Chromium. The images go to `/tmp/consumi-tests`.
- `python3 tests/test_check_pr.py` does the tests of the pull request check.
- `tests/test_rules.py` does the tests of `firestore.rules`. It needs the Firestore emulator. The file shows the command.
- GitHub does the same tests for each pull request. Do the merge only if they are green.

## Publication
- After each merge, `.github/workflows/publish.yml` does the tests again. If they pass, it publishes `public/` on Firebase Hosting.
- **There is no secret key.** Google accepts only the workflows of this repository on the branch `main`. Do not add a key to GitHub.
- The project number and the account name in the workflow are not secret.
- If the publication fails, the previous version of the site stays online. Read the error in the tab "Actions" on GitHub.
- The workflow writes the date and the commit in `version.js`. In the repository, the value stays `local`.
- The workflow publishes only the site. **The owner copies `firestore.rules` to Firebase by hand.** If a pull request changes the rules, write this in the description.

## Structure (`public/`)
| File | Contents |
|---|---|
| `index.html` | page structure and dialogs |
| `style.css` | colors and appearance |
| `base.js` | utility definitions, dates, functions to read and write numbers |
| `language.js` | Italian translation, months, language selection |
| `data.js` | state, saved data, example data |
| `calculations.js` | division of the bills into months, percentages |
| `view.js` | summary, charts, table, list |
| `bill-form.js`, `cost-form.js` | dialogs for a bill and for an other cost |
| `pdf-reader.js` | values of a bill from the text of a PDF file: suppliers, labels, time bands |
| `pdf-form.js`, `pdf-list.js` | notice, selection of the files, problems, notes below the values; list "Bills found" |
| `pdfjs/` | PDF.js 6.2.108 from Mozilla, not changed. Do not read or format it. |
| `backup.js`, `homes.js` | dialogs "Your data" and "Your homes" |
| `version.js`, `update.js` | version of the app, which the publication writes, and button "Update" |
| `start.js` | app start, always last |
| `encryption.js` | encryption for the accounts |
| `account.js` | access with Google, personal key, save of the encrypted data |
| `guide.html`, `privacy.html`, `guide.js` | pages "Guide" and "Privacy", with the translations in `language.js` |
| `account-view.js` | section "Account", dialog for the recovery code, the sign-out and the deletion |

The scripts are simple and use the same global variables. Thus, their sequence in `index.html` is important. Add a new file there, before `start.js`.

## Format of the saved data
The data is in `localStorage`, with the key `consumi.v1`: `{v:2, homes, cur, bk, ac, bills}`. `bk` is the fingerprint of the last downloaded backup. `ac` is the id of the connection to the account. Do not change the name of the key. A home has `id`, `n` (name) and `off`. `off` is the optional list of the hidden sections. `real === null` means that the app shows the example data, which it never saves.

| Bill field | Meaning |
|---|---|
| `h` | id of the home |
| `u` | `luce` (electricity), `gas`, `acqua` (water) or `other` (other costs) |
| `t` | only for other costs: the category, a code of `CAT` in `base.js` |
| `a`, `b` | first and last day, included (`YYYY-MM-DD`) |
| `q` | consumption in kWh, Smc or m³, always 0 for other costs |
| `c` | total in euros |
| `x` | RAI license fee or other unrelated items, subtracted from the cost |
| `f` | `[F1, F2, F3]` or `null` |
| `e` | `true` if the reading is estimated |

In `S`, `u` is the utility and `m` is the measure (`q` consumption, `c` cost). `y` is the year, `k` is the month from 0 to 11, and `h` is the home.

Use `shown()` to get the visible sections of a home. The app never deletes the bills of a hidden section.

If you change the format, the app must continue to open the saved bills and the old backups.

## Languages
- The code contains the English text in `T('...')`. The English text is also the key of the translation.
- If you add or change a text, change its translation in `language.js`. A test finds missing translations.
- For the values in a text, use `{0}`, `{1}` and `{2}`. Do not join parts of a sentence.
- The app uses the language of the device. The user can change it in "Your data". The key is `consumi.lang`.

## Encryption
Decision: with the accounts, the database receives **only bills that the device encrypted before**. The persons who manage Firebase must not be able to read them.
1. Each home has a random key (AES-GCM, 256 bits). This key encrypts the bills and the name of the home.
2. Each person has a **recovery code**, which the phone makes. The app derives the personal key from this code. The personal key locks the keys of the homes. Never send the code, save it in the database or write it in the logs.
3. An invitation contains a secret in the part of the link after `#`, which does not go to the servers. The database contains only the home key, locked with that secret. The invitation id and the secret must be two different values.
4. When a person leaves or is removed, make a new key for the home and encrypt all the data again. You cannot remove the data that the person saw before.
5. Before synchronization starts, the user must confirm that the code is in a safe place. If the user loses the code and all the devices, the data is lost.
6. This data stays visible in the database: the account (email), the persons who share a home, and the number and date of the saves. The privacy page must say this.
7. A person who can unlock the phone can read the data on it. The downloaded backup is not encrypted.
8. Encryption does not protect against malicious code on the site. Examine each change before the merge. Do not change `encryption.js` without tests, and write the change at the top of the pull request.

## Account
- The section "Account" is visible to all users. If the app sends or keeps new data, change `privacy.html` and its date in the same pull request.
- `deleteAccount()` deletes the data first, then the access. Google accepts this only a short time after the access. Thus, the user signs in again before the confirmation.
- `getHomes()` finds all the homes of a person, also the deleted ones. Do not add `orderBy` to it: the real database then needs an index.
- `account.js` uses the web addresses of Google and Firebase directly. Thus, the app loads no script from other sites. Do not add the Firebase library.
- `GOOGLE_ID` in `account.js` is public, not a key. The site supplies the other settings at `/__/firebase/init.json`.
- `store()` starts the exchange. `store(true)` only saves on the device. The app compares the saved data with `sent`, the list of the items that the database has. It sends only the differences.
- **`ac` in the saved data must be the same as `link` in `consumi.account`.** If not, the app sends nothing. Thus, damaged or deleted data on the device does not delete the bills of the account. Do not remove this.
- The first home is `casa` on all devices. Thus, each home has a different random id in the database (`ids`).
- Each exchange has two steps: `receive()` gets the changes of the other devices, then the app sends its own changes. `merge()` puts the changes into the saved data.
- If two devices change the same bill, the last save is the valid one. An item that this device did not send yet is never replaced.
- **In `merge()`, save the data first, then `sent`.** In the opposite sequence, a failure looks like a deletion.
- `users/{uid}` contains the connection id. A new code changes it. Then the other devices send nothing until the user writes the new code.
- The forms in the dialog for the code are for password managers: `username` is the email and `password` is the code. Keep the hidden fields.
- **Do not offer a new code to a password manager before `renewCode()` is complete.** If not, it replaces the code that is still valid.
- If a home is not in the database and has no `gone` mark, the device sends its copy again. It does not delete its bills.
- A deleted bill or home stays as `{gone, t}` without data, so that a second phone can delete it too. Only the deletion of the account removes it.

| Document | Contents |
|---|---|
| `users/{uid}` | `id` of the connection, and the same id locked with the personal key |
| `users/{uid}/keys/{home}` | key of the home, locked with the personal key |
| `homes/{home}` | `members`, and the encrypted name and hidden sections |
| `homes/{home}/bills/{bill}` | encrypted bill |

## Known problems
- Two open tabs replaced the data of each other. `start.js` listens to `storage` and loads the data again. Do not remove this.
- If the app cannot read the saved data, it copies that data to `consumi.v1.guasto`. Thus, the next save does not delete it.
- The browser can delete the data of a site that the user does not open for a long time. Bills arrive every two months. Thus, the app shows the backup reminder.
- `firebase.json` blocks scripts from other sites. It permits connections only to the three Google addresses of the account.
- On an iPhone, the app on the Home screen can have different saved data from the browser. Use a backup to move the bills.
- An incorrect value from a PDF is worse than a missing one. If the reader finds two different values, it leaves the field empty. Keep this. A PDF also contains the readings of the meter for F1, F2 and F3. The reader accepts the bands only if their total is the consumption. The list "Bills found" does not save a bill with an uncertain value. `fake_pdf.py` contains the layouts of real bills, with invented data.
- The icon files `icon-*.png` come from `icon.svg`. If you change it, make the three images again.

## Calculation rules
- The app divides a bill for more than one month **by the number of days**. Thus, the monthly values are estimates.
- A month is complete if the bills include all its days, with a maximum of one missing day. **Comparisons use only complete months that are in the two years.**
- The trend is the total of 12 months, and only if all of them are complete.
- For other costs, use `costMonths()` and `compareCosts()`. The comparison uses a category only if its month is complete in the two years.
- The period of an other cost can be in the future. The summary stops at the current month.
- Show missing data as missing, never as zero.
- Keep the Italian number format, because the bills use it: `1.234,5`. Thus, `1.234` is one thousand two hundred and thirty-four.

## Appearance
- The text is always neutral: dark on light, or light on dark at night. The utility color is only in the top band and in the chart marks. The previous year is gray.
- The top band has a strong color in the two themes. Its text is `--on`: white on the dark red and the dark blue, dark on the other colors.
- Do not use a dark yellow for the electricity band. It looks brown.
- The text is 17 px and the notes are 15 px or more. The buttons are 44 px or more. All items must fit a screen that is 320 px wide.
- Draw icons and arrows in SVG, never with characters such as ‹ ›.
- Text from the user must always go through `esc()` before it goes into `innerHTML`.
- Do not use `alert` or `confirm`. Confirmations and messages are in the page.
