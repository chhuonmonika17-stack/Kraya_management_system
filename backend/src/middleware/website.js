// Production only: forces HTTPS and serves the built website (frontend/dist) from this server, so the
// pages get the same security headers as the API and everything runs on one address.
const fs = require('fs');
const path = require('path');
const express = require('express');
const ApiError = require('../utils/ApiError');
const { clientUrl } = require('../config/env');

const DIST = path.resolve(__dirname, '../../../frontend/dist');
const INDEX = path.join(DIST, 'index.html');

/** Redirects to CLIENT_URL, never to the Host header (which an attacker could choose). */
function forceHttps(req, res, next) {
  if (req.secure) return next();
  if (req.method === 'GET' || req.method === 'HEAD') return res.redirect(308, clientUrl.replace(/\/$/, '') + req.originalUrl);
  return next(new ApiError(403, 'HTTPS is required'));
}

function serveWebsite() {
  const router = express.Router();
  if (!fs.existsSync(INDEX)) {
    console.warn('frontend/dist not found: run "npm run build" in frontend/ to serve the website.');
    return router;
  }
  // File names in /assets contain a hash of their content, so they can be cached for good.
  router.use('/assets', express.static(path.join(DIST, 'assets'), { immutable: true, maxAge: '1y', fallthrough: false }));
  router.use(express.static(DIST, { index: false }));
  // Every other page address (/student/grades) is handled by the Vue router.
  router.get('*', (req, res) => {
    res.set('Cache-Control', 'no-cache');
    res.sendFile(INDEX);
  });
  return router;
}

module.exports = { forceHttps, serveWebsite };
