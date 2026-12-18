// Dashboards and reports. Every chart is returned as { labels, datasets } for vue-chartjs.

const pool = require('../config/db');
const { todayISO, daysAgoISO, percent, chartData } = require('../utils/query');
const { getStudentAttendance } = require('./attendance.service');
const { getStudentGrades } = require('./grade.service');
const { getMySubjects } = require('./student.service');
const { unreadCount } = require('./notification.service');

// ---------- shared report queries ----------

/**
 * Attendance rate per class between two dates.
 * filter.teacherId limits it to classes that teacher teaches; filter.classId to one class.
 */
async function attendanceByClass({ from, to, teacherId, classId }) {
  const conditions = ['a.date BETWEEN ? AND ?'];
  const params = [from, to];
  if (classId) {
    conditions.push('a.class_id = ?');
    params.push(classId);
  }
  if (teacherId) {
    conditions.push('a.class_id IN (SELECT class_id FROM class_subjects WHERE teacher_id = ?)');
    params.push(teacherId);
  }

  const [rows] = await pool.query(
    `SELECT c.id AS class_id, c.name AS class_name, COUNT(*) AS total,
            SUM(a.status = 'present') AS present, SUM(a.status = 'late') AS late,
            SUM(a.status = 'absent') AS absent
       FROM attendance a JOIN classes c ON c.id = a.class_id
      WHERE ${conditions.join(' AND ')}
      GROUP BY c.id, c.name
      ORDER BY c.name`,
    params,
  );

  const items = rows.map((r) => ({ ...r, rate: percent(r.present + r.late, r.total) }));
  return {
    items,
    chart: chartData(
      items.map((i) => i.class_name),
      [{ label: 'Attendance rate (%)', data: items.map((i) => i.rate) }],
    ),
  };
}

/**
 * Grade averages. Admin: grouped by subject (optionally one class).
 * Teacher: grouped by each class-subject they teach, so the same subject in two classes stays separate.
 */
