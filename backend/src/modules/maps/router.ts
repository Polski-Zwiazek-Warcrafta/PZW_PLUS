import { Router } from 'express';
import { model } from 'mongoose';
import { leagueMapSchema, mapInputSchema } from '@pzw/shared';
import { mapSchema } from '../league/schemas.js';

export const LeagueMap = model('LeagueMap', mapSchema, 'maps');

function serialize(row: InstanceType<typeof LeagueMap>) {
  return leagueMapSchema.parse({ id: row.id, name: row.name, image: row.image ?? null });
}

export function mapsRouter(ready: () => boolean) {
  const router = Router();

  router.use((_req, res, next) => {
    if (!ready()) {
      res.sendStatus(503);
      return;
    }
    next();
  });

  router.param('id', (_req, res, next, id) => {
    if (!/^[a-f0-9]{24}$/.test(id)) {
      res.sendStatus(400);
      return;
    }
    next();
  });

  router.get('/', async (_req, res) => {
    const rows = await LeagueMap.find({ archivedAt: null }).sort({ _id: 1 });
    res.json(rows.map(serialize));
  });

  async function save(id: string | undefined, body: unknown) {
    const input = mapInputSchema.safeParse(body);
    if (!input.success) return { status: 400, error: 'invalid_map' };
    if (input.data.image) {
      const bytes = Buffer.from(input.data.image.split(',')[1]!, 'base64');
      if (bytes.length < 32 || bytes.readUInt16BE(bytes.length - 2) !== 0xffd9)
        return { status: 400, error: 'invalid_image' };
    }
    try {
      await LeagueMap.createIndexes();
      const row = id
        ? await LeagueMap.findOneAndUpdate(
            { _id: id, archivedAt: null },
            { $set: input.data },
            { returnDocument: 'after', runValidators: true },
          )
        : await LeagueMap.create(input.data);
      if (!row) return { status: 404, error: 'missing_map' };
      return { status: id ? 200 : 201, map: serialize(row) };
    } catch (e) {
      if ((e as { code?: number }).code !== 11000) throw e;
      return { status: 409, error: 'duplicate_map' };
    }
  }

  router.post('/', async (req, res) => {
    const result = await save(undefined, req.body);
    res.status(result.status).json(result.map ?? { error: result.error });
  });

  router.put('/:id', async (req, res) => {
    const result = await save(req.params.id, req.body);
    res.status(result.status).json(result.map ?? { error: result.error });
  });

  router.delete('/:id', async (req, res) => {
    const result = await LeagueMap.updateOne(
      { _id: req.params.id, archivedAt: null },
      { $set: { archivedAt: new Date() } },
    );
    if (!result.modifiedCount) {
      res.sendStatus(404);
      return;
    }
    res.json({ ok: true });
  });

  return router;
}
