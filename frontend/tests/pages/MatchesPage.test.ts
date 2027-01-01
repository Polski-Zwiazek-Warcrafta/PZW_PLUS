import { flushPromises, mount } from '@vue/test-utils';
import { reactive } from 'vue';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import MatchesPage from '../../src/pages/MatchesPage.vue';
import { receive } from '../support/live';
import { id, match, useDialogs } from '../support/data';

const auth = reactive({
  authenticated: true,
  matches: vi.fn(),
  setWinner: vi.fn(),
  removeMatch: vi.fn(),
});

vi.mock('../../src/stores/auth', () => ({ useAuth: () => auth }));

useDialogs();

const older = { ...match, id: id('e'), number: 6, map: 'Feralas', winner: 'B' as const };
const list = { season: 'Sezon 01', editable: true, matches: [match, older] };
const undone = { ...list, matches: [{ ...match, winner: null }, older] };

const scroll = vi.fn();

beforeEach(() => {
  Element.prototype.scrollIntoView = scroll.mockReset();
  auth.authenticated = true;
  auth.matches.mockReset().mockResolvedValue(list);
  auth.setWinner.mockReset().mockResolvedValue(undone);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

async function render(props = {}) {
  const page = mount(MatchesPage, { props });
  await flushPromises();
  return page;
}

it('it should show the newest match with points, rating and deviation changes', async () => {
  const page = await render();
  expect(page.get('.page-head').text()).toContain('2 zatwierdzone spotkania');
  expect(page.findAll('tbody tr')[1]!.text()).toBe('#601FeralasDrużyna BZapisany');
  const details = page.get('.details').text();
  expect(details).toContain('Mecz #7');
  expect(details).toContain('Drużyna A　/　Zwycięstwo');
  expect(details).toContain('+3 pkt');
  expect(details).toContain('+7 MMR');
  expect(details).toContain('−7 MMR');
  expect(details).toContain('Dewiacja 100 → 98');
});

it('it should show a chosen match and filter them by map, player or number', async () => {
  const page = await render();
  expect(page.text()).not.toMatch(/Kolejny mecz|Tura/);
  await page.findAll('tbody tr button')[1]!.trigger('click');
  expect(page.get('.details h2').text()).toBe('Mecz #6');
  for (const [text, count] of [
    ['gnoll', 1],
    ['ala', 2],
    ['#7', 1],
    ['nobody', 0],
  ] as const) {
    await page.get('.filter').setValue(text);
    expect(page.findAll('tbody tr button')).toHaveLength(count);
  }
  expect(page.text()).toContain('Brak pasujących meczów');
  expect(page.find('.details').exists()).toBe(false);
});

it('it should undo a result and record the right winner', async () => {
  const page = await render();
  await page.get('.undo').trigger('click');
  expect(page.get('dialog').text()).toContain('Mecz #7　/　Gnoll Wood　/　Wygrana A');
  await page.get('dialog .primary').trigger('click');
  await flushPromises();
  expect(auth.setWinner).toHaveBeenCalledWith(match.id, null);
  expect(page.find('dialog').exists()).toBe(false);
  expect(page.get('tbody tr').text()).toContain('Bez wyniku');
  auth.setWinner.mockResolvedValue(list);
  await page.findAll('.sides button')[1]!.trigger('click');
  expect(page.get('dialog').text()).toContain('Drużyna B　/　Dan　/　Ewa　/　Fil');
  await page.get('dialog .primary').trigger('click');
  await flushPromises();
  expect(auth.setWinner).toHaveBeenLastCalledWith(match.id, 'B');
});

it.each([
  ['stale_match', 'Mecz zmienił się', 2],
  ['no_league_season', 'tylko w fazie ligi', 1],
  ['Unavailable', 'Nie udało się zapisać zmian', 1],
])('it should explain the refusal %s', async (reason, copy, loads) => {
  auth.setWinner.mockRejectedValue(new Error(reason));
  const page = await render();
  await page.get('.undo').trigger('click');
  await page.get('dialog .primary').trigger('click');
  await flushPromises();
  expect(page.get('dialog [role=alert]').text()).toContain(copy);
  expect(auth.matches).toHaveBeenCalledTimes(loads);
  await page.get('dialog header button').trigger('click');
  expect(page.find('dialog').exists()).toBe(false);
});

it('it should keep a frozen season read-only', async () => {
  auth.matches.mockResolvedValue({ ...list, editable: false });
  const page = await render();
  expect(page.find('.undo').exists()).toBe(false);
  expect(page.get('.details').text()).toContain('Liga jest zamknięta');
});

it('it should describe an empty history and retry a failed request', async () => {
  auth.matches
    .mockRejectedValueOnce(new Error())
    .mockResolvedValueOnce({ season: null, editable: false, matches: [] });
  const page = await render();
  expect(page.get('[role=alert]').text()).toBe('Nie udało się pobrać meczów.');
  await page.get('section button').trigger('click');
  await flushPromises();
  expect(page.text()).toContain('Brak rozegranych meczów');
});

it('it should show players the history without ratings and correction buttons', async () => {
  auth.authenticated = false;
  const request = vi.fn(async () => Response.json(list));
  vi.stubGlobal('fetch', request);
  const page = await render();
  expect(request).toHaveBeenCalledWith('/api/matches', expect.anything());
  expect(auth.matches).not.toHaveBeenCalled();
  expect(page.get('.page-head').text()).not.toContain('Panel streamera');
  expect(page.get('.details').text()).toContain('+3 pkt');
  expect(page.get('.details').text()).not.toMatch(/MMR|Dewiacja|Cofnij|Usuń|Liga jest zamknięta/);
  expect(page.find('.details button').exists()).toBe(false);
  page.unmount();
});

it('it should drop ratings from the screen when the session ends', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json(list)),
  );

  const page = await render();
  await page.get('.undo').trigger('click');
  expect(page.text()).toContain('MMR');
  auth.authenticated = false;
  await flushPromises();
  expect(page.text()).not.toContain('MMR');
  expect(page.find('dialog').exists()).toBe(false);
  page.unmount();
});

