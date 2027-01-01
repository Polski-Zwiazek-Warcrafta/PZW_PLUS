import { model } from 'mongoose';
import {
  accountSchema,
  changeSchema,
  lobbySchema,
  mapCycleSchema,
  reservationSchema,
  roundSchema,
  signupSchema,
  tournamentSchema,
} from './schemas.js';
import { Enrollment, Match } from '../seasons/router.js';

export const Round = model('Round', roundSchema);
export const Signup = model('Signup', signupSchema);
export const Account = model('Account', accountSchema);
export const Change = model('Change', changeSchema);
export const Lobby = model('Lobby', lobbySchema);
export const Reservation = model('Reservation', reservationSchema);
export const MapCycle = model('MapCycle', mapCycleSchema);
export const Tournament = model('Tournament', tournamentSchema);

let installed: Promise<unknown> | undefined;

// autoIndex is disabled, so the unique constraints are installed before the first write.
export function installIndexes() {
  installed ??= Promise.all([
    Round.createIndexes(),
    Signup.createIndexes(),
    Account.createIndexes(),
    Change.createIndexes(),
    Lobby.createIndexes(),
    Reservation.createIndexes(),
    Tournament.createIndexes(),
    Enrollment.createIndexes(),
    Match.createIndexes(),
  ]).catch((error: unknown) => {
    installed = undefined;
    throw error;
  });

  return installed;
}
