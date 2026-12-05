/**
 * ============================================================================
 *  PERFUME MARKET RESEARCH SURVEY — Google Sheets connector (Apps Script)
 * ============================================================================
 *
 *  The survey website sends each finished response here, and this script
 *  writes it as one row in the "Responses" tab of your Google Sheet.
 *  It also builds a "Summary" tab with live counts and percentages.
 *
 *  ONE-TIME SETUP (about 5 minutes — step-by-step guide in README.md)
 *
 *   1. Open the Google Sheet, then Extensions → Apps Script.
 *      (The script saves to the spreadsheet you open it from: no IDs to copy.)
 *   2. Delete everything in the editor, paste this whole file, click Save.
 *   3. In the toolbar pick the function "setup" and click Run.
 *      Google asks for permission: Review permissions → choose your account
 *      → Advanced → Go to (project name) → Allow.
 *      This creates and formats the "Responses" and "Summary" tabs.
 *   4. Click Deploy → New deployment → gear icon → Web app, and set
 *         Execute as:      Me
 *         Who has access:  Anyone
 *      Click Deploy and copy the "Web app" URL (it ends with /exec).
 *   5. Paste that URL into assets/js/config.js (scriptUrl) on the website.
 *
 *  If you edit this code later: Deploy → Manage deployments → pencil icon →
 *  Version: "New version" → Deploy. The URL stays the same.
 */

// Leave this empty: the script writes to the spreadsheet it was opened from
// (Extensions → Apps Script). Only if you created the script on its own at
// script.google.com, put the spreadsheet's ID here: the long code between
// /d/ and /edit in the spreadsheet's address.
const SPREADSHEET_ID = '';
const SHEET_ID_PROPERTY = 'SPREADSHEET_ID'; // where the script remembers its spreadsheet

const RESPONSES_TAB = 'Responses';
const SUMMARY_TAB = 'Summary';
const BRAND_COLOR = '#1f3fc4';
const LETTERS = ['A', 'B', 'C', 'D'];

// Must match assets/js/questions.js on the website (same order, same options).
const QUESTIONS = [
  { id: 'q1', text: 'What is your age group?', options: ['10–12 years', '13–15 years', '16–18 years', '19–20 years'] },
  { id: 'q2', text: 'How often do you use perfume?', options: ['Daily', '3–4 times a week', 'Occasionally', 'Never'] },
  { id: 'q3', text: 'What is your main reason for using perfume?', options: ['To feel fresh', 'To improve confidence', 'To create a good impression', 'For special occasions'] },
  { id: 'q4', text: 'Which type of fragrance do you prefer?', options: ['Floral', 'Fruity', 'Fresh/Citrus', 'Woody/Musky'] },
  { id: 'q5', text: 'On which occasions do you usually wear perfume?', options: ['School/College', 'Outings', 'Parties and celebrations', 'Every day'] },
  { id: 'q6', text: 'How often do you purchase perfumes?', options: ['Every month', 'Every 2–3 months', 'Every 6 months', 'Only when needed'] },
  { id: 'q7', text: 'What is your preferred budget for a perfume?', options: ['Below ₹200', '₹200–₹500', '₹501–₹1,000', 'Above ₹1,000'] },
  { id: 'q8', text: 'Where do you prefer to buy perfumes?', options: ['Online shopping platforms', 'Shopping malls', 'Perfume specialty stores', 'Local shops'] },
  { id: 'q9', text: 'What is the most important factor when buying perfume?', options: ['Fragrance', 'Price', 'Brand', 'Customer reviews'] },
  { id: 'q10', text: 'Who influences your perfume choices the most?', options: ['Friends', 'Family', 'Social media influencers', 'My own preference'] },
  { id: 'q11', text: 'How do you usually discover new perfume brands?', options: ['Social media', 'Friends and family', 'Advertisements', 'Online shopping platforms'] },
  { id: 'q12', text: 'What makes you trust a perfume brand?', options: ['Customer reviews', 'Brand reputation', 'Recommendations', 'Personal experience'] },
  { id: 'q13', text: 'Do celebrity endorsements influence your perfume purchases?', options: ['Definitely', 'Sometimes', 'Rarely', 'Never'] },
  { id: 'q14', text: 'Which type of perfume advertisement attracts you the most?', options: ['Social media advertisements', 'Celebrity advertisements', 'Discount and offer advertisements', 'Product demonstrations and reviews'] },
  { id: 'q15', text: 'What would encourage you to try a new perfume brand?', options: ['Affordable price', 'Attractive packaging', 'Positive reviews', 'Unique fragrances'] },
  { id: 'q16', text: 'How long would you prefer your perfume fragrance to last?', options: ['1–2 hours', '3–4 hours', '5–8 hours', 'More than 8 hours'] },
  { id: 'q17', text: 'Which perfume format do you prefer?', options: ['Spray', 'Roll-on', 'Perfume oil', 'Solid perfume'] },
  { id: 'q18', text: 'How important is perfume packaging to you?', options: ['Very important', 'Somewhat important', 'Slightly important', 'Not important'] },
  { id: 'q19', text: 'Would you prefer perfumes made with natural ingredients?', options: ['Definitely yes', 'Probably yes', 'Not sure', 'No preference'] },
  { id: 'q20', text: 'What might make you stop purchasing a particular perfume?', options: ['High price', 'Short-lasting fragrance', 'Unpleasant smell', 'Poor quality'] },
  { id: 'q21', text: 'Would you like to try a perfume before purchasing it?', options: ['Definitely', 'Probably', 'Not sure', 'No'] },
  { id: 'q22', text: 'Would you purchase a perfume based on someone’s recommendation?', options: ['Definitely', 'Probably', 'Only after trying it', 'No'] },
  { id: 'q23', text: 'What bottle size do you prefer?', options: ['Below 30 ml', '30–50 ml', '51–100 ml', 'Above 100 ml'] },
  { id: 'q24', text: 'Would you be interested in creating a personalized perfume with your preferred fragrance?', options: ['Definitely', 'Probably', 'Maybe', 'No'] },
  { id: 'q25', text: 'Which feature matters most to you when choosing a perfume?', options: ['Long-lasting fragrance', 'Affordable price', 'Pleasant smell', 'Good ingredients'] },
];

