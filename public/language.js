/* Languages of the app. The code contains the English text. IT contains the Italian translation of each text.
   {0}, {1} and {2} are values. If you add a text, add its translation here. A test finds a missing translation. */
'use strict';

const LANG_KEY = 'consumi.lang',
  MONTHS = {
    en: 'January February March April May June July August September October November December'.split(' '),
    it: 'gennaio febbraio marzo aprile maggio giugno luglio agosto settembre ottobre novembre dicembre'.split(
      ' ',
    ),
  },
  IT = {
    // page
    'Your data': 'I tuoi dati',
    Utility: 'Utenza',
    Electricity: 'Luce',
    Gas: 'Gas',
    Water: 'Acqua',
    'This is example data. The app removes it when you add your first bill.':
      'Questi sono dati di esempio. Spariscono quando inserisci la tua prima bolletta.',
    'This is an example bill. Add your bill to start.':
      'Questa è una bolletta di esempio. Aggiungi la tua per iniziare.',
    'Add a bill': 'Inserisci una bolletta',
    'Add bill': 'Aggiungi bolletta',
    'Add the first bill to see the chart. The comparisons start in the second year.':
      'Aggiungi la prima bolletta per vedere il grafico. Dal secondo anno partono i confronti.',
    'No electricity bills for {0}': 'Nessuna bolletta della luce per {0}',
    'No gas bills for {0}': 'Nessuna bolletta del gas per {0}',
    'No water bills for {0}': 'Nessuna bolletta dell’acqua per {0}',
    'Month by month': 'Mese per mese',
    'Data to show': 'Cosa mostrare',
    Consumption: 'Consumo',
    Cost: 'Spesa',
    Year: 'Anno',
    'Previous year': 'Anno precedente',
    'Next year': 'Anno successivo',
    'Cost details': 'Quanto costa',
    Trend: 'Andamento',
    'Total of 12 months, month by month': 'Totale di 12 mesi, mese per mese',
    'Each point is the total of 12 months. Thus, winter and summer do not change the comparison.':
      'Ogni punto è la somma di 12 mesi: così inverno ed estate non falsano il confronto.',
    'Time bands': 'Fasce orarie',
    'From the bills of the last 12 months.': 'Dalle bollette degli ultimi 12 mesi.',
    'All values': 'Tutti i valori',
    'Show the table': 'Mostra la tabella',
    Bills: 'Bollette',
    'Tap a bill to change it.': 'Tocca una bolletta per modificarla.',
    'The last changes are not in the backup. If the browser deletes its data, you lose these changes.':
      'Le ultime modifiche non sono nella copia di sicurezza. Se il browser cancella i suoi dati, le perdi.',
    'Show all': 'Mostra tutte',

    // summary, charts and table
    'Last 12 months, to {0}': 'Ultimi 12 mesi, fino a {0}',
    '{0} months with data, to {1}': '{0} mesi con dati, fino a {1}',
    'Same as the previous year': 'Come l’anno prima',
    '{0}% less than the previous year': '{0}% in meno dell’anno prima',
    '{0}% more than the previous year': '{0}% in più dell’anno prima',
    'The comparison starts when there is data for the same months of two years.':
      'Il confronto parte quando ci sono gli stessi mesi di due anni.',
    'Comparison of 1 month with data in the two years.': 'Confronto su 1 mese presente in entrambi gli anni.',
    'Comparison of {0} months with data in the two years.':
      'Confronto su {0} mesi presenti in entrambi gli anni.',
    'no data': 'nessun dato',
    'previous year {0}': 'anno prima {0}',
    '{0} in each year': '{0} negli anni',
    'The bills do not include all the days of this month':
      'Le bollette non coprono tutti i giorni di questo mese',
    'Tap a month to see the values.': 'Tocca un mese per vedere i valori.',
    'The bars with stripes are incomplete months.': 'Le barre a righe sono mesi non completi.',
    'The app divides a bill for more than one month by the number of days.':
      'Le bollette su più mesi sono divise in base ai giorni.',
    'incomplete month': 'mese non completo',
    'No data for this month.': 'Nessun dato per questo mese.',
    'Average cost per {0}': 'Costo medio per {0}',
    'Average cost per month': 'Spesa media al mese',
    'Average consumption per day': 'Consumo medio al giorno',
    Total: 'Totale',
    '12 months to {0}: {1}': '12 mesi fino a {0}: {1}',
    'the same as the 12 months to {0}': 'come i 12 mesi fino a {0}',
    '{0}% less than the 12 months to {1}': '{0}% in meno dei 12 mesi fino a {1}',
    '{0}% more than the 12 months to {1}': '{0}% in più dei 12 mesi fino a {1}',
    'Estimated reading': 'Lettura stimata',
    'Actual reading': 'Lettura reale',

    // bill
    'New bill': 'Nuova bolletta',
    'Change bill': 'Modifica bolletta',
    'Save bill': 'Salva bolletta',
    'Save changes': 'Salva modifiche',
    'Save anyway': 'Salva comunque',
    'Delete bill': 'Elimina bolletta',
    'Confirm deletion': 'Conferma eliminazione',
    Close: 'Chiudi',
    Home: 'Casa',
    'First day': 'Primo giorno',
    'Last day': 'Ultimo giorno',
    'Consumption in {0}': 'Consumo in {0}',
    'kWh on the bill for this period': 'kWh fatturati nel periodo',
    'Smc on the bill for this period, not the m³ on the meter':
      'Smc fatturati nel periodo, non i m³ letti sul contatore',
    'Cubic meters on the bill for this period': 'Metri cubi fatturati nel periodo',
    'Time bands F1, F2, F3 (optional)': 'Fasce F1, F2, F3 (facoltative)',
    'Total to pay, in euros': 'Totale da pagare, in euro',
    'RAI TV license fee or other unrelated items': 'Canone RAI o altre voci estranee',
    'Optional. The app subtracts this amount from the cost.': 'Facoltativo. Viene tolto dalla spesa.',
    'Reading estimated by the supplier': 'Lettura stimata dal fornitore',
    '1 day': '1 giorno',
    '{0} days': '{0} giorni',
    '{0}, {1} for {2}. Average: {3} per day': '{0}, {1} per {2}. In media {3} al giorno',
    '{0} per {1}': '{0} per {1}',
    'Enter the first day and the last day of the period.':
      'Inserisci il primo e l’ultimo giorno del periodo.',
    'The last day is before the first day.': 'L’ultimo giorno viene prima del primo.',
    'The period is longer than 3 years. Make sure that the dates are correct.':
      'Il periodo supera i 3 anni: controlla le date.',
    'The last day is in the future.': 'L’ultimo giorno è nel futuro.',
    'Enter a value for each of the three time bands. You can enter 0.':
      'Compila tutte e tre le fasce, anche con 0.',
    'Enter the consumption.': 'Inserisci il consumo.',
    'The total of the time bands is {0} kWh, but the consumption is {1} kWh.':
      'Le fasce sommano {0} kWh, ma il consumo è {1} kWh.',
    'The consumption must be a number, for example 312 or 312,5.':
      'Il consumo deve essere un numero, per esempio 312 o 312,5.',
    'Enter the total of the bill, for example 84,30.':
      'Inserisci il totale della bolletta, per esempio 84,30.',
    'The license fee must be a number, 0 or more.': 'Il canone deve essere un numero, da 0 in su.',
    'There is a bill from {0} to {1}. If you save, the app counts the same days two times.':
      'C’è già una bolletta dal {0} al {1}. Se salvi, i giorni in comune vengono contati due volte.',
    'The bill is changed.': 'Bolletta aggiornata.',
    'The bill is saved.': 'Bolletta salvata.',
    'The bill is deleted.': 'Bolletta eliminata.',
    'This browser cannot save data. The data stays only while the page is open.':
      'Questo browser non permette di salvare: i dati restano solo finché la pagina è aperta.',

    // your data
    'The app does not ask for your address, POD, PDR, customer code or bill number. It keeps only the period, the consumption, the amount, the type of reading and the name of the home.':
      'L’app non chiede indirizzo, POD, PDR, codice cliente o numero della bolletta. Conserva solo periodo, consumo, importo, tipo di lettura e nome della casa.',
    Language: 'Lingua',
    Backup: 'Copia di sicurezza',
    'If you delete the browser data or change your phone, you lose the bills. Download a backup regularly.':
      'Se cancelli i dati del browser o cambi telefono, perdi le bollette. Scarica ogni tanto una copia.',
    'Download backup': 'Scarica copia',
    'Download for Excel': 'Scarica per Excel',
    'Restore backup': 'Ripristina copia',
    Delete: 'Cancella',
    'Yes, delete': 'Sì, cancella',
    Cancel: 'Annulla',
    'This browser cannot save data.': 'Questo browser non permette di salvare i dati.',
    'The data of 1 bill is saved only in this browser, on this device.':
      'I dati di 1 bolletta sono salvati solo in questo browser, su questo dispositivo.',
    'The data of {0} bills is saved only in this browser, on this device.':
      'I dati di {0} bollette sono salvati solo in questo browser, su questo dispositivo.',
    'There are no saved bills. The app will keep your bills only in this browser, on this device.':
      'Non ci sono bollette salvate. Resteranno solo in questo browser, su questo dispositivo.',
    'All data': 'Tutti i dati',
    'There is no data to delete.': 'Non c’è nulla da cancellare.',
    'Delete {0} and all homes? You cannot undo this step.':
      'Cancellare {0} e tutte le case? Non si può annullare.',
    'Delete {0} ({1}, {2})? You cannot undo this step.': 'Cancellare {0} ({1}, {2})? Non si può annullare.',
    'The data is deleted from this device.': 'Dati cancellati da questo dispositivo.',
    'You cannot download files in this view.': 'Il download non è disponibile in questa vista.',
    'The download is canceled.': 'Download annullato.',
    'Home;Utility;First day;Last day;Consumption;Unit;F1;F2;F3;Total €;License fee and other items €;Reading;Category':
      'Casa;Utenza;Primo giorno;Ultimo giorno;Consumo;Unità;F1;F2;F3;Totale €;Canone e altre voci €;Lettura;Categoria',
    estimated: 'stimata',
    actual: 'reale',
    '1 bill restored': '1 bolletta ripristinata',
    '{0} bills restored': '{0} bollette ripristinate',
    '{0} already in the app': '{0} già presenti',
    '{0} not valid': '{0} non valide',
    'This file is not a backup of Track my Bills.': 'Questo file non è una copia di Track my Bills.',

    'A new version of the app is available.': 'C’è una nuova versione dell’app.',
    Update: 'Aggiorna',
    'App version': 'Versione dell’app',
    'Refresh the page': 'Aggiorna la pagina',
    'You have the latest version.': 'Hai già l’ultima versione.',
    'The app cannot find the site. Make sure that you are online.':
      'Il sito non risponde. Controlla di essere online.',
    'This browser cannot save data. Download a backup, then open the app again.':
      'Questo browser non salva i dati. Scarica una copia, poi riapri l’app.',

    // other costs
    'Other costs': 'Altre spese',
    Other: 'Altro',
    Condominium: 'Condominio',
    'Waste tax (TARI)': 'Tassa rifiuti (TARI)',
    'Internet and telephone': 'Internet e telefono',
    'Other heating': 'Altro riscaldamento',
    'Home insurance': 'Assicurazione casa',
    'Boiler maintenance': 'Manutenzione caldaia',
    'No other costs for {0}': 'Nessuna altra spesa per {0}',
    'Add the first cost to see the chart. The comparisons start in the second year.':
      'Aggiungi la prima spesa per vedere il grafico. Dal secondo anno partono i confronti.',
    'This is an example cost. Add your cost to start.':
      'Questa è una spesa di esempio. Aggiungi la tua per iniziare.',
    'on average per month': 'in media al mese',
    'The comparison includes only these categories: {0}.': 'Confronto solo su: {0}.',
    'No comparison with the previous year': 'Nessun confronto con l’anno prima',
    'The app divides a cost for more than one month by the number of days.':
      'Una spesa di più mesi viene divisa in base ai giorni.',
    'By category': 'Per categoria',
    Costs: 'Spese',
    'Tap a cost to change it.': 'Tocca una spesa per modificarla.',
    'Add cost': 'Aggiungi spesa',
    'New cost': 'Nuova spesa',
    'Change cost': 'Modifica spesa',
    'Save cost': 'Salva spesa',
    'Delete cost': 'Elimina spesa',
    Category: 'Categoria',
    'Write the period that you pay for, not the payment date. For the waste tax, this is usually the full year.':
      'Il periodo che paghi, non il giorno del pagamento. Per la TARI, di solito, è tutto l’anno.',
    'Total, in euros': 'Totale, in euro',
    'Select a category.': 'Scegli una categoria.',
    'The last day is more than 3 years in the future.': 'L’ultimo giorno è fra più di 3 anni.',
    'Enter the amount, for example 84,30.': 'Scrivi l’importo, per esempio 84,30.',
    '{0}, {1}. Average: {2} per month.': '{0}, {1}. In media {2} al mese.',
    'There is a cost of the same category from {0} to {1}. If you save, the app counts the same days two times.':
      'C’è già una spesa della stessa categoria dal {0} al {1}. Se salvi, quei giorni contano due volte.',
    'The cost is changed.': 'Spesa modificata.',
    'The cost is saved.': 'Spesa salvata.',
    'The cost is deleted.': 'Spesa eliminata.',
    '1 cost': '1 spesa',
    '{0} costs': '{0} spese',
    '{0} and {1}': '{0} e {1}',
    'No costs': 'Nessuna spesa',
    'This data is saved only in this browser, on this device: {0}.':
      'Questi dati sono salvati solo in questo browser, su questo dispositivo: {0}.',
    'Items restored: {0}': 'Voci ripristinate: {0}',

    // your homes
    'Your homes': 'Le tue case',
    'Add a home': 'Aggiungi una casa',
    'Use a simple name, for example "Home" or "Beach". Do not write the address.':
      'Un nome semplice, per esempio "Casa" o "Mare". Non scrivere l’indirizzo.',
    Save: 'Salva',
    'Delete home': 'Elimina casa',
    'Example data': 'Dati di esempio',
    '1 bill': '1 bolletta',
    '{0} bills': '{0} bollette',
    Change: 'Modifica',
    'Change {0}': 'Modifica {0}',
    'Name of the home': 'Nome della casa',
    'Name of the new home': 'Nome della nuova casa',
    'Enter a name.': 'Scrivi un nome.',
    'There is a home with this name. Enter a different name.':
      'Hai già una casa con questo nome. Scrivine un altro.',
    'Sections to show': 'Sezioni da mostrare',
    'If you hide a section, the app keeps its data. To see it again, select the section.':
      'Se nascondi una sezione, i suoi dati restano salvati. Per rivederli, selezionala di nuovo.',
    'Select one or more sections.': 'Scegli almeno una sezione.',
    'No bills': 'Nessuna bolletta',
    'Hidden, {0} saved': 'Nascosta, {0} in memoria',
    'Confirm: also delete {0}': 'Conferma: elimina anche {0}',

    // account
    Account: 'Account',
    'Optional. With an account, you do not lose the bills if you change or lose the phone.':
      'Facoltativo. Con un account non perdi le bollette se cambi o perdi il telefono.',
    'The phone encrypts the bills before it sends them. Only you can read the consumption and the amounts. Google gives us your email.':
      'Il telefono le cifra prima di inviarle: consumi e importi li leggi solo tu. Google ci comunica la tua email.',
    'Sign in with Google': 'Accedi con Google',
    'Make the recovery code': 'Crea il codice di recupero',
    'Sign in again': 'Accedi di nuovo',
    'Sign out': 'Esci',
    'The access did not work. Sign in again.': 'L’accesso non è riuscito. Accedi di nuovo.',
    'You canceled the access.': 'Hai annullato l’accesso.',
    'This device uses a different account. Sign out first, then use the new account.':
      'Questo dispositivo usa un altro account. Prima esci, poi accedi con quello nuovo.',
    'This browser cannot keep the personal key. The app does not save data in the account.':
      'Questo browser non riesce a conservare la chiave personale. L’app non salva dati nell’account.',
    'The app cannot connect. Make sure that you are online, then try again.':
      'L’app non riesce a collegarsi. Controlla la connessione e riprova.',
    'The account does not reply. Try again later.': 'L’account non risponde. Riprova più tardi.',
    '1 change to save': '1 modifica da salvare',
    '{0} changes to save': '{0} modifiche da salvare',
    'The save is not active. First, make the recovery code.':
      'Il salvataggio non è attivo. Prima crea il codice di recupero.',
    'This device is not connected to the account now. Sign out, then sign in again.':
      'Questo dispositivo non è più collegato all’account. Esci, poi accedi di nuovo.',
    'The access is not valid now. Sign in again to save.':
      'L’accesso è scaduto. Accedi di nuovo per salvare.',
    'The personal key is not on this device. Sign out, then sign in again.':
      'La chiave personale non è più su questo dispositivo. Esci, poi accedi di nuovo.',
    'A different device started this account with a different code. Sign out, then sign in again.':
      'Un altro dispositivo ha attivato questo account con un altro codice. Esci, poi accedi di nuovo.',
    'The app saves the changes when the connection is back. You can continue to use the app.':
      'L’app le salva appena torna la connessione. Intanto puoi continuare a usarla.',
    'The account does not reply. The app tries again automatically.':
      'L’account non risponde. L’app riprova da sola.',
    'The app saves the data now.': 'Salvataggio in corso.',
    'All data is saved, {0} at {1}': 'Tutto salvato, {0} alle {1}',
    'Your recovery code': 'Il tuo codice di recupero',
    'Confirm the code': 'Conferma il codice',
    'Sign out?': 'Vuoi uscire?',
    Back: 'Indietro',
    'This code opens your bills on a different phone. Your phone makes the code. We do not know it, and we cannot get it back.':
      'Questo codice apre le tue bollette su un altro telefono. Lo crea il tuo telefono: noi non lo conosciamo e non possiamo recuperarlo.',
    Copy: 'Copia',
    'Download as a file': 'Scarica come file',
    'Tap "Continue". If the browser asks you to save a password, accept. The password is this code.':
      'Tocca "Continua". Se il browser ti propone di salvare una password, accetta: è questo codice.',
    'If the browser does not ask, keep the code in a password manager or on paper, not only on this phone.':
      'Se non te lo propone, conservalo in un gestore di password o su carta, non solo su questo telefono.',
    'Copy the code or write it on paper. After the confirmation, you can also save it in the password manager.':
      'Copia il codice o scrivilo su carta. Dopo la conferma potrai salvarlo anche nel gestore di password.',
    'With the standard settings, Google has the key of its password manager. For more privacy, use a different manager or paper.':
      'Con le impostazioni normali, Google ha la chiave del suo gestore di password. Per più riservatezza usane un altro, o la carta.',
    Continue: 'Continua',
    'Tap the field and select the saved password. You can also paste or write the code. Thus, we are sure that you have it.':
      'Tocca il campo e scegli la password salvata. Puoi anche incollare o scrivere il codice. Così siamo sicuri che lo hai davvero.',
    'This is not the code that the app showed. Go back and compare it.':
      'Non è il codice mostrato dall’app. Torna indietro e confrontalo.',
    'The code is on paper': 'Ho il codice su carta',
    Show: 'Mostra',
    Hide: 'Nascondi',
    'The new code is active': 'Il nuovo codice è attivo',
    'The old code is not valid now. Your other devices will ask for the new code.':
      'Il vecchio codice non vale più. Gli altri tuoi dispositivi ti chiederanno quello nuovo.',
    'Tap "Finish". If the browser asks you to update the saved password, accept. If it does not ask, change the password in your password manager.':
      'Tocca "Fine". Se il browser ti propone di aggiornare la password salvata, accetta. Se non lo fa, cambiala tu nel gestore di password.',
    Finish: 'Fine',
    'If you lose the code and all your devices, you cannot open the bills in the account.':
      'Se perdi il codice e tutti i tuoi dispositivi, le bollette nell’account non si aprono più.',
    'The code is copied.': 'Codice copiato.',
    'The app cannot copy the code. Write it on paper or download the file.':
      'L’app non riesce a copiare il codice. Scrivilo su carta o scarica il file.',
    'Track my Bills: recovery code': 'Track my Bills: codice di recupero',
    'Write two groups of the code that you saved. Thus, we are sure that you have it.':
      'Scrivi due gruppi del codice che hai conservato. Così siamo sicuri che lo hai davvero.',
    'Group {0}': 'Gruppo {0}',
    'These groups are not correct. Compare them with the code that you saved.':
      'I gruppi non sono corretti. Confrontali con il codice che hai conservato.',
    'Start the save': 'Attiva il salvataggio',
    'The phone encrypts the data. Then it saves the data in your account.':
      'Il telefono cifra i dati, poi li salva nel tuo account.',
    'The encrypted bills stay in your account. To open them again, you need the access with Google and the recovery code.':
      'Le bollette cifrate restano nel tuo account. Per riaprirle servono l’accesso con Google e il codice di recupero.',
    'Also delete the bills from this device': 'Cancella le bollette anche da questo dispositivo',
    'Select this item if the device is not yours.': 'Seleziona questa voce se il dispositivo non è tuo.',
    'Stay signed in': 'Resta collegato',
    '1 change is not in your account yet.': '1 modifica non è ancora nel tuo account.',
    '{0} changes are not in your account yet.': '{0} modifiche non sono ancora nel tuo account.',
    'The data on this device: {0}. The app also saves it in your account, encrypted.':
      'Dati su questo dispositivo: {0}. L’app li salva anche nel tuo account, cifrati.',
    'A backup is also useful with an account. The downloaded file is not encrypted.':
      'Resta utile anche con l’account. Il file scaricato non è cifrato.',
    'Delete {0} and all homes from this device? The encrypted data stays in your account.':
      'Cancellare {0} e tutte le case da questo dispositivo? I dati cifrati restano nel tuo account.',
    'The data is deleted.': 'Dati cancellati.',
    'A different device made a new recovery code. Write the new code to continue.':
      'Un altro dispositivo ha creato un nuovo codice di recupero. Scrivi quello nuovo per continuare.',
    'The account has no data now. Sign out, then sign in again.':
      'L’account ora è vuoto. Esci, poi accedi di nuovo.',
    'Open your bills': 'Apri le tue bollette',
    'You cannot find the code?': 'Non trovi il codice?',
    'This phone has {0}. The app adds this data to the account, without duplicates.':
      'Su questo telefono hai {0}. L’app le aggiunge a quelle dell’account, senza doppioni.',
    'The code is not correct. Compare all the characters.':
      'Il codice non è corretto. Ricontrolla tutti i caratteri.',
    'This code is not for this account. If you made a new code, write the new one.':
      'Questo codice non è di questo account. Se ne hai creato uno nuovo, scrivi quello.',
    'Empty the account and start again': 'Svuota l’account e ricomincia',
    'Confirm: delete all the data of the account': 'Conferma: cancella tutti i dati dell’account',
    'Your account already contains encrypted bills. To open them here, you need the recovery code.':
      'Il tuo account contiene già delle bollette cifrate. Per aprirle qui serve il codice di recupero.',
    'Tap the field and select the saved password. You can also paste or write the code.':
      'Tocca il campo e scegli la password salvata. Puoi anche incollare o scrivere il codice.',
    'Recovery code': 'Codice di recupero',
    'Hyphens and spaces are not important.': 'Trattini e spazi non contano.',
    'Open the bills': 'Apri le bollette',
    'I cannot find the code': 'Non trovo il codice',
    'You have a different connected device': 'Hai un altro dispositivo collegato',
    'On that device, open "Your data" and tap "New recovery code". Write the new code here. The old code is not valid then.':
      'Aprilo, vai in "I tuoi dati" e tocca "Nuovo codice di recupero". Usa qui il codice nuovo: il vecchio non vale più.',
    'You have a backup': 'Hai una copia di sicurezza',
    'You can start again with an empty account, then restore the backup file.':
      'Puoi ricominciare con un account vuoto e poi ripristinare il file.',
    'You have neither of them': 'Non hai né l’uno né l’altra',
    'Nobody can open the bills in the account. We cannot do it either.':
      'Le bollette nell’account non si possono aprire. Nemmeno noi possiamo farlo.',
    'The bills on this device stay.': 'Le bollette su questo dispositivo restano.',
    'Write the new code': 'Scrivi il nuovo codice',
    'New recovery code': 'Nuovo codice di recupero',
    'After you confirm the new code, the old code is not valid. Your other devices will ask for the new code.':
      'Dopo la conferma il vecchio codice non vale più. Gli altri tuoi dispositivi ti chiederanno quello nuovo.',

    // guide
    'Where the bills are': 'Dove sono le bollette',
    'The app saves the bills in this browser, on this device. If you lose the device or delete the browser data, you lose them.':
      'L’app salva le bollette in questo browser, su questo dispositivo. Se perdi il dispositivo o cancelli i dati del browser, le perdi.',
    'What the account does': 'A cosa serve l’account',
    'The account is optional. The app also works without it.':
      'L’account è facoltativo: l’app funziona anche senza.',
    'With an account, the app also saves an encrypted version of the bills on the internet. Thus, you can open them on a different device.':
      'Con l’account l’app salva le bollette anche su internet, cifrate. Così puoi aprirle su un altro dispositivo.',
    'To open them there, you need two items: the access with Google and the recovery code.':
      'Per aprirle lì servono due cose: l’accesso con Google e il codice di recupero.',
    'What the recovery code is': 'Che cos’è il codice di recupero',
    'The recovery code is the key of your bills. It has 28 characters, in 7 groups of 4.':
      'È la chiave delle tue bollette: 28 caratteri, in 7 gruppi da 4.',
    'Your device makes the code. We do not know it, and we cannot get it back.':
      'Lo crea il tuo dispositivo. Noi non lo conosciamo e non possiamo recuperarlo.',
    'It is not the password of your Google account.': 'Non è la password del tuo account Google.',
    'Where to keep the code': 'Dove conservare il codice',
    'In a password manager. It saves the code and fills it in on your other devices.':
      'In un gestore di password: lo salva e lo inserisce da solo sui tuoi altri dispositivi.',
    'On paper, at home.': 'Su un foglio, in casa.',
    'Not only on the phone. If you lose the phone, you also lose the code.':
      'Non solo sul telefono: se lo perdi, perdi anche il codice.',
    'If you lose the code': 'Se perdi il codice',
    'If a different device is connected, open "Your data" on it and tap "New recovery code". The old code is not valid then.':
      'Se hai un altro dispositivo collegato, lì apri "I tuoi dati" e tocca "Nuovo codice di recupero". Il vecchio codice non vale più.',
    'If you have a backup, you can start again with an empty account. Then restore the backup.':
      'Se hai una copia di sicurezza, puoi ricominciare con un account vuoto e poi ripristinarla.',
    'If you have neither of them, nobody can open the bills in the account. We cannot do it either.':
      'Se non hai né l’uno né l’altra, le bollette nell’account non si aprono più. Nemmeno noi possiamo farlo.',
    'The bills that are on your devices stay there.':
      'Le bollette già presenti sui tuoi dispositivi restano lì.',
    'How to connect a second device': 'Come collegare un secondo dispositivo',
    'On the second device, open track-my-energy-bills.web.app.':
      'Sul secondo dispositivo apri track-my-energy-bills.web.app.',
    'Tap "Your data", then "Sign in with Google".': 'Tocca "I tuoi dati", poi "Accedi con Google".',
    'Select the same Google account.': 'Scegli lo stesso account Google.',
    'Tap the field for the code and select the saved password. You can also paste or write the code.':
      'Tocca il campo del codice e scegli la password salvata. Puoi anche incollare o scrivere il codice.',
    'Tap "Open the bills".': 'Tocca "Apri le bollette".',
    'If this device already has bills, the app adds them to the account, without duplicates.':
      'Se su quel dispositivo ci sono già delle bollette, l’app le aggiunge all’account, senza doppioni.',
    'The Home screen and the browser': 'Schermata Home e browser',
    'On an iPhone, the app on the Home screen and the browser can have different data. They do not share the saved bills.':
      'Su iPhone l’app nella schermata Home e il browser possono mostrare dati diversi, perché ognuno conserva le proprie bollette.',
    'Always open the app in the same way.': 'Apri l’app sempre nello stesso modo.',
    'To move the bills, download a backup in one of them. Then restore it in the other one.':
      'Per spostare le bollette, scarica la copia di sicurezza da una parte e ripristinala dall’altra.',
    'If you connect the two of them to the same account, they show the same bills.':
      'Se li colleghi tutti e due allo stesso account, mostrano le stesse bollette.',
    'Who can read your data': 'Chi può leggere i tuoi dati',
    'A person who can unlock your device can read the bills on it.':
      'Chi può sbloccare il tuo dispositivo può leggere le bollette che ci sono sopra.',
    'The backup is not encrypted. A person who has the file can read it.':
      'La copia di sicurezza non è cifrata: chi ha il file può leggerla.',
    'The bills in the account are encrypted. We cannot read the consumption, the amounts or the names of the homes.':
      'Le bollette nell’account sono cifrate: noi non possiamo leggere consumi, importi o nomi delle case.',
    'We can see your email, the number of saved items and the date of each save.':
      'Possiamo vedere la tua email, quante voci hai salvato e la data di ogni salvataggio.',
    'How to make a backup': 'Come fare una copia di sicurezza',
    'Tap "Your data".': 'Tocca "I tuoi dati".',
    'Tap "Download backup".': 'Tocca "Scarica copia".',
    'Keep the file in a safe place, not only on this device.':
      'Conserva il file in un posto sicuro, non solo su questo dispositivo.',
    'Make a new backup after you add bills.': 'Fai una copia nuova dopo aver aggiunto delle bollette.',
    'To open a backup, tap "Restore backup" and select the file.':
      'Per riaprirla, tocca "Ripristina copia" e scegli il file.',
    'Track my Bills: guide': 'Track my Bills: guida',
    'Back to the app': 'Torna all’app',
    Guide: 'Guida',
    'How to keep your bills safe, and how to find them again.':
      'Come non perdere le tue bollette e come ritrovarle.',
    Subjects: 'Argomenti',
    'Guide: how to keep your bills safe': 'Guida: come non perdere le bollette',
    'Open the guide': 'Apri la guida',
  };

