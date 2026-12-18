const PDFDocument = require('pdfkit');
const { getMyProfile } = require('./student.service');
const { getStudentGrades } = require('./grade.service');
const { getStudentAttendance } = require('./attendance.service');
const { todayISO } = require('../utils/query');

const SCHOOL_NAME = process.env.SCHOOL_NAME || 'Students Management System';
const COLUMNS = [
  { key: 'name', label: 'Subject', width: 170 },
  { key: 'quiz', label: 'Quiz', width: 60 },
  { key: 'assignment', label: 'Assignment', width: 70 },
  { key: 'midterm', label: 'Midterm', width: 60 },
  { key: 'final', label: 'Final', width: 60 },
  { key: 'average', label: 'Average', width: 75 },
];

const fmt = (value) => (value === null || value === undefined ? '–' : Number(value).toFixed(2));

/** Streams a PDF report card for the given (logged-in) student into `res`. */
async function streamReportCard(studentId, res) {
  const [profile, grades, attendance] = await Promise.all([
    getMyProfile(studentId),
    getStudentGrades(studentId),
    getStudentAttendance(studentId),
  ]);

  const doc = new PDFDocument({ size: 'A4', margin: 50 });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="report-card-${profile.student_code}.pdf"`);
  doc.pipe(res);

  // Header
  doc.fillColor('#1f3a5f').fontSize(20).font('Helvetica-Bold').text(SCHOOL_NAME, { align: 'center' });
  doc.moveDown(0.2).fillColor('#555').fontSize(13).font('Helvetica').text('Student Report Card', { align: 'center' });
  doc.moveDown(0.5).strokeColor('#1f3a5f').lineWidth(1.5).moveTo(50, doc.y).lineTo(545, doc.y).stroke();
  doc.moveDown(1);

  // Student info
  const info = [
    ['Name', `${profile.first_name} ${profile.last_name}`],
    ['Student code', profile.student_code],
    ['Class', profile.class_name ? `${profile.class_name} (${profile.academic_year})` : 'Not assigned'],
    ['Email', profile.email],
  ];
  doc.fillColor('#000').fontSize(11);
  info.forEach(([label, value]) => {
    doc.font('Helvetica-Bold').text(`${label}: `, { continued: true }).font('Helvetica').text(value || '–');
  });
  doc.moveDown(1);

  // Grades table
  doc.font('Helvetica-Bold').fontSize(13).fillColor('#1f3a5f').text('Grades');
  doc.moveDown(0.4);

  const startX = 50;
  let y = doc.y;
  const rowHeight = 22;

  const drawRow = (cells, { header = false, shade = false } = {}) => {
    if (y + rowHeight > doc.page.height - 80) {
      doc.addPage();
      y = 50;
    }
    if (header || shade) {
      doc.rect(startX, y, 495, rowHeight).fill(header ? '#1f3a5f' : '#f2f5f9');
    }
    let x = startX;
    doc.font(header ? 'Helvetica-Bold' : 'Helvetica').fontSize(10).fillColor(header ? '#fff' : '#000');
    COLUMNS.forEach((col, i) => {
      doc.text(String(cells[i]), x + 6, y + 6, { width: col.width - 12, align: i === 0 ? 'left' : 'center' });
      x += col.width;
    });
    y += rowHeight;
  };

  drawRow(
    COLUMNS.map((c) => c.label),
    { header: true },
  );
  if (grades.subjects.length === 0) {
    drawRow(['No grades recorded yet', '', '', '', '', '']);
  }
  grades.subjects.forEach((s, index) => {
    drawRow(
      [s.name, fmt(s.grades.quiz), fmt(s.grades.assignment), fmt(s.grades.midterm), fmt(s.grades.final), fmt(s.average)],
      { shade: index % 2 === 1 },
    );
  });

  doc.y = y + 12;
  doc.x = startX;
  doc.font('Helvetica-Bold').fontSize(11).fillColor('#000')
    .text(`Overall average: ${fmt(grades.overall_average)} / 100`);
  doc.moveDown(1);

  // Attendance
  const a = attendance.summary;
  doc.font('Helvetica-Bold').fontSize(13).fillColor('#1f3a5f').text('Attendance');
  doc.moveDown(0.3).font('Helvetica').fontSize(11).fillColor('#000');
  doc.text(`Attendance rate: ${a.percentage}%`);
  doc.text(`Present: ${a.present}    Late: ${a.late}    Absent: ${a.absent}    Total days recorded: ${a.total}`);

  // Footer
  doc.moveDown(2).fontSize(9).fillColor('#777').text(`Generated on ${todayISO()}`, { align: 'right' });

  doc.end();
}

module.exports = { streamReportCard };
