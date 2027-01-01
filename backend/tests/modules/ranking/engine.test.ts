import { describe, expect, it } from 'vitest';
import {
  arrangeTeams,
  balanceMessage,
  balanceTeams,
  rateMatch,
  seasonPoints,
  winChance,
  type Player,
  type Side,
} from '../../../src/modules/ranking/engine.js';

const rules = { win: 3, bonus: 4, loss: -1 };

type Values = [mmr: number, deviation: number];

function team(prefix: string, values: Values[]): Player[] {
  return values.map(([mmr, deviation], i) => ({ id: prefix + i, mmr, deviation }));
}

function trio(mmr: number, deviation = 100): Values[] {
  return [
    [mmr, deviation],
    [mmr, deviation],
    [mmr, deviation],
  ];
}

function rate(a: Values[], b: Values[], winner: Side) {
  return rateMatch(team('a', a), team('b', b), winner, rules);
}

// Formulas copied literally from the Kalkulacja sheet, including its known errors.
function sheet(a: Values[], b: Values[], winner: Side): Values[] {
  const F8 = a.reduce((t, [, s]) => t + s ** 2, 0);
  const F15 = b.reduce((t, [, s]) => t + s ** 2, 0);
  const D8 = a.reduce((t, [m]) => t + m, 0);
  const D15 = b.reduce((t, [m]) => t + m, 0);
  const J7 = Math.sqrt(2 * 187.5 ** 2 + F8 + F15);
  const J8 = Math.exp(D8 / J7) + Math.exp(D15 / J7);
  const J12 = Math.exp(D8 / J7) / J8;
  const K12 = Math.exp(D15 / J7) / J8;
  const J17 = ((1 - J12) * F8) / J7;
  const K17 = (-K12 * F8) / J7;
  const J18 = ((Math.sqrt(F8) / J7) * J12 * (1 - J12) * F8) / J7 ** 2;
  const K18 = ((Math.sqrt(F15) / J7) * K12 * (1 - K12) * F15) / J7 ** 2;

  function apply(rows: Values[], total: number, omega: number, delta: number) {
    return rows.map(([m, s]): Values => [
      m + (s ** 2 / total) * omega,
      Math.max(s * Math.sqrt(1 - (s ** 2 / total) * delta), 80),
    ]);
  }

  const won = apply(winner === 'A' ? a : b, F8, J17, J18);
  const lost = apply(winner === 'A' ? b : a, F15, K17, K18);
  return winner === 'A' ? [...won, ...lost] : [...lost, ...won];
}

const mixedA: Values[] = [
  [1500, 150],
  [1200, 90],
  [1000, 80],
];
const mixedB: Values[] = [
  [1300, 120],
  [1250, 100],
  [1100, 170],
];

