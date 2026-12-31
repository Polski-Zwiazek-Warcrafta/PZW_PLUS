import { Integration, listChannels } from '../../../src/modules/integrations/schema.js';
import { vi } from 'vitest';
import { it, expect } from 'vitest';
import { integrationScope, integrationSchema } from '../../../src/modules/integrations/schema.js';

it('it should scope each provider to its owner and exclude credential references by default', () => {
  const first = integrationScope('000000000000000000000001', 'twitch');
  expect(first).not.toEqual(integrationScope('000000000000000000000002', 'twitch'));
  expect(first).not.toEqual(integrationScope('000000000000000000000001', 'youtube'));
  expect(integrationSchema.indexes()).toContainEqual([
    { ownerId: 1, platform: 1 },
    expect.objectContaining({ unique: true }),
  ]);
  expect(integrationSchema.path('credentialRef').options.select).toBe(false);
});

it('it should restrict both provider lookups to the same authenticated owner', async () => {
  const find = vi
    .spyOn(Integration, 'find')
    .mockReturnValue({ lean: async () => [] } as unknown as ReturnType<typeof Integration.find>);
  try {
    await expect(listChannels('')).rejects.toThrow('Missing owner');
    const owner = '000000000000000000000002';
    await listChannels(owner);
    expect(find).toHaveBeenCalledWith(
      { $or: [integrationScope(owner, 'twitch'), integrationScope(owner, 'youtube')] },
      { _id: 0, platform: 1, channelId: 1 },
    );
  } finally {
    find.mockRestore();
  }
});
