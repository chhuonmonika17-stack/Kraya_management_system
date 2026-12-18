const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/respond');
const { savePhoto, deletePhoto } = require('../middleware/upload');
const service = require('../services/teacher.service');

// ----- admin -----
exports.list = asyncHandler(async (req, res) => ok(res, await service.listTeachers(req.query)));
exports.get = asyncHandler(async (req, res) => ok(res, await service.getTeacher(req.params.id)));
exports.create = asyncHandler(async (req, res) => ok(res, await service.createTeacher(req.body), 201));
exports.update = asyncHandler(async (req, res) => ok(res, await service.updateTeacher(req.params.id, req.body)));
exports.remove = asyncHandler(async (req, res) => {
  await service.deleteTeacher(req.params.id);
  ok(res);
});
exports.uploadPhoto = asyncHandler(async (req, res) => {
  const filename = await savePhoto(req.file);
  try {
    ok(res, await service.setTeacherPhoto(req.params.id, filename));
  } catch (error) {
    await deletePhoto(filename);
    throw error;
  }
});

// ----- teacher portal -----
exports.myClasses = asyncHandler(async (req, res) => ok(res, await service.getMyClasses(req.user.teacherId)));
exports.myClassStudents = asyncHandler(async (req, res) => {
  ok(res, await service.getMyClassStudents(req.user.teacherId, req.params.id));
});
