import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, expect, it, vi } from 'vitest';
import CloseSeasonDialog from '../../../src/components/shared/CloseSeasonDialog.vue';
import { finals, useDialogs } from '../../support/data';

const auth = vi.hoisted(() => ({ adminRequest: vi.fn(), changeSeason: vi.fn() }));

vi.mock('../../../src/stores/auth', () => ({ useAuth: () => auth }));

useDialogs();

const done = { ...finals, champion: 1, score: { A: 2, B: 3 } };

beforeEach(() => {
  auth.adminRequest.mockReset().mockResolvedValue(done);
  auth.changeSeason.mockReset().mockResolvedValue({ ok: true });
});

async function render() {
  const page = mount(CloseSeasonDialog, { props: { id: '1', name: 'Sezon 01' } });
  await flushPromises();
  return page;
}

it('it should show the champions from the final and close the season once', async () => {
  const page = await render();
  expect(page.get('h3').text()).toBe('Koboldy');
  expect(page.text()).toContain('Dan　/　Ewa　/　Fil');
  expect(page.text()).toContain('3 : 2');
  void page.get('.primary').trigger('click');
  void page.get('.primary').trigger('click');
  await flushPromises();
  expect(auth.changeSeason).toHaveBeenCalledExactlyOnceWith('1', { action: 'close' });
  expect(page.emitted('closed')).toHaveLength(1);
});

it('it should require a finished final', async () => {
  auth.adminRequest.mockResolvedValue(finals);
  const page = await render();
  expect(page.text()).toContain('Najpierw rozegraj finał do trzech zwycięstw.');
  expect(page.find('.primary').exists()).toBe(false);
  await page.get('.actions button').trigger('click');
  expect(page.emitted('close')).toHaveLength(1);
});

it('it should retry a failed request', async () => {
  auth.adminRequest.mockRejectedValueOnce(new Error());
  const page = await render();
  expect(page.get('[role=alert]').text()).toBe('Nie udało się pobrać wyniku finału.');
  await page.findAll('button')[1]!.trigger('click');
  await flushPromises();
  expect(page.get('h3').text()).toBe('Koboldy');
});

it.each([
  ['unfinished_finals', 'Finały zmieniły się w międzyczasie.'],
  ['Unavailable', 'Nie udało się zakończyć sezonu.'],
])('it should explain the failure %s', async (reason, copy) => {
  auth.changeSeason.mockRejectedValue(new Error(reason));
  const page = await render();
  await page.get('.primary').trigger('click');
  await flushPromises();
  expect(page.get('[role=alert]').text()).toContain(copy);
  expect(page.emitted('closed')).toBeUndefined();
});
