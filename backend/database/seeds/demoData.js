// Fills the database with realistic demo data.
// Usage: npm run seed:demo
//
// Creates: 1 admin, 3 teachers, 3 classes, 5 subjects, 30 students,
// two weeks of attendance (weekdays, not today) and grades for every class subject.
// All demo accounts use the password below. It refuses to run twice.

const pool = require('../../src/config/db');
const { isProduction } = require('../../src/config/env');
const { hashPassword } = require('../../src/utils/password');
const { todayISO } = require('../../src/utils/query');

const DEMO_PASSWORD = 'Demo@1234';
const ACADEMIC_YEAR = '2026-2027';

// Small deterministic random generator so every run produces the same data.
let seed = 20261127;
function random() {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
}
const pick = (list) => list[Math.floor(random() * list.length)];

const TEACHERS = [
  { email: 'teacher@demo.com', first: 'Sokha', last: 'Chan', gender: 'female', phone: '012 345 678' },
  { email: 'emily.carter@demo.com', first: 'Emily', last: 'Carter', gender: 'female', phone: '015 222 333' },
  { email: 'dara.kim@demo.com', first: 'Dara', last: 'Kim', gender: 'male', phone: '017 888 999' },
];

const CLASSES = ['Grade 10 - A', 'Grade 10 - B', 'Grade 11 - A'];

const SUBJECTS = [
  { code: 'MATH101', name: 'Mathematics', teacher: 0 },
  { code: 'PHY101', name: 'Physics', teacher: 0 },
  { code: 'ENG101', name: 'English', teacher: 1 },
  { code: 'HIS101', name: 'History', teacher: 1 },
  { code: 'KHM101', name: 'Khmer Literature', teacher: 2 },
];

const STUDENT_NAMES = [
  ['Sophea', 'Meas', 'female'], ['Dara', 'Sok', 'male'], ['Liam', 'Johnson', 'male'],
  ['Sreymom', 'Chea', 'female'], ['Vannak', 'Heng', 'male'], ['Olivia', 'Brown', 'female'],
  ['Pisey', 'Ly', 'female'], ['Rithy', 'Ouk', 'male'], ['Noah', 'Williams', 'male'],
  ['Chanthy', 'Keo', 'female'], ['Bopha', 'Prak', 'female'], ['Visal', 'Nhem', 'male'],
  ['Emma', 'Davis', 'female'], ['Sovann', 'Tep', 'male'], ['Kanha', 'Lim', 'female'],
  ['Lucas', 'Miller', 'male'], ['Malis', 'Seng', 'female'], ['Piseth', 'Chhay', 'male'],
  ['Ava', 'Wilson', 'female'], ['Rotha', 'Yim', 'male'], ['Sreyneang', 'Mao', 'female'],
  ['Kosal', 'Phan', 'male'], ['Mia', 'Taylor', 'female'], ['Sambath', 'Hong', 'male'],
  ['Leakena', 'Pov', 'female'], ['Ethan', 'Moore', 'male'], ['Monyrath', 'Sar', 'male'],
  ['Thida', 'Kong', 'female'], ['James', 'Anderson', 'male'], ['Sokunthea', 'Vong', 'female'],
];

/** Weekdays in the last `days` days, not including today (so "today" is left for the teacher). */
function pastSchoolDays(days) {
  const dates = [];
  for (let i = days; i >= 1; i -= 1) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    if (d.getDay() !== 0 && d.getDay() !== 6) dates.push(todayISO(d));
  }
  return dates;
}

async function insertUser(conn, email, role, passwordHash) {
  const [result] = await conn.query(
    'INSERT INTO users (email, password_hash, role, must_change_password) VALUES (?, ?, ?, FALSE)',
    [email, passwordHash, role],
  );
  return result.insertId;
}

