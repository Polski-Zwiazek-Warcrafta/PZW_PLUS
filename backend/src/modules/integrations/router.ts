import { Router } from 'express';
import { channelInputSchema, channelSchema, type Channel } from '@pzw/shared';
import { requireReady } from '../../middleware/change.js';
import { Integration, integrationScope, listChannels } from './schema.js';
import { chat } from './twitch.js';

export async function readChannels(ownerId: string): Promise<Channel[]> {
  const rows = await listChannels(ownerId);
  return rows.map(({ platform, channelId }) =>
    channelSchema.parse({
      platform,
      channel: channelId,
      status: platform === 'twitch' ? chat.status() : 'off',
    }),
  );
}

/** Joins the saved chat again after the server starts. */
export async function resumeChat(ownerId: string) {
  const channels = await listChannels(ownerId);
  const twitch = channels.find((row) => row.platform === 'twitch');
  if (twitch) chat.connect(twitch.channelId);
}

export function integrationsRouter(ready: () => boolean) {
  const router = Router();
  router.use(requireReady(ready));

  router.get('/', async (_req, res) => {
    res.json(await readChannels(res.locals.ownerId));
  });

  router.put('/twitch', async (req, res) => {
    const input = channelInputSchema.safeParse(req.body);
    if (!input.success) {
      res.status(400).json({ error: 'invalid_channel' });
      return;
    }
    const { channel } = input.data;
    await Integration.createIndexes();
    await Integration.findOneAndUpdate(
      integrationScope(res.locals.ownerId, 'twitch'),
      { $set: { channelId: channel } },
      { upsert: true, runValidators: true },
    );
    chat.connect(channel);
    res.json(await readChannels(res.locals.ownerId));
  });

  router.delete('/twitch', async (_req, res) => {
    await Integration.deleteOne(integrationScope(res.locals.ownerId, 'twitch'));
    chat.disconnect();
    res.json(await readChannels(res.locals.ownerId));
  });

  return router;
}