const TIMESTAMP_HEADER = 'Timestamp';
const DURATION_HEADER = 'Time taken (seconds)';
const ID_HEADER = 'Response ID';
const QUESTION_HEADERS = QUESTIONS.map((q, i) => 'Q' + (i + 1) + '. ' + q.text);
const HEADERS = [TIMESTAMP_HEADER].concat(QUESTION_HEADERS, [DURATION_HEADER, ID_HEADER]);

/* ------------------------------------------------------------------------- */
/*  Web endpoints                                                            */
/* ------------------------------------------------------------------------- */

/** Receives one survey response from the website and saves it as a row. */
function doPost(e) {
  let lock = null;
  try {
    const body = readBody_(e);

    const id = String(body.id || '').trim();
    if (!/^[A-Za-z0-9_-]{8,64}$/.test(id)) {
      return reply_({ result: 'error', error: 'This response is missing its ID.' });
    }

    const values = {};
    values[TIMESTAMP_HEADER] = new Date();
    const answers = body.answers || {};
    for (let i = 0; i < QUESTIONS.length; i++) {
      const q = QUESTIONS[i];
      const k = LETTERS.indexOf(String(answers[q.id] || '').trim().toUpperCase());
      if (k === -1) {
        return reply_({ result: 'error', error: 'Question ' + (i + 1) + ' was not answered.' });
      }
      values[QUESTION_HEADERS[i]] = q.options[k];
    }
    const raw = body.durationSec;
    const seconds = raw === null || raw === undefined || raw === '' ? NaN : Math.round(Number(raw));
    values[DURATION_HEADER] = isFinite(seconds) && seconds >= 0 ? seconds : '';
    values[ID_HEADER] = id;

    lock = LockService.getScriptLock();
    lock.waitLock(30000); // one writer at a time, so a resent response is never saved twice

    const sheet = getResponsesSheet_();
    const header = readHeader_(sheet);
    if (isSaved_(sheet, header, id)) {
      return reply_({ result: 'success', id: id, duplicate: true });
    }
    sheet.appendRow(header.map((h) => (Object.prototype.hasOwnProperty.call(values, h) ? values[h] : '')));
    SpreadsheetApp.flush();
    return reply_({ result: 'success', id: id });
  } catch (err) {
    console.error('doPost failed: ' + (err && err.stack ? err.stack : err));
    return reply_({ result: 'error', error: 'The survey could not be saved right now.' });
  } finally {
    if (lock) {
      try { lock.releaseLock(); } catch (ignored) { /* nothing to release */ }
    }
  }
}

