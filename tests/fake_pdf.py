"""Make invented PDF files of bills for the tests. All the names, codes and numbers are invented.
The Italian text is necessary, because the app reads bills from Italy."""
import base64

def pdf(*pages, hidden=False):
    """Each page is a list of (x, y, size, text), with y from the top. hidden: the text is not visible, as in BlackoutPDF."""
    if not pages: pages = ([],)
    objects = ['<< /Type /Catalog /Pages 2 0 R >>',
               f"<< /Type /Pages /Count {len(pages)} /Kids [{' '.join(f'{4 + 2 * i} 0 R' for i in range(len(pages)))}] >>",
               '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>']
    for i, page in enumerate(pages):
        text = '0.9 g 40 700 500 100 re f 0 g\n'  # a rectangle, as an image without text
        for x, y, size, t in page:
            t = t.replace('\\', '\\\\').replace('(', '\\(').replace(')', '\\)')
            text += f'BT /F1 {size} Tf {3 if hidden else 0} Tr {x} {842 - y} Td ({t}) Tj ET\n'
        objects += [f'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents {5 + 2 * i} 0 R >>',
                    f"<< /Length {len(text.encode('cp1252'))} >>\nstream\n{text}endstream"]
    out, places = b'%PDF-1.4\n', []
    for i, o in enumerate(objects):
        places.append(len(out)); out += f'{i + 1} 0 obj\n{o}\nendobj\n'.encode('cp1252')
    start = len(out)
    out += (f'xref\n0 {len(objects) + 1}\n0000000000 65535 f \n' + ''.join(f'{p:010} 00000 n \n' for p in places)
            + f'trailer << /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{start}\n%%EOF').encode()
    return out

PERSON = [(330, 60, 10, 'MARIO INVENTATO'), (330, 74, 10, 'VIA DI PROVA 1'), (330, 88, 10, '00000 CITTA DI PROVA'), (40, 120, 9, 'Codice cliente 000111222'), (40, 134, 9, 'Codice fiscale NVNMRA00A01X000X')]

# Values adjacent to the labels, readings of the meter, consumption of the year, and the license fee
HERA_POWER = pdf(
    [(40, 50, 16, 'Hera Comm S.p.A.'), *PERSON, (40, 148, 9, 'POD IT001E00000000'), (40, 180, 11, 'Servizio energia elettrica'),
     (40, 210, 10, 'Periodo oggetto di fatturazione'), (300, 210, 10, '01/09/2026 - 31/10/2026'),
     (40, 230, 10, 'Consumo totale fatturato del periodo'), (300, 230, 10, '312 kWh'),
     (40, 250, 10, 'Consumo annuo dal 01/11/2025 al 31/10/2026'), (300, 250, 10, '1.912 kWh'),
     (40, 290, 12, 'Totale da pagare entro il 20/11/2026'), (300, 290, 18, '102,30 €'),
     (40, 310, 9, 'Canone di abbonamento alla televisione per uso privato'), (300, 310, 9, '18,00 €')],
    [(40, 60, 11, 'Letture'), (200, 80, 9, 'F1'), (300, 80, 9, 'F2'), (400, 80, 9, 'F3'),
     (40, 95, 9, '31/08/2026 rilevata'), (200, 95, 9, '10.400'), (300, 95, 9, '9.700'), (400, 95, 9, '11.100'),
     (40, 110, 9, '31/10/2026 rilevata'), (200, 110, 9, '10.504'), (300, 110, 9, '9.797'), (400, 110, 9, '11.211'),
     (40, 125, 9, 'Consumo'), (200, 125, 9, '104'), (300, 125, 9, '97'), (400, 125, 9, '111')])

# Values below the labels, dates in words, m³ of the meter and an estimated part
ENEL_GAS = pdf(
    [(40, 50, 16, 'Enel Energia S.p.A.'), *PERSON, (40, 148, 9, 'PDR 00000000000000'), (40, 180, 11, 'Fornitura di gas naturale'),
     (40, 210, 9, 'Periodo di fatturazione'), (230, 210, 9, 'Consumo fatturato'), (420, 210, 9, 'Totale da pagare'),
     (40, 228, 12, '1 settembre 2026 - 31 ottobre 2026'), (260, 228, 12, '84,5 Smc'), (420, 228, 12, '€ 1.096,70'),
     (40, 260, 9, 'di cui consumi stimati 20 Smc'), (40, 280, 9, 'Consumo rilevato dal contatore 82 mc')])

