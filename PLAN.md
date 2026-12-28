# Plan and items to remember
Updated on December 28, 2026. Do not add personal data. Do one phase at a time, each in its own chat and pull request.

## Phase 1: base
- [x] Electricity, gas and water, more than one home, comparisons between years, trend
- [x] Backup with a reminder, file for Excel, deletion
- [x] App divided into files, guide, tests, encryption ready and tested separately
- [x] First merge on GitHub

Done when: the tests on GitHub are green.

## Phase 2: site
- [x] App in English and Italian
- [x] Firebase project and automatic publication after the merge
- [ ] Icon for the Home screen and "Update" button
- [ ] Move the bills from the draft with the backup

Done when: the site opens on the phone and the app restores a backup of the draft.

## Phase 3: encrypted accounts
- [ ] Optional access: without access, the data stays on the phone
- [ ] Recovery code made and confirmed before synchronization
- [ ] Synchronization of encrypted bills, protection rules with their tests
- [ ] Export and deletion of the account, privacy page

Done when: the database shows no readable consumption or amount, and a second phone opens all the data with the code.

## Phase 4: shared homes
- [ ] Invitation for only one home, valid one time and for 7 days
- [ ] A person leaves or is removed, with a new key

Done when: an invited person sees only that home, and a person who left cannot read the new bills.

## To evaluate
- [ ] Backup with password protection

## Decisions
- The publication uses no secret key. Google accepts only the branch `main` of this repository.
- The device encrypts the bills, with a recovery code (refer to `CLAUDE.md`)
- The project language is English, in ASD-STE100 Simplified Technical English (refer to `CLAUDE.md`)
- The app is in English and Italian. The project stays in English.
- The name of the app and of the repository is "Track my Bills"
