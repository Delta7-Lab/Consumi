/* Dialog to read a bill from a PDF file: notice, file and errors. The user examines the values in the bill dialog. */
'use strict';

/* If the value is "off", the bill dialog does not show the button. */
const PDF_KEY = 'consumi.pdf';
const pdfOn = () => {
  try {
    return localStorage.getItem(PDF_KEY) !== 'off';
  } catch (e) {
    return true;
  }
};

/* A number for each file. If the user closes the dialog, the app ignores the result. */
let pdfTurn = 0;
const pdfStep = (step) => {
  $('pN').hidden = step !== 'notice';
  $('pW').hidden = step !== 'read';
  $('pE').hidden = step !== 'problem';
  $('pB').hidden = step === 'read';
  $('pS').textContent = step === 'problem' ? T('Select a different PDF file') : T('Select the PDF file');
  if (!$('dP').open) $('dP').showModal();
  $('dP').scrollTop = 0;
};
const pdfProblem = (status) => {
  const [title, text] = {
    empty: [
      T('The pages of this PDF file are only images. The app cannot read the values.'),
      T(
        'If you used BlackoutPDF, make the file again and keep the text selectable. For a scan, write the values by hand.',
      ),
    ],
    unknown: [
      T('The app does not know this bill.'),
      T('Write the values by hand. Find the period, the consumption and the total on the bill.'),
    ],
    many: [
      T('This PDF file contains more than one utility.'),
      T('Write the values by hand, with one bill for each utility.'),
    ],
    password: [
      T('This PDF file has a password. The app cannot open it.'),
      T('Select a file without a password, or write the values by hand.'),
    ],
    damaged: [
      T('The app cannot open this file.'),
      T('Make sure that it is a PDF file. You can also write the values by hand.'),
    ],
    load: [
      T('The app cannot load the PDF reader.'),
      T('Make sure that you have an internet connection. Then select the file again.'),
    ],
  }[status];
  $('pT').textContent = title;
  $('pU').textContent = text;
  $('pL').hidden = status !== 'empty';
  $('pK').hidden = status !== 'unknown';
  $('pV').textContent = PdfReader.suppliers.join(', ');
  pdfStep('problem');
};

/* Below each value, show the text of the PDF that contains it. Without a result, remove the notes. */
const pdfNotes = (r) => {
  const note = (id, v, missing) => {
    $(id).hidden = !r || (!v && !missing);
    $(id).textContent = v?.many
      ? T('The PDF file has different values. Write the correct one.')
      : v
        ? T('In the PDF file: "{0}"', v.s)
        : (missing ?? '');
  };
  const missing = r && T('Not found in the PDF file. Write it.'),
    optional = r && T('Not found in the PDF file. If the bill has it, write it.');
  note('nA', r?.period, missing);
  note('nQ', r?.q, missing);
  note('nF', r?.f, optional);
  note('nC', r?.c, missing);
  note('nX', r?.x, optional);
  note('nE', r?.e);
  $('qh').hidden = !!r;
  $('fI').hidden = $('fO').hidden = !r;
  $('fP').hidden = !!r || !!editing || !pdfOn();
  if (r) $('fT').textContent = T('Examine the values');
};

const readPdf = async (file) => {
  const turn = ++pdfTurn;
  pdfStep('read');
  const r = await PdfReader.read(file);
  // The browser tells the app late that a dialog closed. Thus, also examine the dialog.
  if (turn !== pdfTurn || !$('dP').open) return;
  if (r.status !== 'ok') return pdfProblem(r.status);
  const s = (v) => (v == null ? '' : String(v).replace('.', ',')),
    euros = (v) => s(v?.toFixed(2)),
    f = r.f?.v ?? [];
  // the sequence is the same as in FI
  openF(
    null,
    [
      $('ih').value,
      r.u ?? $('iu').value,
      r.period?.v?.[0] ?? '',
      r.period?.v?.[1] ?? '',
      s(r.q?.v),
      s(f[0]),
      s(f[1]),
      s(f[2]),
      euros(r.c?.v),
      euros(r.x?.v),
      !!r.e,
    ],
    r,
  );
  $('dP').close();
  $('dF').scrollTop = 0;
  $('fT').focus();
};

$('fR').onclick = () => pdfStep('notice');
$('pS').onclick = $('fO').onclick = () => $('pF').click();
$('pF').onchange = () => {
  const file = $('pF').files[0];
  $('pF').value = '';
  if (file) readPdf(file);
};
$('pX').onclick = $('pH').onclick = () => $('dP').close();
$('dP').addEventListener('close', () => pdfTurn++);
$('pO').onchange = () => {
  try {
    if ($('pO').checked) localStorage.removeItem(PDF_KEY);
    else localStorage.setItem(PDF_KEY, 'off');
  } catch (e) {}
};