let LANG, M;
/* Translate a text and put the values into it. If the result goes into innerHTML, use esc() for text from the user. */
const T = (text, ...values) =>
  (LANG === 'it' ? (IT[text] ?? text) : text).replace(/\{(\d)\}/g, (_, i) => values[i]);
const nBills = (n) => (n === 1 ? T('1 bill') : T('{0} bills', n)),
  nCosts = (n) => (n === 1 ? T('1 cost') : T('{0} costs', n)),
  /* Number of bills and other costs in a list. */
  nItems = (l) => {
    const c = l.filter((b) => b.u === 'other').length,
      n = l.length - c;
    return !c ? nBills(n) : !n ? nCosts(c) : T('{0} and {1}', nBills(n), nCosts(c));
  };

/* Fixed text of index.html: keep the English text, so that the user can change the language again. */
const FIXED = [];
{
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const n = w.currentNode,
      text = n.data.replace(/\s+/g, ' ').trim();
    if (text && !n.parentElement.closest('script,[data-l]')) FIXED.push([text, (t) => (n.data = t)]);
  }
  for (const e of document.querySelectorAll('[aria-label]'))
    FIXED.push([e.getAttribute('aria-label'), (t) => e.setAttribute('aria-label', t)]);
}
const useLanguage = (l) => {
  LANG = l;
  M = MONTHS[l];
  document.documentElement.lang = l;
  for (const [text, write] of FIXED) write(T(text));
  document.querySelectorAll('[data-l]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.l === l));
};
/* Use the language that the user selected. If there is none, use the language of the device. */
{
  let l = null;
  try {
    l = localStorage.getItem(LANG_KEY);
  } catch (e) {}
  if (!Object.hasOwn(MONTHS, l ?? ''))
    l = (navigator.languages?.[0] ?? navigator.language ?? '').toLowerCase().startsWith('it') ? 'it' : 'en';
  useLanguage(l);
}
