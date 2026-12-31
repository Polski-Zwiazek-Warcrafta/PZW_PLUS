import mongoose, { Types } from 'mongoose';

// A small in-memory MongoDB collection. Tests run the real Mongoose models and the whole API on it,
// so no scenario ever needs the hosted database. It supports only what the application uses and
// throws on anything else, instead of silently returning a wrong answer.
type Doc = Record<string, unknown>;
type Index = { keys: string[]; partial: Doc | undefined };
type Store = { docs: Map<string, Doc>; indexes: Index[] };

const stores = new Map<string, Store>();
let failing: ((collection: string, operation: string) => boolean) | undefined;

function store(name: string) {
  const found: Store = stores.get(name) ?? { docs: new Map(), indexes: [] };
  stores.set(name, found);
  return found;
}

function plain(value: unknown): value is Doc {
  return (
    !!value &&
    typeof value === 'object' &&
    [Object.prototype, null].includes(Object.getPrototypeOf(value))
  );
}

function copy<T>(value: T): T {
  if (Array.isArray(value)) return Array.from(value, copy) as T;
  if (value instanceof Date) return new Date(value) as T;
  if (!plain(value)) return value;
  return Object.fromEntries(Object.entries(value).map(([key, v]) => [key, copy(v)])) as T;
}

function key(value: unknown) {
  if (value instanceof Types.ObjectId) return 'id:' + value.toHexString();
  if (value instanceof Date) return 'date:' + value.getTime();
  return typeof value + ':' + JSON.stringify(value ?? null);
}

function same(a: unknown, b: unknown) {
  return (a ?? null) === (b ?? null) || key(a ?? null) === key(b ?? null);
}

// Resolves a dotted path. Paths through an array return the values of all its elements.
function read(doc: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((value, part) => {
    if (Array.isArray(value)) return value.map((row) => read(row, part));
    return (value as Doc | undefined)?.[part];
  }, doc);
}

function compare(a: unknown, b: unknown) {
  const [x, y] = [a, b].map((value) =>
    value instanceof Types.ObjectId ? value.toHexString() : (value ?? -Infinity),
  ) as [number, number];
  return x < y ? -1 : x > y ? 1 : 0;
}

function test(value: unknown, condition: unknown): boolean {
  const values = Array.isArray(value) ? value : [value];
  if (!plain(condition) || !Object.keys(condition).some((name) => name.startsWith('$'))) {
    return values.some((row) => same(row, condition));
  }
  return Object.entries(condition).every(([operator, expected]) => {
    if (operator === '$in') {
      return (expected as unknown[]).some((row) => values.some((own) => same(own, row)));
    }
    if (operator === '$gt') return value != null && compare(value, expected) > 0;
    if (operator === '$type') {
      const type = value instanceof Types.ObjectId ? 'objectId' : typeof value;
      return type === expected;
    }
    throw new Error('Unsupported operator ' + operator);
  });
}

function matches(doc: Doc, filter: Doc = {}): boolean {
  return Object.entries(filter).every(([path, condition]) => {
    if (path === '$or') return (condition as Doc[]).some((row) => matches(doc, row));
    if (path.startsWith('$')) throw new Error('Unsupported operator ' + path);
    return test(read(doc, path), condition);
  });
}

function project(doc: Doc, projection: Doc | undefined) {
  const result = copy(doc);
  const paths = Object.entries(projection ?? {});
  if (!paths.length) return result;
  if (paths.some(([path, keep]) => path !== '_id' && keep)) {
    const names = paths.filter(([, keep]) => keep).map(([path]) => path.split('.')[0]!);
    return Object.fromEntries(
      Object.entries(result).filter(([name]) => names.includes(name) || name === '_id'),
    );
  }
  for (const [path] of paths) {
    const parts = path.split('.');
    const last = parts.pop()!;
    const parent = parts.length ? read(result, parts.join('.')) : result;
    if (plain(parent)) delete parent[last];
  }
  return result;
}

function write(name: string, doc: Doc) {
  const { docs, indexes } = store(name);
  const id = key(doc._id);
  for (const { keys, partial } of indexes) {
    if (partial && !matches(doc, partial)) continue;
    const clash = [...docs].some(
      ([other, row]) =>
        other !== id &&
        (!partial || matches(row, partial)) &&
        keys.every((path) => same(read(row, path), read(doc, path))),
    );
    if (clash) throw Object.assign(new Error('E11000 duplicate key ' + keys), { code: 11000 });
  }
  docs.set(id, copy(doc));
}

function change(doc: Doc, update: Doc, inserted: boolean) {
  const result = copy(doc);
  for (const [operator, values] of Object.entries(update)) {
    if (operator === '$setOnInsert' && !inserted) continue;
    if (!['$set', '$setOnInsert', '$unset', '$inc'].includes(operator)) {
      throw new Error('Unsupported update ' + operator);
    }
    for (const [path, value] of Object.entries(values as Doc)) {
      if (path.includes('.')) throw new Error('Unsupported path ' + path);
      if (operator === '$unset') delete result[path];
      else if (operator === '$inc') result[path] = Number(result[path] ?? 0) + Number(value);
      else result[path] = copy(value);
    }
  }
  return result;
}

