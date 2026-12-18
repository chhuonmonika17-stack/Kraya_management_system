// Turns a report { title, subtitle, columns, rows, groupBy, sheets? } into an Excel or PDF file.

const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');
const { todayISO } = require('./query');

const SCHOOL_NAME = process.env.SCHOOL_NAME || 'Students Management System';
const BRAND = '#4f46e5';

// ---------- Excel ----------

function addSheet(workbook, { name, columns, rows }) {
  const sheet = workbook.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 1 }] });
  sheet.columns = columns.map((c) => ({ header: c.label, key: c.key, width: c.excelWidth || 14 }));
  sheet.addRows(rows);
  const header = sheet.getRow(1);
  header.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${BRAND.slice(1)}` } };
  });
  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: columns.length } };
}

function toExcel(report) {
  const workbook = new ExcelJS.Workbook();
  addSheet(workbook, { name: report.title, columns: report.columns, rows: report.rows });
  (report.sheets || []).forEach((sheet) => addSheet(workbook, sheet));
  return workbook.xlsx.writeBuffer();
}

// ---------- PDF ----------

// PDF's built-in fonts have no Khmer letters, so Khmer text is drawn with Battambang.
const KHMER_FONT = {
  regular: require.resolve('@fontsource/battambang/files/battambang-khmer-400-normal.woff'),
  bold: require.resolve('@fontsource/battambang/files/battambang-khmer-700-normal.woff'),
};
const KHMER_RUNS = /[\u1780-\u17FF\u19E0-\u19FF\u200B-\u200D]+|[^\u1780-\u17FF\u19E0-\u19FF\u200B-\u200D]+/g;
const isKhmer = (text) => /[\u1780-\u17FF\u19E0-\u19FF]/.test(text);

/** Draws one line of mixed Latin/Khmer text on the baseline `y`, shortened with … to fit `width`. */
function drawLine(doc, value, x, y, width, { bold = false, align = 'left' } = {}) {
  const setFont = (run) => {
    if (isKhmer(run)) doc.font(bold ? 'khmer-bold' : 'khmer');
    else doc.font(bold ? 'Helvetica-Bold' : 'Helvetica');
  };
  const measure = (text) =>
    (text.match(KHMER_RUNS) || []).reduce((sum, run) => {
      setFont(run);
      return sum + doc.widthOfString(run);
    }, 0);

  let text = value === null || value === undefined ? '–' : String(value);
  if (measure(text) > width) {
    while (text && measure(`${text}…`) > width) text = text.slice(0, -1);
    text += '…';
  }

  let cursor = align === 'center' ? x + (width - measure(text)) / 2 : x;
  (text.match(KHMER_RUNS) || []).forEach((run) => {
    setFont(run);
    doc.text(run, cursor, y, { lineBreak: false, baseline: 'alphabetic' });
    cursor += doc.widthOfString(run);
  });
}

function toPdf({ title, subtitle, columns, rows, groupBy }) {
  const doc = new PDFDocument({ size: 'A4', margin: 40, bufferPages: true, info: { Title: title } });
  const chunks = [];
  const finished = new Promise((resolve, reject) => {
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });
  doc.registerFont('khmer', KHMER_FONT.regular);
  doc.registerFont('khmer-bold', KHMER_FONT.bold);

  const left = 40;
  const total = doc.page.width - left * 2;
  const bottom = doc.page.height - 50;
  const rowHeight = 22;
  const shown = columns.filter((c) => c.pdfWidth);
  const unit = total / shown.reduce((sum, c) => sum + c.pdfWidth, 0);

  const drawRow = (cells, y, { header = false, shade = false } = {}) => {
    if (header || shade) doc.rect(left, y, total, rowHeight).fill(header ? BRAND : '#f4f5fb');
    doc.fontSize(9.5).fillColor(header ? '#ffffff' : '#111827');
    let x = left;
    shown.forEach((c, i) => {
      const width = c.pdfWidth * unit;
      drawLine(doc, cells[i], x + 6, y + 15, width - 12, { bold: header, align: c.center ? 'center' : 'left' });
      x += width;
    });
  };
  /** Group name + table header; returns the y where the first row goes. */
  const drawHeading = (name, y) => {
    doc.fillColor('#111827').fontSize(11.5);
    drawLine(doc, name, left, y + 18, total, { bold: true });
    drawRow(shown.map((c) => c.label), y + 28, { header: true });
    return y + 28 + rowHeight;
  };

  doc.fillColor(BRAND).fontSize(17);
  drawLine(doc, SCHOOL_NAME, left, 56, total, { bold: true });
  doc.fillColor('#111827').fontSize(13);
  drawLine(doc, title, left, 78, total, { bold: true });
  doc.fillColor('#6b7280').fontSize(10);
  drawLine(doc, subtitle, left, 95, total);

  let y = 112;
  let group = null;
  let index = 0;
  if (!rows.length) {
    doc.fillColor('#111827').fontSize(11);
    drawLine(doc, 'No students to show.', left, y + 14, total);
  }
  rows.forEach((row) => {
    const name = groupBy(row);
    const newGroup = name !== group;
    if (newGroup && group !== null) y += 10;
    // A new heading must fit together with at least one row.
    const pageFull = y + (newGroup ? 28 + rowHeight * 2 : rowHeight) > bottom;
    if (pageFull) {
      doc.addPage();
      y = 30;
    }
    if (newGroup || pageFull) y = drawHeading(newGroup ? name : `${name} (continued)`, y);
    if (newGroup) index = 0;
    group = name;
    drawRow(shown.map((c) => row[c.key]), y, { shade: index % 2 === 1 });
    y += rowHeight;
    index += 1;
  });

  const { count } = doc.bufferedPageRange();
  for (let page = 0; page < count; page += 1) {
    doc.switchToPage(page);
    doc.fillColor('#6b7280').fontSize(8.5);
    drawLine(doc, `Generated on ${todayISO()}  ·  Page ${page + 1} of ${count}`, left, doc.page.height - 24, total);
  }
  doc.end();
  return finished;
}

module.exports = { toExcel, toPdf };
