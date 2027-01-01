import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { resumeChat } from '../../../src/modules/integrations/router.js';
import { Integration } from '../../../src/modules/integrations/schema.js';
import { chat } from '../../../src/modules/integrations/twitch.js';
import { youtubeChat } from '../../../src/modules/integrations/youtube.js';
import { useApi } from '../../support/api.js';
import { clearMemory } from '../../support/memory.js';

const { admin, connection, visit } = useApi();
const owner = '000000000000000000000001';

beforeEach(() => {
  clearMemory();
  connection.ready = true;

  vi.spyOn(chat, 'connect').mockImplementation(() => {});

  vi.spyOn(chat, 'disconnect').mockImplementation(() => {});

  vi.spyOn(chat, 'status').mockReturnValue('connected');

  vi.spyOn(youtubeChat, 'connect').mockImplementation(() => {});

  vi.spyOn(youtubeChat, 'disconnect').mockImplementation(() => {});

  vi.spyOn(youtubeChat, 'check').mockResolvedValue();
});

afterEach(() => {
  vi.restoreAllMocks();
});

it('it should connect a channel by its name and remember it', async () => {
  const body = { channel: 'https://www.twitch.tv/KroLu' };
  const result = await admin('/integrations/twitch', 'PUT', body);
  expect(result.body).toEqual([{ platform: 'twitch', channel: 'krolu', status: 'connected' }]);
  expect(chat.connect).toHaveBeenCalledWith('krolu');
  await admin('/integrations/twitch', 'PUT', { channel: 'other' });
  expect((await admin('/integrations')).body).toHaveLength(1);
  await resumeChat(owner);
  expect(chat.connect).toHaveBeenLastCalledWith('other');
});

it('it should disconnect and forget the channel', async () => {
  await admin('/integrations/twitch', 'PUT', { channel: 'krolu' });
  expect((await admin('/integrations/twitch', 'DELETE')).body).toEqual([]);
  expect(chat.disconnect).toHaveBeenCalledOnce();
  vi.mocked(chat.connect).mockClear();
  await resumeChat(owner);
  expect(chat.connect).not.toHaveBeenCalled();
});

it.each(['', 'ab', 'name with spaces', 'a'.repeat(26)])(
  'it should reject the channel name %j',
  async (channel) => {
    expect((await admin('/integrations/twitch', 'PUT', { channel })).status).toBe(400);
    expect(chat.connect).not.toHaveBeenCalled();
  },
);

it('it should hide other owners, credentials and the whole list from guests', async () => {
  const other = '000000000000000000000002';
  await Integration.create({
    ownerId: other,
    platform: 'twitch',
    channelId: 'secret',
    credentialRef: 'private',
  });
  await Integration.create({ ownerId: owner, platform: 'youtube', channelId: 'UC1' });
  const result = await admin('/integrations?ownerId=' + other);
  expect(result.body).toEqual([{ platform: 'youtube', channel: 'UC1', status: 'off' }]);
  expect((await visit('/admin/integrations')).status).toBe(401);
});

it('it should report an unavailable database', async () => {
  connection.ready = false;
  expect((await admin('/integrations')).status).toBe(503);
});

it('it should keep a YouTube channel next to Twitch and resume both', async () => {
  vi.spyOn(youtubeChat, 'status').mockReturnValue('waiting');
  await admin('/integrations/twitch', 'PUT', { channel: 'krolu' });
  const body = { channel: 'https://www.youtube.com/@KroLuYT/streams' };
  const result = await admin('/integrations/youtube', 'PUT', body);
  expect(result.body).toContainEqual({
    platform: 'youtube',
    channel: '@kroluyt',
    status: 'waiting',
  });
  expect(result.body).toHaveLength(2);
  await resumeChat(owner);
  expect(chat.connect).toHaveBeenLastCalledWith('krolu');
  expect(youtubeChat.connect).toHaveBeenCalledTimes(2);
  await admin('/integrations');
  expect(youtubeChat.check).toHaveBeenCalledOnce();

  expect((await admin('/integrations/youtube', 'DELETE')).body).toHaveLength(1);
  expect(youtubeChat.disconnect).toHaveBeenCalledOnce();
  expect(chat.disconnect).not.toHaveBeenCalled();
  expect((await admin('/integrations/youtube', 'PUT', { channel: 'a b' })).status).toBe(400);
  expect((await admin('/integrations/other', 'PUT', { channel: 'krolu' })).status).toBe(404);
});
