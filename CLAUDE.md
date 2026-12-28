# Consumi di casa: guida per chi lavora sul progetto

App web per seguire i consumi di luce, gas e acqua dalle bollette inserite a mano. Ci lavorano due persone, ognuna con la propria chat. Chi gestisce il progetto non è uno sviluppatore: rispondi in italiano, con parole semplici e passaggi numerati.

## Regole che valgono sempre
1. **La repository è pubblica: chiunque legge tutto**, anche i commit vecchi, le Issue e le pull request. **Dati privati e chiavi restano fuori.** Bollette vere, copie scaricate dall'app, nomi e indirizzi non entrano mai nella repository, nei commit, nelle pull request o nelle prove. Si usano solo dati inventati.
2. **L'app non chiede** indirizzo, POD, PDR, codice cliente o numero della bolletta. Non aggiungere campi che li contengano.
3. **I dati restano sul dispositivo** (e più avanti nell'account di ognuno). Niente statistiche, font o script presi da altri siti. Ogni dato si deve poter cancellare dall'app.
4. **Un ramo per ogni modifica**, poi una pull request. Mai scrivere su `main`. Il **Merge lo fa solo il proprietario** della repository, dopo aver guardato la modifica.
5. **"Fatto" vuol dire provato.** `python3 prove/prova.py` deve passare, e a ogni correzione si aggiunge la prova che l'avrebbe scoperta. Per un errore: prima trova la causa e confermala, poi correggi solo quella.
6. Alla fine di ogni riepilogo prima del Merge metti il link al sito, quando ci sarà.

## Lavorare in due senza intralciarsi
- Prima di iniziare, scrivi in una Issue cosa fai e quali file tocchi. Controlla che l'altro non stia lavorando sugli stessi.
- Parti sempre dall'ultima versione di `main`. Pull request piccole, una cosa per volta.
- Prima di ogni commit formatta con `npx prettier --write public`: così le differenze mostrano solo ciò che è cambiato davvero.
- Nella pull request scrivi in parole semplici cosa cambia per chi usa l'app e quali prove hai fatto.
- Modifiche a salvataggio, accessi, regole di protezione o pubblicazione: segnalalo in cima alla pull request.

## Una chat per ogni compito
- Una chat nuova per ogni fase o modifica: riparte pulita e legge questa guida. Le decisioni prese in chat vanno scritte qui o nel piano, altrimenti si perdono.
- Per le modifiche grandi si concorda prima il piano, poi si scrive il codice.
- Leggi solo i file che servono: la tabella qui sotto dice dove cercare.
- Tieni questa guida sotto le 200 righe: regole e trappole, non ciò che si capisce dal codice.

## Partire in fretta
- Leggi `COSE_DA_RICORDARE.md`: contiene il piano a fasi. Spunta ciò che finisci.
- Per vedere l'app apri `public/index.html`. Non serve compilare nulla.
- `python3 prove/prova.py` prova tutto (serve Playwright con Chrome o Chromium). Le immagini finiscono in `/tmp/prove`. Su GitHub le stesse prove partono da sole a ogni pull request: Merge solo se sono verdi.

## Com'è fatta (`public/`)
| File | Contenuto |
|---|---|
| `index.html` | struttura della pagina e finestre |
| `stile.css` | colori e aspetto |
| `base.js` | utenze, date, lettura e scrittura dei numeri |
| `dati.js` | stato, salvataggio, dati di esempio |
| `calcoli.js` | divisione delle bollette nei mesi, percentuali |
| `vista.js` | riepilogo, grafici, tabella, elenco |
| `modulo.js` | finestra della bolletta |
| `copia.js` | finestra "I tuoi dati" |
| `case.js` | finestra "Le tue case" |
| `avvio.js` | avvio, sempre per ultimo |
| `cifra.js` | cifratura per gli account, non ancora collegata alla pagina |

Gli script sono semplici e condividono le variabili globali: l'ordine in `index.html` conta. Un file nuovo va aggiunto lì, prima di `avvio.js`.

## Come sono salvati i dati
In `localStorage`, chiave `consumi.v1`: `{v:2, homes, cur, bk, bills}` (`bk` è l'impronta dell'ultima copia scaricata). Il nome della chiave non si cambia. `real === null` vuol dire che si stanno vedendo gli esempi, mai salvati.

| Campo della bolletta | Significato |
|---|---|
| `h` | id della casa |
| `u` | `luce`, `gas` o `acqua` |
| `a`, `b` | primo e ultimo giorno, compresi (`AAAA-MM-GG`) |
| `q` | consumo in kWh, Smc o m³ |
| `c` | totale in euro |
| `x` | canone RAI o altre voci estranee, tolte dalla spesa |
| `f` | `[F1, F2, F3]` oppure `null` |
| `e` | `true` se la lettura è stimata |

In `S`: `u` utenza, `m` misura (`q` consumo, `c` spesa), `y` anno, `k` mese da 0 a 11, `h` casa. Se cambi il formato, le bollette già salvate devono continuare ad aprirsi, e anche le vecchie copie.

## Cifratura
Deciso: con gli account, nel database arrivano **solo bollette già cifrate sul dispositivo**. Nemmeno chi gestisce Firebase deve poterle leggere.
1. Ogni casa ha una chiave casuale (AES-GCM a 256 bit). Con questa si cifrano le bollette e il nome della casa.
2. Ogni persona ha un **codice di recupero** creato sul telefono. Ne deriva la chiave personale, che chiude le chiavi delle sue case. Il codice non va mai inviato, salvato nel database o scritto nei log.
3. Un invito contiene un segreto nella parte del link dopo `#`, che non arriva ai server. Nel database c'è solo la chiave della casa chiusa con quel segreto. L'id dell'invito e il segreto devono essere due valori diversi.
4. Quando una persona esce o viene rimossa, si crea una chiave nuova per la casa e si cifra di nuovo tutto. Quello che ha già visto non si può riprendere.
5. Prima di attivare la sincronizzazione l'app deve far confermare che il codice è stato conservato: perso il codice e tutti i dispositivi, i dati non si recuperano.
6. Restano visibili nel database: account (nome, email), chi condivide una casa con chi, numero e data dei salvataggi. La pagina privacy deve dirlo.
7. Sul telefono i dati sono leggibili da chi lo sblocca. La copia di sicurezza scaricata non è cifrata.
8. La cifratura non protegge da codice malevolo pubblicato sul sito: ogni modifica va controllata prima del Merge. Non cambiare `cifra.js` senza prove e senza segnalarlo in cima alla pull request.

## Trappole già incontrate
- Due schede aperte si sovrascrivevano: `avvio.js` ascolta `storage` e ricarica. Non toglierlo.
- Un salvataggio illeggibile viene messo in `consumi.v1.guasto`, mai sovrascritto.
- Il browser può cancellare i dati di un sito che non si apre da tempo, e le bollette arrivano ogni due mesi. Per questo c'è il promemoria della copia.
- `firebase.json` blocca script e collegamenti ad altri siti. Con gli account andranno aperti solo gli indirizzi di Firebase necessari.

## Regole di calcolo
- Una bolletta su più mesi si divide **in base ai giorni**. I valori mensili sono quindi una stima.
- Un mese è completo se le bollette ne coprono tutti i giorni, con al massimo uno scoperto. **I confronti usano solo mesi completi presenti in entrambi gli anni.**
- L'andamento è la somma dei 12 mesi precedenti, e solo se sono tutti completi.
- Un dato che manca si mostra come mancante, mai come zero.
- Numeri all'italiana: `1.234,5` e anche `1.234` vale milleduecentotrentaquattro.

## Aspetto
- Testo sempre neutro: scuro su chiaro, o chiaro su scuro di notte. La tinta dell'utenza sta solo nella fascia in alto e nei segni dei grafici. L'anno prima è grigio.
- Testo di 17 px, note di almeno 15. Pulsanti di almeno 44 px. Nulla deve uscire da uno schermo largo 320 px.
- Icone e frecce disegnate in SVG, mai con caratteri come ‹ ›.
- Ciò che scrive l'utente passa sempre da `esc()` prima di finire in `innerHTML`.
- Niente `alert` o `confirm`: conferme e messaggi stanno dentro la pagina.
