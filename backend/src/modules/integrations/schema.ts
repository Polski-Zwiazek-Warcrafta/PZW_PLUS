import { Schema, Types, model } from 'mongoose';
export const integrationSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, required: true, immutable: true },
    platform: { type: String, enum: ['twitch', 'youtube'], required: true, immutable: true },
    channelId: { type: String, required: true },
    // Reading public chats needs no credentials of the streamer. Reserved for providers which require them.
    credentialRef: { type: String, select: false },
  },
  { timestamps: true, strict: 'throw' },
);
integrationSchema.index({ ownerId: 1, platform: 1 }, { unique: true });

// The owner comes from authenticated server state, never from URL or request data.
export function integrationScope(ownerId: string, platform: 'twitch' | 'youtube') {
  return { ownerId: new Types.ObjectId(ownerId), platform };
}

export const Integration = model('Integration', integrationSchema);

export async function listChannels(ownerId: string) {
  if (!ownerId) throw new Error('Missing owner');
  return Integration.find(
    { $or: [integrationScope(ownerId, 'twitch'), integrationScope(ownerId, 'youtube')] },
    { _id: 0, platform: 1, channelId: 1 },
  ).lean();
}