type Options = {
  sort?: Record<string, number> | Map<string, number>;
  limit?: number;
  projection?: Doc;
  upsert?: boolean;
  returnDocument?: string;
};

function select(name: string, filter?: Doc, options: Options = {}) {
  const order =
    options.sort instanceof Map ? [...options.sort] : Object.entries(options.sort ?? {});
  const rows = [...store(name).docs.values()].filter((doc) => matches(doc, filter));

  rows.sort((a, b) =>
    order.reduce((n, [path, way]) => n || compare(read(a, path), read(b, path)) * way, 0),
  );

  return options.limit ? rows.slice(0, options.limit) : rows;
}

function update(name: string, filter: Doc, data: Doc, options: Options, many: boolean) {
  const rows = select(name, filter);
  const found = many ? rows : rows.slice(0, 1);
  if (!found.length && options.upsert) {
    const base = Object.fromEntries(Object.entries(filter).filter(([, value]) => !plain(value)));
    const doc = change({ _id: new Types.ObjectId(), ...base }, data, true);
    write(name, doc);
    return { before: null, after: doc, count: 0, upsertedId: doc._id };
  }
  const after = found.map((doc) => change(doc, data, false));

  after.forEach((doc) => write(name, doc));

  return { before: found[0] ?? null, after: after[0] ?? null, count: found.length };
}

function remove(name: string, rows: Doc[]) {
  for (const row of rows) store(name).docs.delete(key(row._id));
  return { acknowledged: true, deletedCount: rows.length };
}

const operations = {
  find(name: string, filter?: Doc, options?: Options) {
    const rows = select(name, filter, options).map((doc) => project(doc, options?.projection));
    return { toArray: async () => rows };
  },
  async findOne(name: string, filter?: Doc, options?: Options) {
    const [doc] = select(name, filter, options);
    return doc ? project(doc, options?.projection) : null;
  },
  async insertOne(name: string, doc: Doc) {
    if (store(name).docs.has(key(doc._id))) throw Object.assign(new Error(), { code: 11000 });
    write(name, doc);
    return { acknowledged: true, insertedId: doc._id };
  },
  async updateOne(name: string, filter: Doc, data: Doc, options: Options = {}) {
    const { count } = update(name, filter, data, options, false);
    return { acknowledged: true, matchedCount: count, modifiedCount: count };
  },
  async updateMany(name: string, filter: Doc, data: Doc, options: Options = {}) {
    const { count } = update(name, filter, data, options, true);
    return { acknowledged: true, matchedCount: count, modifiedCount: count };
  },
  async findOneAndUpdate(name: string, filter: Doc, data: Doc, options: Options = {}) {
    const { before, after } = update(name, filter, data, options, false);
    return copy(options.returnDocument === 'after' ? after : before);
  },
  async deleteOne(name: string, filter: Doc) {
    return remove(name, select(name, filter).slice(0, 1));
  },
  async deleteMany(name: string, filter: Doc) {
    return remove(name, select(name, filter));
  },
  async countDocuments(name: string, filter: Doc) {
    return select(name, filter).length;
  },
  async distinct(name: string, path: string, filter: Doc) {
    const values = select(name, filter).map((doc) => read(doc, path));
    return [...new Map(values.map((value) => [key(value), value])).values()];
  },
  async bulkWrite(name: string, rows: Record<string, { filter: Doc; replacement?: Doc }>[]) {
    let error: unknown;
    for (const row of rows) {
      const [kind, { filter, replacement }] = Object.entries(row)[0]!;
      if (kind === 'deleteOne') remove(name, select(name, filter).slice(0, 1));
      else if (kind === 'replaceOne') {
        try {
          write(name, { _id: filter._id, ...replacement });
        } catch (e) {
          // Like an unordered MongoDB bulk, the remaining writes are still applied.
          error = e;
        }
      } else throw new Error('Unsupported bulk ' + kind);
    }
    if (error) throw error;
    return { acknowledged: true };
  },
  async createIndex(name: string, keys: Doc, options: { unique?: boolean } & Doc = {}) {
    if (!options.unique) return;
    const index = {
      keys: Object.keys(keys),
      partial: options.partialFilterExpression as Doc | undefined,
    };
    const { indexes } = store(name);
    if (!indexes.some((row) => key(row) === key(index))) indexes.push(index);
  },
};

/** Replaces the storage of every Mongoose model in this process. */
export function useMemory() {
  const target = mongoose.Collection.prototype as unknown as Record<string, unknown>;
  for (const [operation, run] of Object.entries(operations)) {
    target[operation] = function (this: { name: string }, ...args: unknown[]) {
      if (failing?.(this.name, operation)) throw new Error('Storage failure');
      return (run as (...all: unknown[]) => unknown)(this.name, ...args);
    };
  }
}

export function clearMemory() {
  failing = undefined;
  for (const { docs } of stores.values()) docs.clear();
}

/** Makes chosen operations fail, like a lost connection in the middle of a change. */
export function failWhen(condition: typeof failing) {
  failing = condition;
}
