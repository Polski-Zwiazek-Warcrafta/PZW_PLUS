import { Router } from 'express';
import {
  channelInputSchema,
  channelSchema,
  youtubeInputSchema,
  type Channel,
  type ChatPlatform,
} from '@pzw/shared';
import { requireReady } from '../../middleware/change.js';
import { Integration, integrationScope, listChannels } from './schema.js';
import { chat } from './twitch.js';
import { youtubeChat } from './youtube.js';

const sources = {
  twitch: { chat, input: channelInputSchema },
  youtube: { chat: youtubeChat, input: youtubeInputSchema },
};

export async function readChannels(ownerId: string): Promise<Channel[]> {
  const rows = await listChannels(ownerId);
  return rows.map(({ platform, channelId }) =>
    channelSchema.parse({
      platform,
      channel: channelId,
      status: sources[platform].chat.status(),
    }),
  );
}

/** Joins the saved chats again after the server starts. */
export async function resumeChat(ownerId: string) {
  for (const { platform, channelId } of await listChannels(ownerId)) {
    sources[platform].chat.connect(channelId);
  }
}

export function integrationsRouter(ready: () => boolean) {
  const router = Router();
  router.use(requireReady(ready));

  router.get('/', async (_req, res) => {
    void youtubeChat.check().catch(() => {});

    res.json(await readChannels(res.locals.ownerId));
  });

  for (const platform of Object.keys(sources) as ChatPlatform[]) {
    const source = sources[platform];

    router.put('/' + platform, async (req, res) => {
      const input = source.input.safeParse(req.body);
      if (!input.success) {
        res.status(400).json({ error: 'invalid_channel' });
        return;
      }
      const { channel } = input.data;
      await Integration.createIndexes();
      await Integration.findOneAndUpdate(
        integrationScope(res.locals.ownerId, platform),
        { $set: { channelId: channel } },
        { upsert: true, runValidators: true },
      );
      source.chat.connect(channel);
      res.json(await readChannels(res.locals.ownerId));
    });

    router.delete('/' + platform, async (_req, res) => {
      await Integration.deleteOne(integrationScope(res.locals.ownerId, platform));
      source.chat.disconnect();
      res.json(await readChannels(res.locals.ownerId));
    });
  }

  return router;
}
