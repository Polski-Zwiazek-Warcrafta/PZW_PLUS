import { Router } from 'express';
import { Schema, model } from 'mongoose';
import { defaultSettings, settingsSchema, type Settings } from '@pzw/shared';

export const Revision = model(
  'LeagueSettings',
  new Schema(
    { _id: Number, settings: { type: Schema.Types.Mixed, required: true } },
    { timestamps: true },
  ),
);

export async function readSettings() {
  const last = await Revision.findOne().sort({ _id: -1 });
  return last ? settingsSchema.parse(last.settings) : defaultSettings;
}

export function matchRules({ win, bonus, loss, version }: Settings) {
  return { win, bonus, loss, version: String(version) };
}

export function settingsRouter(ready: () => boolean) {
  const router = Router();

  router.use((_req, res, next) => {
    if (!ready()) {
      res.sendStatus(503);
      return;
    }
    next();
  });

  router.get('/', async (_req, res) => {
    res.json(await readSettings());
  });

  router.post('/', async (req, res) => {
    const parsed = settingsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'invalid_settings' });
      return;
    }
    const current = await readSettings();
    if (current.version !== parsed.data.version) {
      res.status(409).json({ error: 'stale_settings' });
      return;
    }
    const settings = { ...parsed.data, version: current.version + 1 };
    try {
      await Revision.create({ _id: settings.version, settings });
      res.json(settings);
    } catch (e) {
      if ((e as { code?: number }).code !== 11000) throw e;
      res.status(409).json({ error: 'stale_settings' });
    }
  });

  return router;
}