/** Open the Web app URL in a browser to check that the connection works. */
function doGet() {
  try {
    const sheet = getResponsesSheet_();
    return reply_({
      result: 'success',
      message: 'The perfume survey connector is running.',
      responses: Math.max(sheet.getLastRow() - 1, 0),
    });
  } catch (err) {
    return reply_({ result: 'error', error: String(err) });
  }
}

/* ------------------------------------------------------------------------- */
/*  Run once from the editor                                                 */
/* ------------------------------------------------------------------------- */

/** Creates and formats the Responses and Summary tabs. Safe to run again. */
function setup() {
  const ss = getSpreadsheet_();
  const sheet = getResponsesSheet_();
  readHeader_(sheet);
  styleResponses_(sheet);
  buildSummary_(ss, sheet);
  if (/^Untitled spreadsheet$/i.test(ss.getName())) {
    ss.rename('Perfume Market Research Survey — Responses');
  }
  console.log('Setup complete. "' + RESPONSES_TAB + '" has ' + Math.max(sheet.getLastRow() - 1, 0) +
    ' response(s). Next: Deploy → New deployment → Web app (Execute as: Me, Who has access: Anyone).');
}

/* ------------------------------------------------------------------------- */
/*  Helpers                                                                  */
/* ------------------------------------------------------------------------- */

function readBody_(e) {
  if (!e) return {};
  if (e.postData && e.postData.contents) {
    try {
      const parsed = JSON.parse(e.postData.contents);
      if (parsed && typeof parsed === 'object') return parsed;
    } catch (ignored) { /* not JSON: fall back to form fields below */ }
  }
  const p = e.parameter || {};
  const answers = {};
  QUESTIONS.forEach((q) => { if (p[q.id]) answers[q.id] = p[q.id]; });
  return { id: p.id, durationSec: p.durationSec, answers: answers };
}

function reply_(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}

/**
 * The spreadsheet to write to: SPREADSHEET_ID if filled in, otherwise the spreadsheet this script
 * belongs to. Its ID is remembered in the script properties whenever it is known (running setup
 * from the editor), because the web app may run without an "active" spreadsheet.
 */
function getSpreadsheet_() {
  if (SPREADSHEET_ID) return SpreadsheetApp.openById(SPREADSHEET_ID);
  const props = PropertiesService.getScriptProperties();
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) {
    if (props.getProperty(SHEET_ID_PROPERTY) !== active.getId()) props.setProperty(SHEET_ID_PROPERTY, active.getId());
    return active;
  }
  const savedId = props.getProperty(SHEET_ID_PROPERTY);
  if (savedId) return SpreadsheetApp.openById(savedId);
  throw new Error('No spreadsheet found. Open this script from your Google Sheet (Extensions → Apps Script) and run "setup" once.');
}

/** Returns the Responses tab, creating it (with its header row) if needed. */
function getResponsesSheet_() {
  const ss = getSpreadsheet_();
  let sheet = ss.getSheetByName(RESPONSES_TAB);
  if (!sheet) {
    const sheets = ss.getSheets();
    const onlyBlankSheet = sheets.length === 1 && sheets[0].getLastRow() === 0 && sheets[0].getLastColumn() === 0;
    sheet = onlyBlankSheet ? sheets[0].setName(RESPONSES_TAB) : ss.insertSheet(RESPONSES_TAB, 0);
  }
  if (sheet.getLastRow() === 0) {
    ensureColumns_(sheet, HEADERS.length);
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    styleResponses_(sheet);
  }
  return sheet;
}

/** Reads row 1. Any expected column that is missing gets added at the end, so no answer is lost. */
function readHeader_(sheet) {
  const width = Math.max(sheet.getLastColumn(), 1);
  const header = sheet.getRange(1, 1, 1, width).getValues()[0].map((h) => String(h).trim());
  const missing = HEADERS.filter((h) => header.indexOf(h) === -1);
  if (missing.length) {
    const start = header.length + 1;
    ensureColumns_(sheet, header.length + missing.length);
    sheet.getRange(1, start, 1, missing.length).setValues([missing])
      .setBackground(BRAND_COLOR).setFontColor('#ffffff').setFontWeight('bold').setWrap(true);
    return header.concat(missing);
  }
  return header;
}

