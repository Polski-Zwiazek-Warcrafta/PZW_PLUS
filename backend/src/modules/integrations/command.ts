export type ChatCommand = {
  platform: 'twitch' | 'youtube';
  command: 'join' | 'leave';
  userId: string;
  login: string;
  name: string;
};

/** Recognises only a message that consists of the command itself. */
export function readCommand(message: string) {
  // Some chat clients add an invisible character to let people repeat the same message.
  const text = message.replace(/[\u{E0000}\u200B\u034F]/gu, '').trim();
  const command = /^!(join|leave)$/i.exec(text)?.[1]?.toLowerCase();
  return (command as ChatCommand['command'] | undefined) ?? null;
}
