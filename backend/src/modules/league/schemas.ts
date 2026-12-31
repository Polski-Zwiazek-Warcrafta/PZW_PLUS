import { matchRules, readSettings } from '../settings/router.js';
import { Schema } from 'mongoose';
import { raceSchema } from '@pzw/shared';

const id = { type: Schema.Types.ObjectId, required: true } as const;
const label = { type: String, required: true, trim: true } as const;
const number = { type: Number, required: true } as const;
const race = { ...label, enum: raceSchema.options };
const rating = { mmr: number, deviation: { ...number, min: 80 } };
const options = { timestamps: true, strict: 'throw' } as const;

export const playerSchema = new Schema({ nick: label, race, ...rating }, options);
export const accountSchema = new Schema(
  {
    playerId: id,
    platform: { ...label, enum: ['twitch', 'youtube'] },
    externalId: label,
    handle: label,
    url: label,
  },
  options,
);
accountSchema.index({ platform: 1, externalId: 1 }, { unique: true });

export const seasonSchema = new Schema(
  {
    activeSlot: { type: String, enum: ['PZW'], default: 'PZW', required: true, immutable: true },
    name: label,
    phase: { ...label, enum: ['draft', 'league', 'finals', 'closed', 'deleted'] },
    ranking: {
      type: [
        new Schema(
          {
            place: number,
            nick: label,
            race,
            rank: label,
            points: number,
            wins: number,
            losses: number,
          },
          { _id: false },
        ),
      ],
      default: undefined,
    },
    result: {
      type: new Schema({ team: label, players: [String], losses: number }, { _id: false }),
      default: undefined,
    },
    rulesVersion: Number,
    deletedAt: Date,
    finalists: {
      immutable: true,
      type: Number,
      default: 15,
      min: 6,
      validate: (n: number) => Number.isInteger(n) && n % 3 === 0,
    },
    minimumGames: {
      immutable: true,
      type: Number,
      default: 40,
      min: 0,
      validate: Number.isInteger,
    },
  },
  options,
);
seasonSchema.index(
  { activeSlot: 1 },
  { unique: true, partialFilterExpression: { phase: { $in: ['league', 'finals'] } } },
);

export const enrollmentSchema = new Schema(
  {
    seasonId: id,
    playerId: id,
    points: { type: Number, default: 0 },
    wins: { type: Number, default: 0 },
    losses: { type: Number, default: 0 },
    finalPlace: Number,
    finalRank: String,
  },
  options,
);
enrollmentSchema.index({ seasonId: 1, playerId: 1 }, { unique: true });

export const mapSchema = new Schema(
  { name: label, image: { type: String, default: null }, archivedAt: Date },
  options,
);
mapSchema.index(
  { name: 1 },
  {
    unique: true,
    collation: { locale: 'pl', strength: 2 },
    partialFilterExpression: { archivedAt: null },
  },
);
const mapSnapshot = new Schema(
  { mapId: id, name: label, image: { type: String, default: null } },
  { _id: false },
);
export const roundSchema = new Schema(
  { seasonId: id, sequence: number, closedAt: Date, map: mapSnapshot },
  options,
);
roundSchema.index({ seasonId: 1, sequence: 1 }, { unique: true });

export const signupSchema = new Schema(
  {
    roundId: id,
    playerId: Schema.Types.ObjectId,
    platform: { ...label, enum: ['manual', 'twitch', 'youtube'] },
    externalId: String,
    nick: label,
    consumedAt: Date,
  },
  options,
);
signupSchema.index(
  { roundId: 1, playerId: 1 },
  { unique: true, partialFilterExpression: { playerId: { $type: 'objectId' } } },
);
signupSchema.index(
  { roundId: 1, platform: 1, externalId: 1 },
  { unique: true, partialFilterExpression: { externalId: { $type: 'string' } } },
);

export const lobbySchema = new Schema(
  {
    roundId: id,
    state: { ...label, enum: ['draft', 'ready', 'playing', 'cancelled', 'finished'] },
    selected: [Schema.Types.ObjectId],
    teamA: [Schema.Types.ObjectId],
    teamB: [Schema.Types.ObjectId],
  },
  options,
);
export const reservationSchema = new Schema(
  { playerId: { ...id, unique: true }, lobbyId: id },
  options,
);
const participant = new Schema(
  {
    playerId: id,
    race,
    side: { ...label, enum: ['A', 'B'] },
    points: number,
    before: rating,
    after: rating,
  },
  { _id: false },
);
export const matchSchema = new Schema(
  {
    seasonId: id,
    lobbyId: { ...id, unique: true },
    playedAt: { type: Date, required: true },
    map: { type: mapSnapshot, required: true },
    rules: { win: number, bonus: number, loss: number, version: label },
    winner: { type: String, enum: ['A', 'B'] },
    players: {
      type: [participant],
      validate: (rows: { playerId: unknown; side: string }[]) =>
        rows.length === 6 &&
        new Set(rows.map((p) => String(p.playerId))).size === 6 &&
        rows.filter((p) => p.side === 'A').length === 3,
    },
  },
  options,
);
matchSchema.pre('validate', async function () {
  if (this.isNew && !this.rules?.version) this.set('rules', matchRules(await readSettings()));
});

export const changeSchema = new Schema(
  {
    playerId: id,
    actorId: id,
    matchId: Schema.Types.ObjectId,
    kind: { ...label, enum: ['manual', 'result', 'undo', 'replay'] },
    before: { ...rating, race },
    after: { ...rating, race },
    sequence: number,
  },
  options,
);
changeSchema.index({ playerId: 1, sequence: 1 }, { unique: true });