function isSaved_(sheet, header, id) {
  const col = header.indexOf(ID_HEADER) + 1;
  const lastRow = sheet.getLastRow();
  if (col < 1 || lastRow < 2) return false;
  return sheet.getRange(2, col, lastRow - 1, 1).createTextFinder(id).matchEntireCell(true).findNext() !== null;
}

function ensureColumns_(sheet, count) {
  const max = sheet.getMaxColumns();
  if (max < count) sheet.insertColumnsAfter(max, count - max);
}

function styleResponses_(sheet) {
  const width = Math.max(sheet.getLastColumn(), HEADERS.length);
  ensureColumns_(sheet, width);
  sheet.getRange(1, 1, 1, width)
    .setBackground(BRAND_COLOR).setFontColor('#ffffff').setFontWeight('bold')
    .setWrap(true).setVerticalAlignment('middle');
  sheet.setFrozenRows(1);
  sheet.setFrozenColumns(1);
  sheet.setRowHeight(1, 76);
  sheet.setColumnWidth(1, 165);
  sheet.setColumnWidths(2, QUESTIONS.length, 200);
  sheet.setColumnWidth(QUESTIONS.length + 2, 130);
  sheet.setColumnWidth(QUESTIONS.length + 3, 290);
  if (sheet.getMaxRows() >= 2) {
    sheet.getRange(2, 1, sheet.getMaxRows() - 1, 1).setNumberFormat('yyyy-mm-dd hh:mm:ss');
  }
  sheet.setTabColor(BRAND_COLOR);
}

function columnLetter_(n) {
  let s = '';
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

/** A "Summary" tab with live counts, shares and in-cell bars for every question. */
function buildSummary_(ss, responses) {
  const header = readHeader_(responses);
  let sh = ss.getSheetByName(SUMMARY_TAB);
  if (!sh) sh = ss.insertSheet(SUMMARY_TAB);
  sh.clear();
  ensureColumns_(sh, 4);

  const src = "'" + RESPONSES_TAB + "'!";
  const tsCol = columnLetter_(header.indexOf(TIMESTAMP_HEADER) + 1);
  const BLOCK = 6; // title row + 4 options + spacer
  const FIRST = 6; // first question block starts on row 6
  const rowsNeeded = FIRST + QUESTIONS.length * BLOCK;
  if (sh.getMaxRows() < rowsNeeded) sh.insertRowsAfter(sh.getMaxRows(), rowsNeeded - sh.getMaxRows());

  sh.getRange('A1').setValue('Perfume Market Research Survey — live summary')
    .setFontSize(18).setFontWeight('bold').setFontColor(BRAND_COLOR);
  sh.getRange('A2').setValue('Counts update automatically as responses arrive. Share = % of all responses.')
    .setFontColor('#5f6b8a');
  sh.getRange('A4:B4').setValues([['Total responses', '=COUNTA(' + src + tsCol + '2:' + tsCol + ')']])
    .setFontWeight('bold').setFontSize(12);
  sh.getRange('B4').setHorizontalAlignment('left');

  const values = [];
  QUESTIONS.forEach((q, i) => {
    const col = columnLetter_(header.indexOf(QUESTION_HEADERS[i]) + 1);
    const top = FIRST + i * BLOCK;
    values.push([QUESTION_HEADERS[i], 'Responses', 'Share', '']);
    q.options.forEach((opt, k) => {
      const r = top + 1 + k;
      values.push([
        opt,
        '=COUNTIF(' + src + col + '$2:' + col + ',$A' + r + ')',
        '=IF($B$4=0,0,B' + r + '/$B$4)',
        '=SPARKLINE(C' + r + ',{"charttype","bar";"max",1;"color1","' + BRAND_COLOR + '"})',
      ]);
    });
    values.push(['', '', '', '']);
  });
  sh.getRange(FIRST, 1, values.length, 4).setValues(values);

  QUESTIONS.forEach((q, i) => {
    const top = FIRST + i * BLOCK;
    sh.getRange(top, 1, 1, 4).setBackground('#fff1f4').setFontWeight('bold').setFontColor('#0f1f6b');
    sh.getRange(top + 1, 3, 4, 1).setNumberFormat('0%');
  });
  sh.setColumnWidth(1, 430);
  sh.setColumnWidth(2, 100);
  sh.setColumnWidth(3, 80);
  sh.setColumnWidth(4, 240);
  sh.setFrozenRows(4);
  sh.setTabColor('#ff5f8f');
}