# Months without days, one row for each time band, and one sentence with the value
ENI_POWER = pdf(
    [(40, 50, 16, 'Plenitude'), (40, 66, 8, 'Eni Plenitude S.p.A.'), *PERSON, (40, 180, 11, 'Bolletta per la fornitura di energia elettrica'),
     (40, 200, 10, 'Periodo di fatturazione: settembre - ottobre 2026'), (40, 220, 10, 'Importo totale da pagare: 84,30 euro'),
     (40, 260, 10, 'Fascia F1'), (200, 260, 10, '104 kWh'), (40, 275, 10, 'Fascia F2'), (200, 275, 10, '97 kWh'), (40, 290, 10, 'Fascia F3'), (200, 290, 10, '111 kWh'),
     (40, 310, 10, 'Totale consumi fatturati'), (200, 310, 10, '312 kWh')])

# The words "period" and "total" are only in the image of the page. The unit is before the number.
ELCA_WATER = pdf(
    [(361, 50, 14, 'ACQUA'), *PERSON, (361, 105, 10, 'DAL 02/07/2026 AL 02/11/2026'), (142, 180, 14, '64,20'), (99, 235, 14, '12 dicembre 2026'),
     (24, 310, 9, 'Abbiamo fatturato consumi presunti.'), (198, 530, 10, 'Acqua fredda'), (535, 530, 10, '40,15'), (198, 544, 10, 'Altre voci IVA compresa'), (535, 544, 10, '24,05'),
     (21, 550, 9, 'Tariffa Agevolata'), (125, 550, 9, 'mc'), (166, 550, 9, '14'), (21, 564, 9, 'Tariffa Base'), (125, 564, 9, 'mc'), (172, 564, 9, '4'),
     (21, 629, 9, 'Consumo totale'), (125, 629, 9, 'mc'), (166, 629, 9, '18'), (533, 788, 12, '64,20')],
    [(20, 200, 9, 'TARIFFA BASE'), (386, 200, 9, 'mc'), (422, 200, 9, '4'), (459, 200, 9, '0,900000'), (560, 200, 9, '3,60'), (20, 300, 9, 'ELCA - Avvertenze')])

# One bill for each utility. The title of each page tells the utility. The license fee is not in the total of the utility.
HERA_TWO_BILLS = pdf(
    [(298, 60, 16, 'Riepilogo'), (28, 80, 10, 'HERA COMM S.p.A.'), *PERSON, (380, 200, 11, 'Gas 30,10 €'), (257, 230, 11, 'Energia Elettrica 95,40 €'), (331, 260, 11, 'Altri servizi 27,00 €'), (292, 290, 14, 'Totale da pagare 152,50 €')],
    [(298, 60, 16, 'Bolletta gas'), (28, 100, 9, 'Periodo: dal 01.09.2026 al 31.10.2026'), (300, 100, 9, 'Totale bolletta/contratto'), (500, 100, 9, '30,10 €'),
     (28, 200, 9, 'Totale consumo annuo : 150,00 Smc'), (300, 200, 9, 'Consumo effettivo dal 01.09.2026 al 31.10.2026 (61 giorni)'), (300, 215, 9, 'Consumo fatturato (Standard metri cubi)'), (520, 215, 9, '8,250000 Smc'),
     (300, 230, 9, 'Ricalcolo consumi già fatturati dal 17.08.2026 al 31.08.2026'), (28, 400, 9, 'Periodo'), (100, 400, 9, 'dal 17.08.2026'), (200, 400, 9, 'dal 01.09.2026'), (100, 412, 9, 'al 31.08.2026'), (200, 412, 9, 'al 25.09.2026')],
    [(298, 60, 16, 'Bolletta energia elettrica'), (28, 100, 9, 'Periodo: dal 01.09.2026 al 31.10.2026'), (300, 100, 9, 'Totale bolletta/contratto'), (500, 100, 9, '95,40 €'),
     (28, 200, 9, 'Totale consumo annuo : 900,00 kWh'), (300, 200, 9, 'F1 (kWh)'), (380, 200, 9, 'F2+F3 (kWh)'), (500, 200, 9, 'Totale'),
     (300, 215, 9, 'Consumo fatturato'), (390, 215, 9, '60,000'), (440, 215, 9, '110,000'), (500, 215, 9, '170,000 kWh')],
    [(298, 60, 16, 'Bolletta energia elettrica'),
     (28, 100, 9, 'Fascia F1'), (120, 100, 9, '200,000'), (200, 100, 9, '235,000'), (280, 100, 9, '35,000'), (360, 100, 9, '43%'), (28, 112, 9, 'Fascia F2'), (120, 112, 9, '300,000'), (200, 112, 9, '325,000'), (28, 124, 9, 'Fascia F3'), (120, 124, 9, '400,000'), (200, 124, 9, '430,000'),
     (28, 200, 9, 'Fascia F1'), (120, 200, 9, '235,000'), (200, 200, 9, '260,000'), (280, 200, 9, '25,000'), (360, 200, 9, '31%'), (28, 212, 9, 'Fascia F2'), (120, 212, 9, '325,000'), (200, 212, 9, '350,000'), (28, 224, 9, 'Fascia F3'), (120, 224, 9, '430,000'), (200, 224, 9, '460,000'),
     (300, 400, 9, 'Canone di abbonamento alla televisione per uso privato'), (300, 415, 9, 'CANONE TV - Rata Settembre 2026'), (500, 415, 9, '13,50'), (300, 427, 9, 'CANONE TV - Rata Ottobre 2026'), (500, 427, 9, '13,50'), (300, 460, 9, 'Totale fattura 122,40 €')])

