const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/respond');
const { savePhoto, deletePhoto } = require('../middleware/upload');
const service = require('../services/student.service');

exports.list = asyncHandler(async (req, res) => ok(res, await service.listStudents(req.query)));
exports.get = asyncHandler(async (req, res) => ok(res, await service.getStudent(req.params.id)));
exports.create = asyncHandler(async (req, res) => ok(res, await service.createStudent(req.body), 201));
exports.update = asyncHandler(async (req, res) => ok(res, await service.updateStudent(req.params.id, req.body)));
exports.remove = asyncHandler(async (req, res) => {
  await service.deleteStudent(req.params.id);
  ok(res);
});
exports.uploadPhoto = asyncHandler(async (req, res) => {
  const filename = await savePhoto(req.file);
  try {
    ok(res, await service.setStudentPhoto(req.params.id, filename));
  } catch (error) {
    await deletePhoto(filename);
    throw error;
  }
});
