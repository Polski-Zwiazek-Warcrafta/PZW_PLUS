import { mount, flushPromises } from '@vue/test-utils';
import { reactive } from 'vue';
import { it, expect, vi, beforeEach, afterEach } from 'vitest';
import { defaultSettings } from '@pzw/shared';
import TierPage from '../../src/pages/TierPage.vue';
import { receive } from '../support/live';

const mocks = vi.hoisted(() => ({ push: vi.fn(), auth: {} as Record<string, unknown> }));

vi.mock('vue-router', () => ({ useRouter: () => ({ push: mocks.push }) }));

vi.mock('../../src/stores/auth', () => ({ useAuth: () => mocks.auth }));

const person = { id: 'a'.repeat(24), nick: 'Wiking', race: 'Orki' };
const publicData = {
  season: 'Sezon 01',
  tiers: [
    { name: 'Blademaster', short: 'BM', players: [person] },
    { name: 'Peon', short: 'PE', players: [] },
  ],
};
const adminData = {
  ...publicData,
  tiers: [
    { ...publicData.tiers[0]!, players: [{ ...person, mmr: 1650.4 }] },
    { name: 'Bez rangi', short: '—', players: [{ ...person, id: 'b'.repeat(24), mmr: 5 }] },
  ],
};
const tiers = vi.fn();
const saveSettings = vi.fn();
let auth: { authenticated: boolean };

beforeEach(() => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    value: vi.fn(),
    configurable: true,
  });
  tiers.mockResolvedValue(adminData);

  saveSettings.mockImplementation(async (s) => s);

  auth = reactive({
    authenticated: false,
    tiers,
    settings: vi.fn().mockResolvedValue(defaultSettings),
    saveSettings,
  });
  mocks.auth = auth;

  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json(publicData)),
  );
});

afterEach(() => {
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

async function render() {
  const page = mount(TierPage);
  await flushPromises();
  return page;
}

it('it should show players a read-only tier list without ratings', async () => {
  const page = await render();
  expect(page.get('header').text()).toContain('1 gracz　/　2 rangi');
  expect(page.get('.tiers > li').text()).toBe('BMWiking, Orki');
  const chip = page.get('.people li');
  expect(chip.attributes('data-race')).toBe('Orki');
  expect(chip.attributes('title')).toBe('Orki');
  expect(page.findAll('button')).toHaveLength(0);
  expect(tiers).not.toHaveBeenCalled();
  page.unmount();
});

it('it should show ratings to the streamer on hover and link to the players page', async () => {
  auth.authenticated = true;
  const page = await render();
  expect(page.get('.people li').attributes('title')).toBe('Orki · MMR 1650');
  expect(page.get('header').text()).toContain('2 graczy　/　1 ranga');
  expect(page.findAll('.edit')).toHaveLength(1);
  await page.findAll('.commands button')[1]!.trigger('click');
  expect(mocks.push).toHaveBeenCalledWith('/gracze');
  page.unmount();
});

it('it should open the rank list or one rank and refresh the tiers after saving', async () => {
  auth.authenticated = true;
  const page = await render();
  await page.get('.commands button').trigger('click');
  await flushPromises();
  expect(page.get('dialog h2').text()).toBe('Rangi');
  await page.get('dialog header button').trigger('click');
  await page.get('.tiers .edit').trigger('click');
  await flushPromises();
  expect(page.get('dialog h2').text()).toBe('Edytuj rangę');
  await page.get('dialog form').trigger('submit');
  await flushPromises();
  expect(tiers).toHaveBeenCalledTimes(2);
  expect(page.find('dialog').exists()).toBe(false);
  expect(page.text()).toContain('Zapisano rangę');
  page.unmount();
});

it('it should remove ratings and controls as soon as the session ends', async () => {
  auth.authenticated = true;
  const page = await render();
  auth.authenticated = false;
  await flushPromises();
  expect(page.html()).not.toContain('1650');
  expect(page.find('.edit').exists()).toBe(false);
  page.unmount();
});

it('it should retry after a failed request', async () => {
  vi.mocked(fetch).mockRejectedValueOnce(new Error());
  const page = await render();
  expect(page.get('[role=alert]').text()).toBe('Nie udało się pobrać Tier Listy.');
  await page.get('section button').trigger('click');
  await flushPromises();
  expect(page.findAll('.tiers > li')).toHaveLength(2);
  page.unmount();
});

it('it should move players between ranks as soon as a result changes them', async () => {
  const page = mount(TierPage);
  await flushPromises();
  expect(page.findAll('.people')[0]!.text()).toContain('Wiking');
  const [first, last] = publicData.tiers;
  const moved = {
    ...publicData,
    tiers: [
      { ...first, players: [] },
      { ...last, players: [person] },
    ],
  };

  vi.mocked(fetch).mockImplementation(async () => Response.json(moved));

  receive('changed', 'league');
  await flushPromises();
  expect(page.findAll('.people')[1]!.text()).toContain('Wiking');
  page.unmount();
});
