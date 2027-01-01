import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { publicFinalsSchema, type AdminFinals } from '@pzw/shared';
import CloseSeasonDialog from '../../src/components/shared/CloseSeasonDialog.vue';
import RoundDialog from '../../src/components/shared/RoundDialog.vue';
import TeamsDialog from '../../src/components/shared/TeamsDialog.vue';
import FinalsPage from '../../src/pages/FinalsPage.vue';
import { useAuth } from '../../src/stores/auth';
import { finals, id, useDialogs } from '../support/data';

useDialogs();

let state: AdminFinals;
let answer: (path: string, options: RequestInit) => Response | undefined;
let page: ReturnType<typeof mount>;

beforeEach(() => {
  setActivePinia(createPinia());
  state = structuredClone(finals);
  answer = () => undefined;

  vi.stubGlobal(
    'fetch',
    vi.fn(
      async (path: string, options: RequestInit) =>
        answer(path, options) ??
        Response.json(path.startsWith('/api/admin') ? state : publicFinalsSchema.parse(state)),
    ),
  );
});

afterEach(() => {
  page.unmount();
  vi.unstubAllGlobals();
});

async function render(admin = true) {
  if (admin) {
    useAuth().session = { role: 'superadmin', expiresAt: Date.now() + 60000, token: 't' };
  }
  page = mount(FinalsPage, { global: { stubs: { RouterLink: RouterLinkStub } } });
  await flushPromises();
}

async function click(text: string) {
  await page
    .findAll('button')
    .filter((button) => button.text() === text)
    .at(-1)!
    .trigger('click');

  await flushPromises();
}

const sent = (method: string) =>
  vi
    .mocked(fetch)
    .mock.calls.filter(([, options]) => options?.method === method)
    .map(([path, options]) => [path, options?.body]);

it('it should show viewers the table and the final without streamer controls', async () => {
  await render(false);
  expect(page.get('.page-head').text()).toContain('Warcraft III');
  expect(page.get('.page-head').text()).toContain(
    'Faza grupowa zakończona　/　2 drużyny　/　1 mecz BO1',
  );
  expect(page.get('.versus strong').text()).toBe('0 : 1');
  expect(page.get('.versus').text()).toContain('Ala　/　Bob　/　Cez');
  expect(page.findAll('.boards table')[0]!.text()).toContain('Awans');
  expect(page.findAll('.boards table')[1]!.text()).toContain('Gnoll Wood');

  expect(page.findAll('.tools button').map((button) => button.text())).toEqual(['Grupa BO1']);

  await click('Grupa BO1');
  expect(page.getComponent(RoundDialog).props('editable')).toBe(false);
});

it.each([
  ['league', true, 'Finały jeszcze się nie zaczęły'],
  ['finals', false, 'Składy finałowe wkrótce'],
  ['finals', true, 'Wybierz finalistów i ułóż drużyny'],
] as const)('it should describe the %s phase before the teams', async (phase, admin, copy) => {
  Object.assign(state, { phase, teams: [], standings: [], rounds: [], final: [], score: null });
  await render(admin);
  expect(page.get('section h2').text()).toBe(copy);
  expect(page.findComponent(RouterLinkStub).exists()).toBe(phase === 'league');
});

it('it should save the first teams and show the group', async () => {
  const empty = { ...state, teams: [], standings: [], rounds: [], final: [], score: null };
  const full = state;
  state = empty;
  await render();
  await click('Ułóż drużyny');
  const teams = [{ name: 'A', players: [] }];
  answer = (_path, { method }) => (method === 'PUT' ? Response.json(full) : undefined);
  page.getComponent(TeamsDialog).vm.$emit('save', { teams });
  await flushPromises();
  expect(sent('PUT')).toEqual([['/api/admin/finals/teams', JSON.stringify({ teams })]]);
  expect(page.findComponent(TeamsDialog).exists()).toBe(false);
  expect(page.get('[role=status]').text()).toContain('Spotkania gotowe');
  // The old message stays away after another dialog.
  await click('Składy');
  await click('Anuluj');
  expect(page.find('[role=status]').exists()).toBe(false);
});