describe('rateMatch', () => {
  // Expected values come from a separate Python implementation of the corrected formulas.
  it.each<[string, Values[], Values[], Side, Values[]]>([
    [
      'a favourite win',
      trio(1260),
      trio(1200),
      'A',
      [...trio(1270.467444, 99.566275), ...trio(1189.532556, 99.566275)],
    ],
    [
      'an upset',
      trio(1260),
      trio(1200),
      'B',
      [...trio(1242.765709, 99.566275), ...trio(1217.234291, 99.566275)],
    ],
    [
      'different deviations with a team A win',
      trio(1200, 160),
      trio(1200, 80),
      'A',
      [...trio(1231.386835, 157.894134), ...trio(1192.153291, 80)],
    ],
    [
      'different deviations with a team B win',
      trio(1200, 160),
      trio(1200, 80),
      'B',
      [...trio(1168.613165, 157.894134), ...trio(1207.846709, 80)],
    ],
    [
      'mixed ratings with a team A win',
      mixedA,
      mixedB,
      'A',
      [
        [1526.32248, 148.73888],
        [1209.476093, 89.728333],
        [1007.487283, 80],
        [1283.153613, 119.225783],
        [1238.30112, 99.552401],
        [1066.190237, 167.791524],
      ],
    ],
    [
      'mixed ratings with a team B win',
      mixedA,
      mixedB,
      'B',
      [
        [1470.179838, 148.73888],
        [1189.264742, 89.728333],
        [991.517821, 80],
        [1319.084904, 119.225783],
        [1263.253405, 99.552401],
        [1138.302342, 167.791524],
      ],
    ],
  ])('it should rate all six players after %s', (_, a, b, winner, expected) => {
    const result = rate(a, b, winner);
    expect(result).toHaveLength(6);

    result.forEach((row, i) => {
      expect(row.after.mmr).toBeCloseTo(expected[i]![0], 5);
      expect(row.after.deviation).toBeCloseTo(expected[i]![1], 5);
    });
  });

  it.each<[string, Values[], Values[], Side]>([
    ['equal teams and a team A win', trio(1200), trio(1200), 'A'],
    ['equal teams and a team B win', trio(1200), trio(1200), 'B'],
    ['a favourite win by team A', trio(1400), trio(1200), 'A'],
    ['an upset by team A', trio(1200), trio(1400), 'A'],
  ])('it should match the sheet for %s', (_, a, b, winner) => {
    const expected = sheet(a, b, winner);

    rate(a, b, winner).forEach((row, i) => {
      expect(row.after.mmr).toBeCloseTo(expected[i]![0], 8);
      expect(row.after.deviation).toBeCloseTo(expected[i]![1], 8);
    });
  });

  it('it should match the sheet for winners when team A wins with different deviations', () => {
    const expected = sheet(mixedA, mixedB, 'A');

    rate(mixedA, mixedB, 'A')
      .slice(0, 3)
      .forEach((row, i) => {
        expect(row.after.mmr).toBeCloseTo(expected[i]![0], 8);
        expect(row.after.deviation).toBeCloseTo(expected[i]![1], 8);
      });
  });

  it('it should correct the inverted expectation when team B wins', () => {
    expect(sheet(trio(1260), trio(1200), 'B')[3]![0] - 1200).toBeCloseTo(10.47, 2);
    expect(rate(trio(1260), trio(1200), 'B')[3]!.after.mmr - 1200).toBeCloseTo(17.23, 2);
  });

  it('it should correct the K17 loss scaling for different deviations', () => {
    expect(sheet(trio(1200, 160), trio(1200, 80), 'B')[0]![0] - 1200).toBeCloseTo(-125.55, 2);
    expect(rate(trio(1200, 160), trio(1200, 80), 'B')[0]!.after.mmr - 1200).toBeCloseTo(-31.39, 2);
  });

  it('it should give the same result when both teams swap sides', () => {
    const direct = rate(mixedA, mixedB, 'B');
    const swapped = rate(mixedB, mixedA, 'A');

    [...swapped.slice(3), ...swapped.slice(0, 3)].forEach((row, i) => {
      expect(row.after.mmr).toBeCloseTo(direct[i]!.after.mmr, 8);
      expect(row.after.deviation).toBeCloseTo(direct[i]!.after.deviation, 8);
    });
  });

  it('it should keep the state before the match without changing the input', () => {
    const a = team('a', mixedA);
    const copy = structuredClone(a);
    const result = rateMatch(a, team('b', mixedB), 'A', rules);
    expect(a).toEqual(copy);

    expect(result[0]).toMatchObject({
      playerId: 'a0',
      side: 'A',
      points: 3,
      before: { mmr: 1500, deviation: 150 },
    });

    expect(result[3]).toMatchObject({ playerId: 'b0', side: 'B', points: -1 });
  });

  it.each<[string, number, number, Side, number]>([
    ['the favourite A', 1400, 1200, 'A', 3],
    ['the weaker team B', 1400, 1200, 'B', 4],
    ['the favourite B', 1200, 1400, 'B', 3],
    ['the weaker team A', 1200, 1400, 'A', 4],
  ])('it should award the right points when %s wins', (_, a, b, winner, win) => {
    const points = rate(trio(a), trio(b), winner).map((row) => row.points);
    expect(points).toEqual(
      winner === 'A' ? [win, win, win, -1, -1, -1] : [-1, -1, -1, win, win, win],
    );
  });

  it('it should stay finite for extreme rating gaps', () => {
    for (const winner of ['A', 'B'] as const)
      for (const row of rate(trio(1e6), trio(0), winner)) {
        expect(Number.isFinite(row.after.mmr)).toBe(true);
        expect(row.after.deviation).toBeGreaterThanOrEqual(80);
      }
  });

  it('it should reject incomplete teams, duplicates and invalid ratings', () => {
    const a = team('a', trio(1200));
    const b = team('b', trio(1200));

    expect(() => rateMatch(a.slice(1), b, 'A', rules)).toThrow(RangeError);

    expect(() => rateMatch(a, a, 'A', rules)).toThrow(RangeError);

    for (const broken of [{ mmr: NaN }, { deviation: Infinity }, { deviation: 79.9 }])
      expect(() => rateMatch([{ ...a[0]!, ...broken }, a[1]!, a[2]!], b, 'A', rules)).toThrow(
        RangeError,
      );
  });
});

describe('winChance', () => {
  it('it should match the normal distribution used by the sheet', () => {
    expect(winChance(team('a', trio(1200)), team('b', trio(1200)))).toBe(0.5);
    expect(winChance(team('a', trio(1260)), team('b', trio(1200)))).toBeCloseTo(0.690980396, 8);
    expect(winChance(team('a', mixedA), team('b', mixedB))).toBeCloseTo(0.549643787, 8);
    expect(winChance(team('a', trio(1400)), team('b', trio(1200)))).toBeCloseTo(0.951754045, 8);
  });

  it('it should stay within bounds for extreme gaps', () => {
    expect(winChance(team('a', trio(9000)), team('b', trio(0)))).toBe(1);
    expect(winChance(team('a', trio(0)), team('b', trio(9000)))).toBe(0);
  });
});

