import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { Router, type Request, type RequestHandler } from 'express';
import { credentialsSchema, type Credentials, type Session } from '@pzw/shared';

// Stable even if ADMIN_LOGIN changes. Never accept this identifier from a client.
export const ownerId = '000000000000000000000001';
const ttl = 8 * 60 * 60 * 1000;
const cookieName = 'pzw_session';

function randomToken() {
  return randomBytes(32).toString('base64url');
}

function digest(credentials: Credentials) {
  return createHash('sha256')
    .update(JSON.stringify([credentials.login, credentials.password]))
    .digest();
}

function cookieId(req: Request) {
  return req.headers.cookie?.match(/(?:^|;\s*)pzw_session=([\w-]+)(?:;|$)/)?.[1] ?? '';
}

export function authRouter(admin: Credentials | undefined, secure: boolean) {
  const router = Router();
  const sessions = new Map<string, { ownerId: string; session: Session }>();
  const attempts = new Map<string, { count: number; until: number }>();
  const cookie = { httpOnly: true, secure, sameSite: 'strict', path: '/api' } as const;
  const expected = admin ? digest(admin) : undefined;

  router.use((req, res, next) => {
    const now = Date.now();
    for (const [id, s] of sessions) if (s.session.expiresAt <= now) sessions.delete(id);
    for (const [ip, limit] of attempts) if (limit.until <= now) attempts.delete(ip);
    next();
  });

  router.use('/auth', (req, res, next) => {
    if (
      req.method !== 'POST' ||
      req.get('X-PZW') !== '1' ||
      req.get('sec-fetch-site') === 'cross-site'
    ) {
      res.sendStatus(403);
      return;
    }
    next();
  });

  router.post('/auth/login', (req, res) => {
    const ip = req.ip ?? 'local';
    const attempt = attempts.get(ip) ?? { count: 0, until: Date.now() + 60000 };
    if (attempt.count >= 5) {
      res
        .set('Retry-After', String(Math.ceil((attempt.until - Date.now()) / 1000)))
        .sendStatus(429);
      return;
    }
    const parsed = credentialsSchema.safeParse(req.body);
    if (!expected || !parsed.success || !timingSafeEqual(expected, digest(parsed.data))) {
      attempt.count++;
      attempts.set(ip, attempt);
      res.sendStatus(401);
      return;
    }
    attempts.delete(ip);
    sessions.delete(cookieId(req));
    const id = randomToken();
    const session: Session = {
      token: randomToken(),
      role: 'superadmin',
      expiresAt: Date.now() + ttl,
    };
    sessions.set(id, { ownerId, session });
    res.cookie(cookieName, id, { ...cookie, maxAge: ttl }).json(session);
  });

  router.post('/auth/session', (req, res) => {
    const record = sessions.get(cookieId(req));
    const session = record?.session;
    if (!session) {
      res.sendStatus(401);
      return;
    }
    res.json(session);
  });

  router.post('/auth/logout', (req, res) => {
    sessions.delete(cookieId(req));
    res.clearCookie(cookieName, cookie).sendStatus(204);
  });

  // All writes and the entire admin namespace require both parts of the session.
  const requireAdmin: RequestHandler = (req, res, next) => {
    const record = sessions.get(cookieId(req));
    const session = record?.session;
    if (!record || !session || req.get('authorization') !== 'Bearer ' + session.token) {
      res.sendStatus(401);
      return;
    }
    res.locals.ownerId = record.ownerId;
    next();
  };

  router.use('/admin', requireAdmin);

  router.use((req, res, next) => {
    if (['GET', 'HEAD'].includes(req.method)) next();
    else requireAdmin(req, res, next);
  });

  return router;
}
