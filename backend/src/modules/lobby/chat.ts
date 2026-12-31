import { exclusive } from '../../db/journal.js';
import type { ChatCommand } from '../integrations/twitch.js';
import { Account, Signup, installIndexes } from '../league/models.js';
import { accountUrl, currentRound } from './state.js';

/**
 * Applies one chat command to the open round. The account is recognised by its permanent Twitch
 * id, never by the nickname, and repeated deliveries of the same command change nothing.
 */
export function handleCommand({ command, userId, login, name }: ChatCommand) {
  return exclusive(async () => {
    const { season, round } = await currentRound();
    if (season?.phase !== 'league' || !round || round.closedAt) return;
    const identity = { platform: 'twitch' as const, externalId: userId };
    const own = { ...identity, roundId: round._id };

    if (command === 'leave') {
      await Signup.deleteOne({ ...own, consumedAt: null });
      return;
    }

    await installIndexes();
    if (await Signup.findOne(own)) return;
    const account = await Account.findOne(identity);
    if (account && account.handle !== login) {
      account.set({ handle: login, url: accountUrl('twitch', userId, login) });
      await account.save();
    }
    try {
      await Signup.create({
        ...own,
        handle: login,
        nick: name,
        ...(account ? { playerId: account.playerId } : {}),
      });
    } catch (error) {
      // The same player is already on the list.
      if ((error as { code?: number }).code !== 11000) throw error;
    }
  });
}
