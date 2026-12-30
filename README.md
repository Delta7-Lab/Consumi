# Track my Bills

Track my Bills is a web app that records electricity, gas and water consumption, and other costs of the home. The user enters the data from the bills by hand, or the app reads it from a PDF file. The app compares the months of different years and shows the trend.

The app is for bills from Italy. It uses euros, Italian units, the time bands F1, F2 and F3, and the Italian number format (`1.234,5`).

## Contents
- [Status](#status)
- [Quick start](#quick-start)
- [Functions](#functions)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Data specification](#data-specification)
- [Calculation specification](#calculation-specification)
- [Privacy and security](#privacy-and-security)
- [Tests](#tests)
- [How to contribute](#how-to-contribute)

## Status
Phases 1, 3 and 5 of 7 are complete. Phase 2 is in progress. Phase 6 is on the site and needs a test on an iPhone. Phase 4 is in progress. The site is https://track-my-energy-bills.web.app. `PLAN.md` shows all the phases:

1. Base app
2. Public site on Firebase Hosting
3. Sections that the user can hide, and other costs of the home
4. Many bills at one time
5. Optional accounts with encrypted synchronization
6. Bills from PDF files
7. Shared homes

Bills from Gmail are on hold.

## Quick start
1. Download the repository.
2. Open `public/index.html` in a recent browser.

A build, a server and an installation are not necessary. The app shows example data until you add your first bill.

## Functions
| Function | Specification |
|---|---|
| Utilities | Electricity (kWh), gas (Smc) and water (m³) |
| Other costs | Condominium, waste tax, internet and telephone, other heating, home insurance and boiler maintenance. Each cost has a period and an amount. |
| Languages | English and Italian. The app uses the language of the device, and the user can change it. |
| Homes | One or more homes. Each home has its own bills. |
| Visible sections | For each home, the user selects the sections that the app shows. The app keeps the data of a hidden section. |
| Bills | Add, change and delete. The form gives the next period automatically. |
| Bills from PDF files | The app reads a PDF file on the device and shows the values. The user examines them before the save. A file can contain one bill for each utility. First suppliers: Hera, Enel, Eni Plenitude and Elca. |
| Many PDF files | The user can select more than one file. A list shows the ready bills, the missing values, the days in common, the bills that are already there and the files with a problem. One button saves the ready bills. |
| Overlap warning | The app shows a warning if two bills of the same utility and home have the same days. |
| Summary | Consumption and cost of the last 12 months, compared with the previous year |
| Monthly chart | Consumption or cost for each month, with the previous year adjacent |
| Trend | The total of 12 months, for each month with sufficient data |
| Cost details | Average cost for each unit, average cost per month, average consumption per day |
| Time bands | Percentages of F1, F2 and F3 (only electricity) |
| Backup | Download and restore a JSON file. A reminder shows when the backup is not up to date. |
| Excel | Download a CSV file |
| Home screen | The app has an icon and opens without the browser bars. |
| Update | The app shows a message when a new version is available. The button "Update" loads it. |
| Account | Optional. Encrypted save, and the same data on two or more devices with a recovery code. A password manager can save the code and fill it in. |
| Guide | A page about the saved data, the recovery code, a second device and the backup |
| Privacy | A page about the data, its location, its duration and the rights of the user |
| Deletion | Delete one utility, one home, all the data on the device, or the account with all its data |

## Tech stack
| Area | Technology |
|---|---|
| Page | HTML and CSS, with native `<dialog>` elements and automatic light and dark themes |
| Code | JavaScript without frameworks or a build |
| PDF files | PDF.js 6.2.108 from Mozilla (Apache License 2.0), in `public/pdfjs`. The app loads it only when the user selects a file. |
| Charts | HTML and CSS bars, and an SVG line |
| Storage | `localStorage` in the browser |
| Encryption | WebCrypto: AES-GCM (256 bits) and HKDF with SHA-256 |
| Accounts | Access with Google through Firebase Authentication, and Cloud Firestore. The app uses their web addresses without a library. |
| Hosting | Firebase Hosting. `firebase.json` contains the configuration. |
| Publication | GitHub Actions, after each merge, if the tests pass |
| Tests | Python 3.12 and Playwright 1.63.0, with Chrome or Chromium |
| Format | Prettier 3.10.2 |
| Automatic checks | GitHub Actions, for each pull request |

PDF.js is the only library. It is part of the site, and the app does not load it from other sites.

## Architecture
```text
public/                  the app
  index.html             page structure and dialogs
  style.css              colors and appearance
  base.js                constants, dates, numbers and text
  language.js            Italian translation and language selection
  data.js                state, saved data and example data
  calculations.js        division of the bills into months
  view.js                summary, charts, table and list
  bill-form.js           bill dialog
  pdf-reader.js          values of a bill from a PDF file
  pdf-form.js            dialog for the PDF files
  pdf-list.js            list of the bills from more than one PDF file
  pdfjs/                 PDF.js, not changed
  cost-form.js           dialog for an other cost
  backup.js              backup, restore, CSV and deletion
  homes.js               homes dialog
  version.js             version of the app
  update.js              message and button "Update"
  start.js               app start
  encryption.js          encryption for the accounts
  account.js             access with Google and save of the encrypted data
  account-view.js        section "Account" and its dialog
  guide.html             page "Guide"
  privacy.html           page "Privacy"
  guide.js               language and links of the two pages
tests/
  test_app.py            all the tests of the app
  test_check_pr.py       tests of the pull request check
  test_rules.py          tests of the database rules, with the Firestore emulator
  fake_pdf.py            invented PDF files of bills
  fake_google.py         replies of Google and Firebase for the tests
  encryption-sample.json invented data for the encryption test
.github/workflows/       automatic checks and publication
.github/pull_request_template.md  structure of all pull requests
.claude/                 settings, skills and pull request check for Claude
firebase.json            hosting configuration and security headers
firestore.rules          protection rules of the database
CLAUDE.md                rules for work on the project
PLAN.md                  plan in phases
```

The scripts are not modules. They use the same global variables, and `index.html` loads them in a specified sequence. `start.js` must always be the last script.

When the user changes data, the app does these steps:

1. It updates the state in memory.
2. It saves all the data in `localStorage`.
3. It calculates the values again and draws the page.
4. If the user has an account, it gets the changes of the other devices. Then it encrypts its own changes and sends them.

If a different tab saves data, the app loads that data immediately.

## Data specification
The app saves one JSON object in `localStorage`, with the key `consumi.v1`:

```json
{
  "v": 2,
  "homes": [{ "id": "casa", "n": "Home" }],
  "cur": "casa",
  "bk": null,
  "bills": [
    {
      "id": "example1",
      "h": "casa",
      "u": "luce",
      "a": "2026-01-01",
      "b": "2026-02-28",
      "q": 295,
      "c": 118,
      "x": 18,
      "f": [100, 85, 110],
      "e": false
    }
  ]
}
```

| Field | Meaning |
|---|---|
| `v` | Version of the format |
| `homes` | List of homes, with the id and the name (`n`) |
| `off` | Optional field of a home: list of the hidden sections, with the codes of `u` |
| `cur` | Id of the selected home |
| `bk` | Fingerprint of the last downloaded backup, or `null` |
| `ac` | Optional: id of the connection to the account |
| `h` | Id of the home of the bill |
| `u` | Utility: `luce` (electricity), `gas` or `acqua` (water). For other costs: `other` |
| `t` | Only for other costs: `condominium`, `waste`, `internet`, `heating`, `insurance` or `boiler` |
| `a`, `b` | First and last day of the period, included |
| `q` | Consumption. For other costs, it is 0. |
| `c` | Total of the bill in euros |
| `x` | TV license fee or other unrelated items in euros |
| `f` | Consumption in F1, F2 and F3, or `null` |
| `e` | `true` if the reading is estimated |

Some codes are in Italian because the saved data and the old backups contain them. Do not translate these codes.

The app also opens version 1 of the format, which has no homes. If the app cannot read the data, it keeps a copy with the key `consumi.v1.guasto`.

## Calculation specification
1. **Division into months.** The app divides each bill by the number of days in each month. Thus, the monthly values are estimates.
2. **Cost.** The cost is the total of the bill without the unrelated items (`c - x`).
3. **Complete month.** A month is complete if the bills include all its days. One missing day is permitted.
4. **Comparison.** The app compares only complete months that have data in the two years.
5. **Trend.** Each point is the total of 12 complete months. If a month is not complete, the app does not show the point.
6. **Missing data.** The app shows missing data as missing, never as zero.
7. **Other costs.** The comparison uses a category only if its month is complete in the two years. The last day can be in the future, but the summary stops at the current month.
8. **Numbers.** The app reads `1.234,5` as 1234.5 and `1.234` as 1234.

A bill period can have a maximum of approximately 3 years (1101 days).

## Privacy and security
- Without an account, the data stays in the browser, on the device. The app does not send it to a server.
- The app does not ask for the address, POD, PDR, customer code or bill number.
- The app reads a PDF file on the device. It does not send the file and does not save it. It keeps only the values that the user saves.
- The app does not use statistics, fonts or scripts from other sites. The security headers in `firebase.json` block them.
- The downloaded backup is **not** encrypted. Keep it in a safe place.
- If you delete the browser data, you delete the bills. Download a backup regularly.
- With an account, the device encrypts the bills before it sends them. The database shows only the email, the number of items and the time of each save. `CLAUDE.md` gives the full design.
- The app does not keep the recovery code. If the user agrees, the password manager of the browser saves it. With the standard settings, Google has the key of its password manager.

This repository is public. Do not add real bills, backups, names, addresses or keys.

## Tests
Install the test tool. If you do not have Chrome or Chromium, also run `playwright install chromium`.

```bash
pip install playwright==1.63.0
```

Do all the tests:

```bash
python3 tests/test_app.py
python3 tests/test_check_pr.py
```

Do the tests of the database rules. They need Node.js and Java 25:

```bash
npx firebase-tools@16.0.1 emulators:exec --only firestore --project demo-bills "python3 tests/test_rules.py"
```

Examine the format of the files:

```bash
npx prettier@3.10.2 --check public firebase.json
```

The tests start a local server with the same security headers as the site. They use only invented data. The images go to `/tmp/consumi-tests`.

## How to contribute
1. Read `CLAUDE.md`. It contains the rules of the project.
2. Write in an Issue what you will do and which files you will change.
3. Make a branch from the latest version of `main`.
4. Make the change and add a test for it.
5. Format the files and do all the tests.
6. Open a pull request and fill in all the sections of the template. In Claude, use the skill `create-pr`. Only the owner of the repository does the merge.

All the text in this project must obey ASD-STE100 Simplified Technical English. `CLAUDE.md` gives the language rules.
