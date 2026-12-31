import type { RequestHandler, Response } from 'express';
import { exclusive } from '../db/journal.js';
import { installIndexes } from '../modules/league/models.js';

/** A change refused by the league rules, reported to the panel as a short reason. */
export class Refusal extends Error {
  constructor(
    readonly status: number,
    readonly reason: string,
  ) {
    super(reason);
  }
}

export function requireReady(ready: () => boolean): RequestHandler {
  return (_req, res, next) => {
    if (ready()) next();
    else res.sendStatus(503);
  };
}

export const requireId: RequestHandler = (req, res, next) => {
  if (/^[a-f0-9]{24}$/.test(String(req.params.id))) next();
  else res.sendStatus(400);
};

// Runs a change and answers with the fresh state, so the panel never guesses the result.
export async function respond(
  res: Response,
  change: () => Promise<unknown>,
  read: () => Promise<unknown>,
) {
  try {
    await exclusive(async () => {
      await installIndexes();
      await change();
    });
  } catch (error) {
    if (error instanceof Refusal) {
      res.status(error.status).json({ error: error.reason });
      return;
    }
    if ((error as { code?: number }).code !== 11000) throw error;
    res.status(409).json({ error: 'duplicate' });
    return;
  }
  res.json(await read());
}