it('it should enter the next result of the final', async () => {
  await render();
  await click('Wpisz wynik');
  await page.get('[aria-label="Wpisz wynik, mecz 2"]').trigger('click');
  await click('Wilki');
  expect(sent('PUT')).toEqual([
    [`/api/admin/finals/matches/${finals.final[1]!.id}/winner`, '{"winner":"A","discard":false}'],
  ]);
});

it('it should ask before a correction removes later results', async () => {
  await render();
  answer = (_path, { method, body }) =>
    method === 'PUT' && !String(body).includes('true')
      ? Response.json({ error: 'later_results' }, { status: 409 })
      : undefined;
  await click('Grupa BO1');
  await page.get('[aria-label="Popraw wynik, mecz 1"]').trigger('click');
  await click('Usuń wynik');
  expect(page.get('dialog [role=alert]').text()).toContain('usunie późniejsze wyniki');
  await click('Zmień i usuń');
  expect(sent('PUT').at(-1)![1]).toBe('{"winner":null,"discard":true}');
});

it('it should lead through the tie-break to the final', async () => {
  const matches = [{ id: id('f'), a: 0, b: 1, winner: null, map: null }];
  state.rounds.push({ teams: [0, 1], slots: 1, matches });
  await render();
  await click('Grupa BO1');
  await click('Kolejna runda');
  expect(page.get('dialog h2').text()).toBe('Dogrywka　/　BO1');
  expect(page.get('dialog p').text()).toBe(
    'Runda 1　•　2 drużyny walczą o ostatnie miejsce w finale.',
  );
  await click('Wielki finał');
  expect(page.get('dialog h2').text()).toBe('Wielki finał　/　BO5');
});

it('it should save the map chosen from the list', async () => {
  await render();
  expect(page.text()).not.toContain('Losuj mapę');
  await click('Wpisz wynik');
  state.final[2]!.map = 'Murgul Oasis';
  await page.get('[aria-label="Mapa, mecz 3"]').setValue(id('e'));
  await flushPromises();

  expect(sent('PUT')).toEqual([
    [`/api/admin/finals/matches/${finals.final[2]!.id}/map`, JSON.stringify({ map: id('e') })],
  ]);

  expect(page.findAll('.boards table')[1]!.text()).toContain('Murgul Oasis');
});

it('it should explain that the chosen map is gone', async () => {
  await render();

  answer = (_path, { method }) =>
    method === 'PUT' ? Response.json({ error: 'missing_map' }, { status: 404 }) : undefined;

  await click('Grupa BO1');
  await page.get('dialog select').setValue(id('e'));
  await flushPromises();
  expect(page.get('dialog [role=alert]').text()).toBe('Tej mapy już nie ma. Wybierz inną.');
  expect((page.get('dialog select').element as HTMLSelectElement).value).toBe(id('d'));
});

it('it should name the champions and close the season', async () => {
  Object.assign(state, { champion: 1, score: { A: 0, B: 3 } });
  await render();
  expect(page.get('.champion').text()).toBe('Mistrzowie: Koboldy');
  expect(page.get('.tools .primary').text()).toBe('Zakończ sezon');
  await click('Zakończ sezon');
  const dialog = page.getComponent(CloseSeasonDialog);
  expect(dialog.props()).toEqual({ id: id('a'), name: 'Sezon 01' });
  state.phase = 'closed';
  dialog.vm.$emit('closed');
  await flushPromises();
  expect(page.get('[role=status]').text()).toContain('Sezon zapisany w Historii');

  expect(page.findAll('.tools button').map((button) => button.text())).toEqual(['Grupa BO1']);
});

it('it should retry a failed request', async () => {
  answer = () => new Response(null, { status: 503 });
  await render(false);
  expect(page.get('[role=alert]').text()).toBe('Nie udało się pobrać finałów.');
  answer = () => undefined;
  await click('Spróbuj ponownie');
  expect(page.find('.versus').exists()).toBe(true);
});
