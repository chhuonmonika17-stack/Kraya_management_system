// Attendance and grade exports (Excel / PDF) for admins and teachers.
// Pass teacherId to limit the data to what that teacher teaches; admins pass none.

const pool = require('../config/db');
const ApiError = require('../utils/ApiError');
const { todayISO, daysAgoISO, percent } = require('../utils/query');
const { toExcel, toPdf } = require('../utils/exportFiles');
const { assertTeacherOfClass } = require('./access.service');

// PDFs are built in memory and are unreadable when huge; Excel handles the whole school.
const MAX_PDF_ROWS = 3000;

const STUDENT_COLUMNS = [
  { key: 'student_code', label: 'Code', excelWidth: 12, pdfWidth: 70 },
  { key: 'name', label: 'Student', excelWidth: 26, pdfWidth: 160 },
  { key: 'class_name', label: 'Class', excelWidth: 18 },
];

async function attendanceReport({ teacherId, class_id: classId, from, to }) {
  const conditions = ['s.class_id IS NOT NULL'];
  const params = [from, to];
  if (classId) {
    conditions.push('s.class_id = ?');
    params.push(classId);
  }
  if (teacherId) {
    conditions.push('s.class_id IN (SELECT class_id FROM class_subjects WHERE teacher_id = ?)');
    params.push(teacherId);
  }

  const [students] = await pool.query(
    `SELECT s.id, s.student_code, CONCAT(s.first_name, ' ', s.last_name) AS name,
            CONCAT(c.name, ' (', c.academic_year, ')') AS class_name,
            COUNT(a.id) AS total, COALESCE(SUM(a.status = 'present'), 0) AS present,
            COALESCE(SUM(a.status = 'late'), 0) AS late, COALESCE(SUM(a.status = 'absent'), 0) AS absent
       FROM students s
       JOIN classes c ON c.id = s.class_id
       LEFT JOIN attendance a ON a.student_id = s.id AND a.class_id = s.class_id AND a.date BETWEEN ? AND ?
      WHERE ${conditions.join(' AND ')}
      GROUP BY s.id, c.id
      ORDER BY c.academic_year DESC, c.name, c.id, s.first_name, s.last_name, s.id`,
    params,
  );

  return {
    title: 'Attendance',
    subtitle: `${from} to ${to}`,
    groupBy: (row) => row.class_name,
    columns: [
      ...STUDENT_COLUMNS,
      { key: 'present', label: 'Present', pdfWidth: 60, center: true },
      { key: 'late', label: 'Late', pdfWidth: 50, center: true },
      { key: 'absent', label: 'Absent', pdfWidth: 55, center: true },
      { key: 'total', label: 'Days', pdfWidth: 50, center: true },
      { key: 'rate', label: 'Rate (%)', pdfWidth: 60, center: true },
    ],
    rows: students.map((s) => ({ ...s, rate: s.total ? percent(s.present + s.late, s.total) : null })),
  };
}

/** Extra Excel sheet for one class: a P / L / A register with one column per day. */
async function dailyRegister(students, { class_id: classId, from, to }) {
  const [marks] = await pool.query(
    'SELECT student_id, date, status FROM attendance WHERE class_id = ? AND date BETWEEN ? AND ? ORDER BY date',
    [classId, from, to],
  );
  const dates = [...new Set(marks.map((m) => m.date))];
  const byStudent = new Map(students.map((s) => [s.id, { student_code: s.student_code, name: s.name }]));
  marks.forEach((m) => {
    const row = byStudent.get(m.student_id);
    if (row) row[m.date] = m.status[0].toUpperCase();
  });
  return {
    name: 'Daily (P, L, A)',
    columns: [...STUDENT_COLUMNS.slice(0, 2), ...dates.map((date) => ({ key: date, label: date, excelWidth: 12 }))],
    rows: [...byStudent.values()],
  };
}

async function gradesReport({ teacherId, class_id: classId }) {
  const conditions = [];
  const params = [];
  if (classId) {
    conditions.push('s.class_id = ?');
    params.push(classId);
  }
  if (teacherId) {
    conditions.push('cs.teacher_id = ?');
    params.push(teacherId);
  }

  const score = (type) => `MAX(CASE WHEN g.exam_type = '${type}' THEN g.score END) AS ${type}`;
  const [rows] = await pool.query(
    `SELECT s.student_code, CONCAT(s.first_name, ' ', s.last_name) AS name,
            CONCAT(c.name, ' (', c.academic_year, ')') AS class_name, sub.name AS subject,
            ${['quiz', 'assignment', 'midterm', 'final'].map(score).join(', ')},
            ROUND(AVG(g.score), 2) AS average
       FROM students s
       JOIN classes c ON c.id = s.class_id
       JOIN class_subjects cs ON cs.class_id = s.class_id
       JOIN subjects sub ON sub.id = cs.subject_id
       LEFT JOIN grades g ON g.student_id = s.id AND g.class_subject_id = cs.id
      ${conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''}
      GROUP BY s.id, cs.id
      ORDER BY c.academic_year DESC, c.name, c.id, sub.name, cs.id, s.first_name, s.last_name, s.id`,
    params,
  );

  const exam = (key, label, pdfWidth = 62) => ({ key, label, pdfWidth, center: true });
  return {
    title: 'Grades',
    subtitle: 'All scores are out of 100',
    groupBy: (row) => `${row.class_name} – ${row.subject}`,
    columns: [
      ...STUDENT_COLUMNS,
      { key: 'subject', label: 'Subject', excelWidth: 22 },
      exam('quiz', 'Quiz'),
      exam('assignment', 'Assignment', 78),
      exam('midterm', 'Midterm'),
      exam('final', 'Final'),
      exam('average', 'Average'),
    ],
    rows,
  };
}

/** Returns { contentType, filename, buffer }. */
async function exportReport(kind, query, teacherId = null) {
  const filters = { ...query, teacherId, from: query.from || daysAgoISO(29), to: query.to || todayISO() };
  if (filters.from > filters.to) throw new ApiError(400, 'The start date must be before the end date');
  if (teacherId && filters.class_id) await assertTeacherOfClass(teacherId, filters.class_id);

  const report = kind === 'attendance' ? await attendanceReport(filters) : await gradesReport(filters);
  const filename = `${kind}-${todayISO()}.${query.format}`;

  if (query.format === 'pdf') {
    if (report.rows.length > MAX_PDF_ROWS) {
      throw new ApiError(400, 'That is too much for one PDF. Choose one class, or export to Excel.');
    }
    return { contentType: 'application/pdf', filename, buffer: await toPdf(report) };
  }

  if (kind === 'attendance' && filters.class_id) report.sheets = [await dailyRegister(report.rows, filters)];
  return {
    contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    filename,
    buffer: await toExcel(report),
  };
}

module.exports = { exportReport };
