// Student self-service. The student id ALWAYS comes from req.user (the token), never from the request.
const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/respond');
const studentService = require('../services/student.service');
const gradeService = require('../services/grade.service');
const attendanceService = require('../services/attendance.service');
const { streamReportCard } = require('../services/reportCard.service');

exports.profile = asyncHandler(async (req, res) => ok(res, await studentService.getMyProfile(req.user.studentId)));
exports.grades = asyncHandler(async (req, res) => ok(res, await gradeService.getStudentGrades(req.user.studentId)));
exports.attendance = asyncHandler(async (req, res) => {
  ok(res, await attendanceService.getStudentAttendance(req.user.studentId));
});
exports.subjects = asyncHandler(async (req, res) => ok(res, await studentService.getMySubjects(req.user.classId)));
exports.reportCard = asyncHandler(async (req, res) => streamReportCard(req.user.studentId, res));
