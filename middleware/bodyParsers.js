'use strict';

// The site-wide body parsers, mounted once by services/core.js before any route.
// Kept in their own module so tests can mount exactly the production sequence without loading the whole core.
//
// A page that sets its own, smaller limit is listed in OWN_LIMIT_PATHS. The site-wide parsers leave its body alone,
// because a body parsed here first would never reach the page's own parser and its limit would silently not apply.
// Every other route keeps the 1 MB JSON and extended form parsing it had.
const express = require('express');

const OWN_LIMIT_PATHS = Object.freeze(['/business-assessment']); // services/businessBeta/routes.js parses its form with a 32 KB limit

// Express matches routes without regard to case or a trailing slash, so the same request is recognised here the same way.
const ownsBody = (req) => OWN_LIMIT_PATHS.includes(String(req.path || '').toLowerCase().replace(/\/+$/, ''));
const unlessOwnLimit = (parser) => (req, res, next) => (ownsBody(req) ? next() : parser(req, res, next));

function mountBodyParsers(app) {
  app.use(unlessOwnLimit(express.json({ limit: '1mb' })));
  app.use(unlessOwnLimit(express.urlencoded({ extended: true, limit: '1mb' })));
}

module.exports = { mountBodyParsers, OWN_LIMIT_PATHS };
