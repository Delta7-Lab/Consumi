/* Dialog to read bills from PDF files: notice, files and errors. One bill goes to the bill dialog, more bills go to the list in pdf-list.js. */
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

/* A number for each selection. If the user closes the dialog, the app ignores the result. */
let pdfTurn = 0;
const pdfStep = (step) => {
  $('pN').hidden = step !== 'notice';
  $('pW').hidden = step !== 'read';
  $('pE').hidden = step !== 'problem';
  $('pB').hidden = step === 'read';
  $('pS').textContent = step === 'problem' ? T('Select a different PDF file') : T('Select the PDF files');
  if (!$('dP').open) $('dP').showModal();
  $('dP').scrollTop = 0;
};
/* Title and instruction for each status of PdfReader.read(). */
const pdfText = (status) =>
  ({
    empty: [
      T('The pages of this PDF file are only images. The app cannot read the values.'),
      T(
        'Open the file in BlackoutPDF. Keep the text selectable and make the file again. BlackoutPDF can also read the text of a scan.',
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
  })[status];
const pdfProblem = (status) => {
  const [title, text] = pdfText(status);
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
  note('nX', r?.x, r?.other == null ? optional : null);
  if (r?.period?.sameDay)
    $('nA').textContent = T(
      'In the PDF file: "{0}". The last day is also the first day of the next bill. Thus, the app does not include it.',
      r.period.s,
    );
  if (r?.f?.readings) $('nF').textContent = T('From the readings in the PDF file: {0}', r.f.s);
  $('nO').hidden = !r?.other;
  $('nO').textContent = r?.other
    ? T('This total does not include {0} of other items, for example the license fee.', eu(r.other))
    : '';
  note('nE', r?.e);
  $('qh').hidden = !!r;
  $('fI').hidden = $('fO').hidden = !r;
  $('fP').hidden = !!r || !!editing || !pdfOn();
  $('fK').hidden = !fromList;
  const gaps = fromList ? missingValues(fromList) : [];
  $('fM').hidden = !gaps.length;
  $('fM').textContent = gaps.join(' ');
  if (!r) return;
  $('fT').textContent = gaps.length ? T('Complete the bill') : T('Examine the values');
  $('fI').textContent = fromList
    ? T(
        'The app read these values from the file "{0}". Compare them with the bill. If a value is missing or not correct, write it.',
        fromList.file,
      )
    : T(
        'The app read these values from the PDF file. Compare them with the bill. If a value is not correct, change it.',
      );
  $('fO').hidden = !!fromList;
};

/* The values of a result, as text for the fields of the bill dialog. The sequence is the same as in FI. */
const pdfValues = (r, h) => {
  const s = (v) => (v == null ? '' : String(v).replace('.', ',')),
    euros = (v) => s(v?.toFixed(2)),
    f = r.f?.v ?? [];
  return [
    h,
    r.u ?? '',
    r.period?.v?.[0] ?? '',
    r.period?.v?.[1] ?? '',
    s(r.q?.v),
    s(f[0]),
    s(f[1]),
    s(f[2]),
    euros(r.c?.v),
    euros(r.x?.v),
    !!r.e,
  ];
};
/* Open the bill dialog with the values of a PDF file. */
const showPdfBill = (r, v, item) => {
  openF(null, v[1] ? v : v.with(1, $('iu').value || S.u), r, item);
  $('dF').scrollTop = 0;
  $('fT').focus();
};

/* Read the files one after the other. If one file has a problem, continue with the next one. */
const readPdfs = async (files) => {
  const turn = ++pdfTurn,
    found = [],
    problems = [];
  pdfStep('read');
  for (const [i, file] of files.entries()) {
    $('pW').textContent =
      files.length > 1
        ? T('The app reads file {0} of {1}.', i + 1, files.length)
        : T('The app reads the file.');
    const r = await PdfReader.read(file);
    // The browser tells the app late that a dialog closed. Thus, also examine the dialog.
    if (turn !== pdfTurn || !$('dP').open) return;
    // Without PDF.js, the app cannot read the other files.
    if (r.status === 'load') return pdfProblem(r.status);
    if (r.status === 'ok') found.push(...r.bills.map((b) => ({ r: b, file: file.name })));
    else problems.push({ file: file.name, status: r.status });
  }
  if (files.length === 1 && problems.length) return pdfProblem(problems[0].status);
  if (files.length === 1 && found.length === 1) {
    showPdfBill(found[0].r, pdfValues(found[0].r, $('ih').value));
    $('dP').close();
  } else {
    $('dF').close();
    $('dP').close();
    openList(found, problems, files.length, $('ih').value);
  }
};

$('fR').onclick = () => pdfStep('notice');
$('pS').onclick = $('fO').onclick = () => $('pF').click();
$('pF').onchange = () => {
  const files = [...$('pF').files];
  $('pF').value = '';
  if (files.length) readPdfs(files);
};
$('pX').onclick = $('pH').onclick = () => $('dP').close();
$('dP').addEventListener('close', () => pdfTurn++);
$('pO').onchange = () => {
  try {
    if ($('pO').checked) localStorage.removeItem(PDF_KEY);
    else localStorage.setItem(PDF_KEY, 'off');
  } catch (e) {}
};