# Below the word "Bolletta", each page has the names of its utilities. The price is the same for all the bands.
def eni_page(*utilities):
    return [(448, 40, 9, 'Bolletta'), *[(440 + 40 * i, 55, 9, u) for i, u in enumerate(utilities)], (27, 50, 11, 'Periodo di fatturazione: dal 01/09/2026 al 31/10/2026')]
ENI_TWO_BILLS = pdf(
    [*eni_page('Gas', 'Luce'), (28, 80, 9, 'Plenitude'), *PERSON, (37, 335, 11, 'Totale da pagare entro il 30/11/2026'), (38, 372, 30, '141,70 €'),
     (332, 342, 9, 'Consumo del periodo'), (343, 352, 9, 'di fatturazione'), (341, 370, 16, '22 Smc'), (468, 342, 9, 'Consumo del periodo'), (479, 352, 9, 'di fatturazione'), (470, 370, 16, '340 kWh')],
    [*eni_page('Gas'), (38, 190, 9, 'QUOTA PER CONSUMI 22 Smc'), (194, 190, 9, '0,700000'), (249, 190, 9, '15,40 €'), (38, 380, 9, 'Totale bolletta'), (249, 380, 9, '38,20 €'), (38, 400, 9, 'Totale da pagare'), (249, 400, 9, '38,20 €'), (38, 500, 9, 'Consumo fatturato stimato*'), (340, 500, 9, '22')],
    [*eni_page('Luce'), (38, 190, 9, 'QUOTA PER CONSUMI 340 kWh'), (194, 190, 9, '0,180000'), (249, 190, 9, '61,20 €'), (38, 430, 9, 'Totale bolletta'), (249, 430, 9, '85,50 €'),
     (38, 450, 9, 'Canone di abbonamento alla televisione per'), (253, 450, 9, '9,00 €'), (38, 460, 9, 'uso privato dal 01/09/2026 al 30/09/2026'), (38, 475, 9, 'Canone di abbonamento alla televisione per'), (253, 475, 9, '9,00 €'), (38, 485, 9, 'uso privato dal 01/10/2026 al 31/10/2026'), (38, 510, 9, 'Totale da pagare'), (249, 510, 9, '103,50 €')],
    [*eni_page('Luce'), *[(198 + 46 * i, y, 7, t) for y in (225, 270) for i, t in enumerate(('Segnanti', 'Segnanti', 'Segnanti', 'Consumo'))], *[(198 + 46 * i, y, 7, t) for y in (235, 280) for i, t in enumerate(('Fascia F1', 'Fascia F2', 'Fascia F3', 'kWh'))],
     *[(x, y, 9, t) for y, l in ((250, ('31/08/2026', '2500', '2000', '1900')), (295, ('30/09/2026', '2600', '2050', '1945', '195')), (307, ('31/10/2026', '2670', '2090', '1980', '145')), (325, ('', '340', '0', '0', '340'))) for x, t in zip((155, 205, 251, 297, 343), l) if t],
     (39, 325, 9, 'Consumo fatturato')])