describe('balanceMessage', () => {
  it.each([
    [0.5, 'Można grać'],
    [0.5499, 'Można grać'],
    [0.4501, 'Można grać'],
    [0.55, 'Drużyna A – lekka przewaga'],
    [0.45, 'Drużyna B – lekka przewaga'],
    [0.5899, 'Drużyna A – lekka przewaga'],
    [0.4101, 'Drużyna B – lekka przewaga'],
    [0.59, 'Drużyna A – duża przewaga'],
    [0.41, 'Drużyna B – duża przewaga'],
    [0.65, 'Drużyna A – duża przewaga'],
    [0.35, 'Drużyna B – duża przewaga'],
    [1, 'Drużyna A – duża przewaga'],
    [0, 'Drużyna B – duża przewaga'],
  ])('it should describe a team A chance of %d as %s', (chance, message) => {
    expect(balanceMessage(chance)).toBe(message);
  });
});

describe('seasonPoints', () => {
  it.each<[number, number, number]>([
    [0.5, 3, 3],
    [0.59, 3, 3],
    [0.41, 3, 3],
    [0.65, 3, 3],
    [0.35, 3, 3],
    [0.6501, 3, 4],
    [0.3499, 4, 3],
    [0.9, 3, 4],
    [0.1, 4, 3],
  ])('it should reward only an upset for a team A chance of %d', (chance, winA, winB) => {
    expect(seasonPoints(chance, 'A', rules)).toEqual({ win: winA, loss: -1 });
    expect(seasonPoints(chance, 'B', rules)).toEqual({ win: winB, loss: -1 });
  });

  it('it should use the configured scoring', () => {
    expect(seasonPoints(0.9, 'B', { win: 5, bonus: 9, loss: -2 })).toEqual({ win: 9, loss: -2 });
  });
});

describe('balanceTeams', () => {
  function pool(mmr: number[]) {
    return mmr.map((value, i) => ({ id: 'p' + i, mmr: value, deviation: 100 }));
  }

  it('it should choose the split with the smallest difference', () => {
    const { teamA, teamB } = balanceTeams(pool([2000, 1000, 1100, 1900, 1500, 1500]));

    const total = (players: Player[]) => players.reduce((t, p) => t + p.mmr, 0);

    expect(Math.abs(total(teamA) - total(teamB))).toBe(0);

    expect(new Set([...teamA, ...teamB].map((p) => p.id)).size).toBe(6);
  });

  it('it should find each of the ten possible splits', () => {
    const found = new Set<string>();
    for (let i = 1; i < 6; i++)
      for (let j = i + 1; j < 6; j++) {
        const partners = [0, i, j];
        const mmr = [0, 1, 2, 3, 4, 5].map((n) => {
          const group = partners.includes(n)
            ? partners
            : [1, 2, 3, 4, 5].filter((k) => k !== i && k !== j);
          return (
            [1000, 1300, 1900][group.indexOf(n)]! +
            (group === partners ? 0 : [70, -30, -40][group.indexOf(n)]!)
          );
        });
        const { teamA } = balanceTeams(pool(mmr));

        found.add(teamA.map((p) => p.id).join());
      }
    expect(found.size).toBe(10);
  });

  it('it should resolve ties the same way for every selection order', () => {
    const players = pool([1200, 1200, 1200, 1200, 1200, 1200]);

    const ids = (rows: Player[]) => rows.map((p) => p.id);

    expect(ids(balanceTeams(players).teamA)).toEqual(['p0', 'p1', 'p2']);
    expect(balanceTeams([...players].reverse())).toEqual(balanceTeams(players));
  });

  it('it should reject anything other than six different players', () => {
    const players = pool([1, 2, 3, 4, 5, 6]);

    expect(() => balanceTeams(players.slice(1))).toThrow(RangeError);

    expect(() => balanceTeams([...players.slice(1), players[1]!])).toThrow(RangeError);
  });
});

describe('arrangeTeams', () => {
  const players = team('p', [
    [1000, 100],
    [1000, 100],
    [1000, 100],
    [1000, 100],
    [1000, 100],
    [1000, 100],
  ]);

  const ids = (rows: Player[]) => rows.map((p) => p.id).join(' ');

  it('it should keep the chosen sides and their order', () => {
    const result = arrangeTeams(players, ['p4', 'p0', 'p5', 'p3', 'p2', 'p1']);
    expect([ids(result.teamA), ids(result.teamB)]).toEqual(['p4 p0 p5', 'p3 p2 p1']);
    expect(result.manual).toBe(true);
  });

  it('it should not call the automatic split with swapped sides a manual one', () => {
    const result = arrangeTeams(players, ['p3', 'p4', 'p5', 'p0', 'p1', 'p2']);
    expect(ids(result.teamA)).toBe('p3 p4 p5');
    expect(result.manual).toBe(false);
  });

  it.each([[[]], [['p0', 'p1', 'p2', 'p3', 'p4', 'gone']], [['p0', 'p0', 'p2', 'p3', 'p4', 'p5']]])(
    'it should fall back to the automatic split for %j',
    (order) => {
      const automatic = { ...balanceTeams(players), manual: false };
      expect(arrangeTeams(players, order)).toEqual(automatic);
    },
  );
});