async function main() {
  if (isProduction) throw new Error('Demo accounts have a public password. Not allowed with NODE_ENV=production.');
  const [[existing]] = await pool.query("SELECT id FROM users WHERE email = 'admin@demo.com'");
  if (existing) {
    throw new Error('Demo data already exists (admin@demo.com found). Nothing was changed.');
  }

  const passwordHash = await hashPassword(DEMO_PASSWORD);

  const summary = await pool.withTransaction(async (conn) => {
    const adminUserId = await insertUser(conn, 'admin@demo.com', 'admin', passwordHash);

    // Teachers
    const teachers = [];
    for (const t of TEACHERS) {
      const userId = await insertUser(conn, t.email, 'teacher', passwordHash);
      const [r] = await conn.query(
        'INSERT INTO teachers (user_id, first_name, last_name, gender, phone) VALUES (?, ?, ?, ?, ?)',
        [userId, t.first, t.last, t.gender, t.phone],
      );
      teachers.push({ id: r.insertId, userId });
    }

    // Classes and subjects
    const classIds = [];
    for (const name of CLASSES) {
      const [r] = await conn.query('INSERT INTO classes (name, academic_year) VALUES (?, ?)', [name, ACADEMIC_YEAR]);
      classIds.push(r.insertId);
    }
    const subjectIds = [];
    for (const s of SUBJECTS) {
      const [r] = await conn.query('INSERT INTO subjects (code, name) VALUES (?, ?)', [s.code, s.name]);
      subjectIds.push(r.insertId);
    }

    // Every class takes every subject, taught by that subject's teacher.
    const classSubjects = [];
    for (const classId of classIds) {
      for (let i = 0; i < SUBJECTS.length; i += 1) {
        const teacher = teachers[SUBJECTS[i].teacher];
        const [r] = await conn.query(
          'INSERT INTO class_subjects (class_id, subject_id, teacher_id) VALUES (?, ?, ?)',
          [classId, subjectIds[i], teacher.id],
        );
        classSubjects.push({ id: r.insertId, classId, teacherUserId: teacher.userId });
      }
    }

    // Students: 10 per class. The first one is student@demo.com.
    const [[{ last }]] = await conn.query(
      "SELECT COALESCE(MAX(CAST(SUBSTRING(student_code, 5) AS UNSIGNED)), 0) AS last FROM students WHERE student_code LIKE 'STU-%'",
    );
    const students = [];
    for (let i = 0; i < STUDENT_NAMES.length; i += 1) {
      const [first, lastName, gender] = STUDENT_NAMES[i];
      const email = i === 0 ? 'student@demo.com' : `${first}.${lastName}${i}@demo.com`.toLowerCase();
      const userId = await insertUser(conn, email, 'student', passwordHash);
      const classId = classIds[Math.floor(i / 10)];
      const year = 2009 + Math.floor(random() * 3);
      const dob = `${year}-${String(1 + Math.floor(random() * 12)).padStart(2, '0')}-${String(1 + Math.floor(random() * 28)).padStart(2, '0')}`;
      const [r] = await conn.query(
        `INSERT INTO students (user_id, student_code, first_name, last_name, gender, date_of_birth, phone, address, class_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          userId,
          `STU-${String(last + i + 1).padStart(4, '0')}`,
          first,
          lastName,
          gender,
          dob,
          `0${pick(['12', '15', '17', '70', '89', '96'])} ${Math.floor(100 + random() * 900)} ${Math.floor(100 + random() * 900)}`,
          `${pick(['St. 271', 'St. 63', 'Norodom Blvd', 'Monivong Blvd', 'St. 2004'])}, Phnom Penh`,
          classId,
        ],
      );
      // Each student gets an "ability" so their grades look consistent across subjects.
      students.push({ id: r.insertId, userId, classId, ability: 55 + random() * 40 });
    }

    // Attendance: two weeks of school days.
    const days = pastSchoolDays(14);
    const attendanceRows = [];
    for (const date of days) {
      for (const st of students) {
        const roll = random();
        const status = roll < 0.86 ? 'present' : roll < 0.94 ? 'late' : 'absent';
        attendanceRows.push([st.id, st.classId, date, status, null, teachers[0].userId]);
      }
    }
    await conn.query(
      'INSERT INTO attendance (student_id, class_id, date, status, note, marked_by) VALUES ?',
      [attendanceRows],
    );

    // Grades: quiz, assignment and midterm for every class subject (final exam not taken yet).
    const gradeRows = [];
    for (const cs of classSubjects) {
      for (const st of students.filter((s) => s.classId === cs.classId)) {
        for (const examType of ['quiz', 'assignment', 'midterm']) {
          const score = Math.max(20, Math.min(100, st.ability + (random() - 0.5) * 24));
          gradeRows.push([st.id, cs.id, examType, Math.round(score * 2) / 2, cs.teacherUserId]);
        }
      }
    }
    await conn.query(
      'INSERT INTO grades (student_id, class_subject_id, exam_type, score, graded_by) VALUES ?',
      [gradeRows],
    );

    // A welcome announcement with a notification for every teacher and student.
    const title = 'Welcome to the new school year!';
    const message = 'Classes for 2026-2027 have started. Check your subjects and timetable in the app.';
    await conn.query(
      "INSERT INTO announcements (created_by, title, message, target_role) VALUES (?, ?, ?, 'all')",
      [adminUserId, title, message],
    );
    const recipients = [...teachers.map((t) => t.userId), ...students.map((s) => s.userId)];
    await conn.query('INSERT INTO notifications (user_id, type, title, message) VALUES ?', [
      recipients.map((id) => [id, 'announcement', title, message]),
    ]);

    return {
      teachers: teachers.length,
      classes: classIds.length,
      subjects: subjectIds.length,
      students: students.length,
      attendance: attendanceRows.length,
      grades: gradeRows.length,
    };
  });

  console.log('Demo data created:', summary);
  console.log(`\nDemo logins (password for all: ${DEMO_PASSWORD})`);
  console.log('  admin@demo.com    teacher@demo.com    student@demo.com');
}

main()
  .catch((error) => {
    console.error(`Failed to create demo data: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
