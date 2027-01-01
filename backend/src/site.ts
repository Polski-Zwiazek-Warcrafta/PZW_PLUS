import { join } from 'node:path';
import express, { Router } from 'express';

const policy = [
  "default-src 'self'",
  "img-src 'self' data: https://i.ytimg.com",
  "style-src 'self' 'unsafe-inline'",
  'frame-src https://www.youtube-nocookie.com',
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

/** Serves the built frontend. Every address of a page gets index.html, because Vue picks the view. */
export function siteRouter(directory: string) {
  const router = Router();

  // The embedded YouTube player refuses to work without a referrer.
  router.use((_req, res, next) => {
    res.set({
      'Content-Security-Policy': policy,
      'Referrer-Policy': 'strict-origin-when-cross-origin',
    });

    next();
  });

  // Names of these files change with their content, so browsers may keep them.
  router.use(
    '/assets',
    express.static(join(directory, 'assets'), {
      index: false,
      redirect: false,
      setHeaders: (res) => res.setHeader('Cache-Control', 'public, max-age=31536000, immutable'),
    }),
  );

  router.get(/^\/(?!assets\/|api(?:\/|$))[^.]*$/i, (_req, res) => {
    res.sendFile('index.html', { root: directory, cacheControl: false });
  });

  return router;
}