it('it should remove a match only after a confirmation', async () => {
  auth.removeMatch.mockReset().mockResolvedValue({ ...list, matches: [older] });
  const page = await render();
  await page.get('.remove').trigger('click');
  expect(page.get('dialog').text()).toContain('Mecz #7　/　Gnoll Wood　/　Wygrana A');
  expect(page.get('dialog').text()).toContain('Tego nie można cofnąć.');
  await page.findAll('dialog .actions button')[0]!.trigger('click');
  expect(auth.removeMatch).not.toHaveBeenCalled();
  await page.get('.remove').trigger('click');
  await page.findAll('dialog .actions button')[1]!.trigger('click');
  await flushPromises();
  expect(auth.removeMatch).toHaveBeenCalledExactlyOnceWith(match.id);
  expect(page.find('dialog').exists()).toBe(false);
  expect(page.get('.details h2').text()).toBe('Mecz #6');
  expect(page.findAll('tbody tr')).toHaveLength(1);
});

it('it should keep the confirmation open after a failed removal', async () => {
  auth.removeMatch.mockReset().mockRejectedValue(new Error('missing_match'));
  const page = await render();
  await page.get('.remove').trigger('click');
  await page.findAll('dialog .actions button')[1]!.trigger('click');
  await flushPromises();
  expect(page.get('dialog [role=alert]').text()).toContain('Mecz zmienił się');
  expect(auth.matches).toHaveBeenCalledTimes(2);
});

it('it should not offer removal in a closed league', async () => {
  auth.matches.mockResolvedValue({ ...list, editable: false });
  const page = await render();
  expect(page.find('.remove').exists()).toBe(false);
});

it('it should open the match chosen on another page and scroll to it', async () => {
  const page = await render({ number: 6 });
  expect(page.get('.details h2').text()).toBe('Mecz #6');
  expect(scroll.mock.contexts).toEqual([page.get('.current').element]);
  await page.findAll('tbody tr button')[0]!.trigger('click');
  expect(page.get('.details h2').text()).toBe('Mecz #7');
  await page.get('.filter').setValue('nobody');
  await page.setProps({ number: 7 });
  await page.setProps({ number: 6 });
  await flushPromises();
  expect(page.get('.details h2').text()).toBe('Mecz #6');
});

it('it should scroll to the details when they are below the list', async () => {
  const offset = vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return this.classList.contains('details') ? 500 : 0;
  });
  const page = await render({ number: 6 });
  expect(scroll.mock.contexts.at(-1)).toBe(page.get('.details').element);
  offset.mockRestore();
});

it('it should show the newest match when the chosen one does not exist', async () => {
  const page = await render({ number: 99 });
  expect(page.get('.details h2').text()).toBe('Mecz #7');
  expect(scroll).not.toHaveBeenCalled();
});

it('it should show a new match at once and keep an open dialog with its match', async () => {
  const page = await render();
  const newer = { ...match, id: id('9'), number: 8, map: 'Murgul Oasis' };
  auth.matches.mockResolvedValue({ ...list, matches: [newer, ...list.matches] });
  await page.get('.undo').trigger('click');
  receive('changed', 'league');
  await flushPromises();
  expect(page.get('tbody tr').text()).toContain('#8');
  expect(page.get('dialog').text()).toContain('Mecz #7');
  auth.matches.mockRejectedValue(new Error());
  receive('changed', 'league');
  await flushPromises();
  expect(page.get('tbody tr').text()).toContain('#8');
  page.unmount();
});
