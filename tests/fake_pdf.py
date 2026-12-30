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

ELCA_WATER = pdf(
    [(40, 50, 16, 'Elca'), *PERSON, (40, 180, 11, 'Servizio acqua'), (40, 200, 10, 'Periodo dal 01.07.2026 al 31.10.2026'),
     (40, 220, 10, 'Consumo'), (200, 220, 10, '38,5 m³'), (40, 240, 10, 'Totale fattura'), (200, 240, 10, '92,40 €')])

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