async function gradeAverages({ teacherId, classId }) {
  const conditions = [];
  const params = [];
  if (classId) {
    conditions.push('cs.class_id = ?');
    params.push(classId);
  }
  if (teacherId) {
    conditions.push('cs.teacher_id = ?');
    params.push(teacherId);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const groupByClassSubject = Boolean(teacherId);
  const [rows] = await pool.query(
    `SELECT ${groupByClassSubject ? "CONCAT(s.name, ' (', c.name, ')')" : 's.name'} AS label,
            ROUND(AVG(g.score), 2) AS average, MIN(g.score) AS min, MAX(g.score) AS max,
            COUNT(*) AS count,
            ROUND(100 * SUM(g.score >= 50) / COUNT(*), 1) AS pass_rate
       FROM grades g
       JOIN class_subjects cs ON cs.id = g.class_subject_id
       JOIN subjects s ON s.id = cs.subject_id
       JOIN classes c ON c.id = cs.class_id
      ${where}
      GROUP BY ${groupByClassSubject ? 'cs.id, s.name, c.name' : 's.id, s.name'}
      ORDER BY label`,
    params,
  );

  return {
    items: rows,
    chart: chartData(
      rows.map((r) => r.label),
      [{ label: 'Average score', data: rows.map((r) => r.average) }],
    ),
  };
}

async function attendanceTrend({ days = 14, teacherId } = {}) {
  const params = [daysAgoISO(days - 1)];
  let extra = '';
  if (teacherId) {
    extra = 'AND class_id IN (SELECT class_id FROM class_subjects WHERE teacher_id = ?)';
    params.push(teacherId);
  }
  const [rows] = await pool.query(
    `SELECT date, COUNT(*) AS total, SUM(status <> 'absent') AS attended
       FROM attendance WHERE date >= ? ${extra}
      GROUP BY date ORDER BY date`,
    params,
  );
  return chartData(
    rows.map((r) => r.date),
    [{ label: 'Attendance rate (%)', data: rows.map((r) => percent(r.attended, r.total)) }],
  );
}

function reportRange(query) {
  return { from: query.from || daysAgoISO(29), to: query.to || todayISO() };
}

// ---------- dashboards ----------

async function adminDashboard() {
  const today = todayISO();
  const [[counts]] = await pool.query(
    `SELECT (SELECT COUNT(*) FROM students) AS students,
            (SELECT COUNT(*) FROM teachers) AS teachers,
            (SELECT COUNT(*) FROM classes) AS classes,
            (SELECT COUNT(*) FROM subjects) AS subjects`,
  );
  const [[todayAttendance]] = await pool.query(
    `SELECT COUNT(*) AS total, COALESCE(SUM(status = 'present'), 0) AS present,
            COALESCE(SUM(status = 'late'), 0) AS late, COALESCE(SUM(status = 'absent'), 0) AS absent
       FROM attendance WHERE date = ?`,
    [today],
  );
  const [announcements] = await pool.query(
    'SELECT id, title, target_role, created_at FROM announcements ORDER BY created_at DESC, id DESC LIMIT 5',
  );

  return {
    stats: {
      ...counts,
      attendance_today: percent(todayAttendance.present + todayAttendance.late, todayAttendance.total),
    },
    today_attendance: todayAttendance,
    attendance_trend: await attendanceTrend({ days: 14 }),
    grade_averages: (await gradeAverages({})).chart,
    recent_announcements: announcements,
  };
}

async function teacherDashboard(teacherId) {
  const today = todayISO();
  const [[counts]] = await pool.query(
    `SELECT COUNT(DISTINCT cs.class_id) AS classes, COUNT(*) AS class_subjects,
            (SELECT COUNT(*) FROM students st
              WHERE st.class_id IN (SELECT class_id FROM class_subjects WHERE teacher_id = ?)) AS students
       FROM class_subjects cs WHERE cs.teacher_id = ?`,
    [teacherId, teacherId],
  );
  const [todayStatus] = await pool.query(
    `SELECT c.id AS class_id, c.name AS class_name,
            (SELECT COUNT(*) FROM students st WHERE st.class_id = c.id) AS student_count,
            (SELECT COUNT(*) FROM attendance a WHERE a.class_id = c.id AND a.date = ?) AS marked
       FROM classes c
      WHERE c.id IN (SELECT class_id FROM class_subjects WHERE teacher_id = ?)
      ORDER BY c.name`,
    [today, teacherId],
  );

  return {
    stats: {
      ...counts,
      attendance_done_today: todayStatus.filter((c) => c.marked > 0 && c.marked >= c.student_count).length,
    },
    today_attendance: todayStatus,
    attendance_trend: await attendanceTrend({ days: 14, teacherId }),
    grade_averages: (await gradeAverages({ teacherId })).chart,
  };
}

async function studentDashboard(user) {
  const [grades, attendance, subjects, unread] = await Promise.all([
    getStudentGrades(user.studentId),
    getStudentAttendance(user.studentId),
    getMySubjects(user.classId),
    unreadCount(user.id),
  ]);

  return {
    stats: {
      overall_average: grades.overall_average,
      attendance_percentage: attendance.summary.percentage,
      subjects: subjects.length,
      unread_notifications: unread,
    },
    grade_chart: chartData(
      grades.subjects.map((s) => s.name),
      [{ label: 'Average score', data: grades.subjects.map((s) => s.average) }],
    ),
    attendance_chart: chartData(
      ['Present', 'Late', 'Absent'],
      [
        {
          label: 'Days',
          data: [attendance.summary.present, attendance.summary.late, attendance.summary.absent],
        },
      ],
    ),
    recent_attendance: attendance.history.slice(0, 5),
  };
}

// ---------- reports ----------

async function adminReports(query) {
  const range = reportRange(query);
  return {
    range,
    attendance_by_class: await attendanceByClass({ ...range, classId: query.class_id }),
    grade_averages: await gradeAverages({ classId: query.class_id }),
  };
}

async function teacherReports(teacherId, query) {
  const range = reportRange(query);
  return {
    range,
    attendance_by_class: await attendanceByClass({ ...range, teacherId, classId: query.class_id }),
    grade_averages: await gradeAverages({ teacherId, classId: query.class_id }),
  };
}

module.exports = { adminDashboard, teacherDashboard, studentDashboard, adminReports, teacherReports };
