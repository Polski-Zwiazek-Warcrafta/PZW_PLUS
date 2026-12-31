import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { Router, type Request, type RequestHandler } from 'express';
import {
  credentialsSchema,
  adminPlayersSchema,
  publicPlayerSchema,
  type Credentials,
  type Session,
} from '@pzw/shared';

// Static fixtures for the stage-one screens, replaced by the player repository in stage four.
const profiles = [
  ['Wiking', 'Nocne elfy', '1893', '83', 'YouTube'],
  ['Rezun', 'Nieumarli', '1871', '86', 'Twitch'],
  ['Maras', 'Ludzie', '1849', '89', 'Twitch'],
  ['Varg', 'Ludzie', '1827', '92', 'YouTube'],
  ['K2Size', 'Orki', '1805', '95', 'Twitch'],
  ['KroLu', 'Nocne elfy', '1783', '98', 'Twitch'],
  ['DwieTwarze', 'Nocne elfy', '1761', '101', 'YouTube'],
  ['Hermeus', 'Nieumarli', '1739', '104', 'Twitch'],
  ['eLKeWLo', 'Ludzie', '1717', '107', 'Twitch'],
  ['Kiszon', 'Ludzie', '1695', '110', 'YouTube'],
  ['Atobos', 'Orki', '1673', '113', 'Twitch'],
] as const;
const players = adminPlayersSchema.parse(
  profiles.map(([nick, race, mmr, deviation, platform]) => ({
    nick,
    race,
    mmr: Number(mmr),
    deviation: Number(deviation),
    platform,
  })),
);
// Stable even if ADMIN_LOGIN changes. Never accept this identifier from a client.
const ownerId = '000000000000000000000001';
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

  router.get('/players', (_req, res) => {
    res.json(publicPlayerSchema.array().parse(players));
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

  router.get('/admin/players', (_req, res) => {
    res.json(players);
  });

  return router;
}
