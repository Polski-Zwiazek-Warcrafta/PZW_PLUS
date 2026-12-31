import mongoose, { Schema, model, type Document, type Types } from 'mongoose';

// The league database is a single MongoDB server, so multi-document transactions are unavailable.
// A change touching several documents is first saved here as one document, which is atomic, and
// then applied. Every write holds the full final document, so repeating it after a crash is safe.
export type Write = { model: string; id: Types.ObjectId; doc: Record<string, unknown> | null };

export const Journal = model(
  'Journal',
  new Schema(
    { writes: { type: [Schema.Types.Mixed], required: true }, failedAt: Date },
    { timestamps: true, strict: 'throw' },
  ),
);

let tail: Promise<unknown> = Promise.resolve();
let checked = false;

// Undefined would reach the database as null and break partial unique indexes.
function clean(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(clean);
  if (value === null || typeof value !== 'object') return value;
  if (Object.getPrototypeOf(value) !== Object.prototype) return value;
  return Object.fromEntries(
    Object.entries(value).flatMap(([key, v]) => (v === undefined ? [] : [[key, clean(v)]])),
  );
}

export async function put(row: Document<unknown>): Promise<Write> {
  const now = new Date();
  if (row.isNew) row.set('createdAt', now);
  row.set('updatedAt', now);
  await row.validate();
  return {
    model: (row.constructor as unknown as { modelName: string }).modelName,
    id: row._id as Types.ObjectId,
    doc: clean(row.toObject({ flattenMaps: true, minimize: false })) as Record<string, unknown>,
  };
}

export function drop(row: Document<unknown>): Write {
  return {
    model: (row.constructor as unknown as { modelName: string }).modelName,
    id: row._id as Types.ObjectId,
    doc: null,
  };
}

async function apply(writes: Write[]) {
  const groups = Map.groupBy(writes, (write) => write.model);

  await Promise.all(
    [...groups].map(([name, rows]) =>
      mongoose.model(name).bulkWrite(
        rows.map(({ id, doc }) =>
          doc
            ? { replaceOne: { filter: { _id: id }, replacement: doc, upsert: true } }
            : { deleteOne: { filter: { _id: id } } },
        ),
        { ordered: false, timestamps: false },
      ),
    ),
  );
}

async function finish(id: Types.ObjectId, writes: Write[]) {
  try {
    await apply(writes);
  } catch (error) {
    // A duplicate can never succeed later. Set it aside instead of blocking the league.
    if ((error as { code?: number }).code === 11000) {
      await Journal.updateOne({ _id: id }, { $set: { failedAt: new Date() } });
    }
    throw error;
  }
  await Journal.deleteOne({ _id: id });
}

async function recover() {
  const pending = await Journal.find({ failedAt: null }).sort({ _id: 1 });
  for (const row of pending) await finish(row._id, row.writes as Write[]);
  checked = true;
}

// Runs one change at a time. The API is a single process, so checks made inside stay valid until
// the change is saved. Unfinished changes are always completed first.
export function exclusive<T>(work: () => Promise<T>): Promise<T> {
  const run = tail.then(async () => {
    if (!checked) await recover();
    return work();
  });

  tail = run.catch(() => undefined);

  return run;
}

export async function commit(writes: Write[]) {
  if (writes.length < 2) {
    await apply(writes);
    return;
  }
  const entry = await Journal.create({ writes });
  checked = false;
  await finish(entry._id, writes);
  checked = true;
}