# The first page since July 2025: months without days, the value below the label, and the consumption of the year for each band
ENEL_POWER_NEW = pdf(
    [(35, 50, 9, "Enel Energia - Mercato libero dell'energia"), *PERSON, (47, 280, 10, "Periodo SET.2026 - OTT. 2026 - spesa per l'ENERGIA ELETTRICA"), (56, 312, 10, 'Quanto pago per questa bolletta?'), (332, 312, 10, 'Consumo del periodo'),
     (40, 343, 18, '118,60 €'), (313, 339, 14, '390 kWh'), (313, 352, 8, 'Consumi Rilevati nel periodo oggetto di fatturazione'), (328, 391, 9, 'Consumo annuo (dal 01.11.2025 al 31.10.2026)'), (308, 408, 8, 'F1'), (371, 408, 8, 'F2'), (434, 408, 8, 'F3'), (511, 408, 8, 'Tot.consumo'),
     (308, 422, 8, '900 kWh'), (371, 422, 8, '700 kWh'), (434, 422, 8, '650 kWh'), (526, 422, 8, '2.250 kWh')],
    [(37, 110, 9, 'Quota consumi'), (355, 110, 9, '390 kWh'), (37, 290, 10, 'TOTALE BOLLETTA'), (516, 290, 10, '118,60 €'), (37, 315, 10, 'TOTALE DA PAGARE'), (482, 318, 14, '118,60 €'),
     (37, 400, 8, 'Valori applicati nel periodo 01/09/2026 - 30/09/2026'), (37, 440, 8, 'Valori applicati nel periodo 01/10/2026 - 31/10/2026')],
    [(37, 70, 8, 'Data al'), (98, 70, 8, 'F1'), (142, 70, 8, 'F2'), (183, 70, 8, 'F3'), (37, 82, 8, '31/08/2026'), (98, 82, 8, '1.600'), (142, 82, 8, '1.400'), (183, 82, 8, '1.300'), (37, 92, 8, '31/10/2026'), (98, 92, 8, '1.750'), (142, 92, 8, '1.530'), (183, 92, 8, '1.410'),
     (34, 124, 9, 'Consumo rilevato'), (120, 124, 9, '(dal 01.09.2026 al 31.10.2026)'), (83, 136, 8, 'F1'), (148, 136, 8, 'F2'), (212, 136, 8, 'F3'), (243, 136, 8, 'Totale energia'), (62, 146, 8, '150 kWh'), (126, 146, 8, '130 kWh'), (192, 146, 8, '110 kWh'), (256, 146, 8, '390 kWh'),
     (34, 175, 9, 'Consumo fatturato'), (120, 175, 9, '(dal 01.09.2026 al 31.10.2026)'), (74, 187, 8, 'Mono'), (62, 197, 8, '390 kWh'), (256, 197, 8, '390 kWh')])

# Only the pages with the details: they do not contain the consumption
ENEL_GAS_DETAILS = pdf(
    [(54, 130, 11, 'Dettaglio importi della bolletta sintetica per il GAS NATURALE'), (40, 190, 8, 'Descrizione'), (251, 190, 8, 'Periodo di riferimento'), (344, 190, 8, 'Prezzo unitario'), (480, 190, 8, 'Quantità'),
     (40, 220, 8, 'Quota variabile'), (253, 220, 8, 'dal 01/09/26 al 30/09/26'), (377, 220, 8, '€/smc'), (427, 220, 8, '0,60000000'), (508, 220, 8, '9'), (40, 232, 8, 'Quota variabile'), (253, 232, 8, 'dal 01/10/26 al 31/10/26'), (377, 232, 8, '€/smc'), (427, 232, 8, '0,61000000'), (508, 232, 8, '7'), (40, 300, 8, 'Enel Energia S.p.A.')],
    [(41, 165, 9, 'Totale Bolletta'), (544, 165, 9, '46,30'), (219, 814, 8, 'del 10/11/2026. Periodo: SET. 2026 - OTT. 2026')])

