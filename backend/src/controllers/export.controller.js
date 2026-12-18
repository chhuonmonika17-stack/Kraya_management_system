const asyncHandler = require('../utils/asyncHandler');
const { exportReport } = require('../services/export.service');

function sendFile(res, { contentType, filename, buffer }) {
  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Cache-Control', 'no-store');
  res.send(Buffer.from(buffer));
}

exports.admin = asyncHandler(async (req, res) => sendFile(res, await exportReport(req.params.kind, req.query)));
exports.teacher = asyncHandler(async (req, res) => {
  sendFile(res, await exportReport(req.params.kind, req.query, req.user.teacherId));
});
