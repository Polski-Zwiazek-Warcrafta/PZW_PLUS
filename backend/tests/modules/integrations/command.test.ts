import { expect, it } from 'vitest';
import { readCommand } from '../../../src/modules/integrations/command.js';

it.each([
  ['!join', 'join'],
  [' !LEAVE ', 'leave'],
  ['!join \u{E0000}', 'join'],
  ['!join now', null],
  ['please !join', null],
  ['!joined', null],
  ['', null],
])('it should read %j as %s', (text, command) => {
  expect(readCommand(text)).toBe(command);
});