# Two utilities without a title on each page
TWO_UTILITIES = pdf([(40, 50, 16, 'Hera Comm S.p.A.'), (40, 100, 10, 'Consumo fatturato 312 kWh'), (40, 120, 10, 'Consumo fatturato 84 Smc'), (40, 140, 10, 'Totale da pagare 180,00 €')])
OTHER_SUPPLIER = pdf([(40, 50, 16, 'Fornitore Inventato S.p.A.'), (40, 100, 10, 'Periodo di fatturazione 01/09/2026 - 31/10/2026'), (40, 120, 10, 'Consumo fatturato 312 kWh')])
# The two totals are different, and the dates are not there
DIFFERENT_VALUES = pdf([(40, 50, 16, 'Enel Energia S.p.A.'), (40, 100, 10, 'Consumo fatturato 312 kWh'), (40, 120, 10, 'Totale da pagare 84,30 €'), (40, 300, 10, 'Totale da pagare 48,30 €')])
ONLY_IMAGES = pdf()
# An empty page with the password "invented"
PASSWORD = base64.b64decode('''
JVBERi0xLjMKJeLjz9MKMSAwIG9iago8PAovUHJvZHVjZXIgPDkwNGI2NWQ2OWE+Cj4+CmVuZG9iagoyIDAgb2JqCjw8Ci9UeXBlIC9QYWdlcwovQ291bnQg
MQovS2lkcyBbIDQgMCBSIF0KPj4KZW5kb2JqCjMgMCBvYmoKPDwKL1R5cGUgL0NhdGFsb2cKL1BhZ2VzIDIgMCBSCj4+CmVuZG9iago0IDAgb2JqCjw8Ci9U
eXBlIC9QYWdlCi9SZXNvdXJjZXMgPDwKPj4KL01lZGlhQm94IFsgMC4wIDAuMCAxMDAgMTAwIF0KL1BhcmVudCAyIDAgUgo+PgplbmRvYmoKNSAwIG9iago8
PAovViAyCi9SIDMKL0xlbmd0aCAxMjgKL1AgNDI5NDk2NzI5MgovRmlsdGVyIC9TdGFuZGFyZAovTyA8N2Q1ZjE3N2YyZDAyMDRiMjk3Mzk0YzYxNzZjNGU1
ZjBiNTIyNGNhMzM2YjQxZmRhYWRiNjdiOTJkZGRmYTFiZD4KL1UgPDhlZmI3ODQ4YWExY2Q3YzU1NDY3NzljYzZkMzM1M2EzMjhiZjRlNWU0ZTc1OGE0MTY0
MDA0ZTU2ZmZmYTAxMDg+Cj4+CmVuZG9iagp4cmVmCjAgNgowMDAwMDAwMDAwIDY1NTM1IGYgCjAwMDAwMDAwMTUgMDAwMDAgbiAKMDAwMDAwMDA1OSAwMDAw
MCBuIAowMDAwMDAwMTE4IDAwMDAwIG4gCjAwMDAwMDAxNjcgMDAwMDAgbiAKMDAwMDAwMDI2MSAwMDAwMCBuIAp0cmFpbGVyCjw8Ci9TaXplIDYKL1Jvb3Qg
MyAwIFIKL0luZm8gMSAwIFIKL0lEIFsgPDMwMzkzNTMzMzE2NjYzMzg2MTM3MzAzMTYzMzczMDYyMzc2MzM3MzIzMzMwMzAzNjM4MzUzNjMyMzYzODY0NjM+
IDwzMDM5MzUzMzMxNjY2MzM4NjEzNzMwMzE2MzM3MzA2MjM3NjMzNzMyMzMzMDMwMzYzODM1MzYzMjM2Mzg2NDYzPiBdCi9FbmNyeXB0IDUgMCBSCj4+CnN0
YXJ0eHJlZgo0NzYKJSVFT0YK''')
