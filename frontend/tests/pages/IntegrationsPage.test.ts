import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import IntegrationsPage from '../../src/pages/IntegrationsPage.vue';
import { useDialogs } from '../support/data';

const auth = vi.hoisted(() => ({
  integrations: vi.fn(),
  connectChannel: vi.fn(),
  disconnectChannel: vi.fn(),
}));

vi.mock('../../src/stores/auth', () => ({ useAuth: () => auth }));

vi.mock('../../src/api/client', () => ({ seasonName: async () => 'Sezon 01' }));

useDialogs();

const row = { platform: 'twitch', channel: 'krolu', status: 'connected' };

beforeEach(() => {
  vi.useFakeTimers();
  auth.integrations.mockReset().mockResolvedValue([row]);
  auth.connectChannel.mockReset().mockResolvedValue([{ ...row, status: 'connecting' }]);
  auth.disconnectChannel.mockReset().mockResolvedValue([]);
});

afterEach(() => {
  vi.useRealTimers();
});

async function render() {
  const page = mount(IntegrationsPage, { global: { stubs: { RouterLink: RouterLinkStub } } });
  await flushPromises();
  return page;
}

it.each([
  ['connected', 'Połączono', 'Odbiera wiadomości'],
  ['connecting', 'Łączenie…', 'Nie odbiera'],
  ['missing', 'Nie znaleziono kanału', 'Nie odbiera'],
])('it should describe the chat state %s', async (status, label, copy) => {
  auth.integrations.mockResolvedValue([{ ...row, status }]);
  const page = await render();
  expect(page.get('header').text()).toContain('Sezon 01');
  expect(page.get('.twitch header').text()).toContain(label);
  expect(page.get('.twitch dl').text()).toContain('krolu');
  expect(page.get('.twitch dl').text()).toContain(copy);
  expect(page.get('.youtube').text()).toContain('Brak kanału');
  page.unmount();
});

it('it should connect the first channel and follow its state', async () => {
  auth.integrations.mockResolvedValue([]);
  const page = await render();
  expect(page.get('.twitch').text()).toContain('Brak kanału');
  await page.get('.twitch button').trigger('click');
  await page.get('dialog input').setValue('@KroLu');
  await page.get('dialog form').trigger('submit');
  await flushPromises();
  expect(auth.connectChannel).toHaveBeenCalledWith('twitch', 'krolu');
  expect(page.find('dialog').exists()).toBe(false);
  expect(page.get('.twitch').text()).toContain('Łączenie…');
  auth.integrations.mockResolvedValue([row]);
  await vi.advanceTimersByTimeAsync(3000);
  expect(page.get('.twitch').text()).toContain('Połączono');
  page.unmount();
  const calls = auth.integrations.mock.calls.length;
  await vi.advanceTimersByTimeAsync(9000);
  expect(auth.integrations).toHaveBeenCalledTimes(calls);
});

it('it should confirm disconnecting and keep the dialog after a failure', async () => {
  auth.disconnectChannel.mockRejectedValueOnce(new Error());
  const page = await render();
  await page.get('.twitch .danger').trigger('click');
  await page.get('dialog .danger').trigger('click');
  await flushPromises();
  expect(page.get('dialog [role=alert]').text()).toContain('Nie udało się zapisać zmian');
  await page.get('dialog .danger').trigger('click');
  await flushPromises();
  expect(auth.disconnectChannel).toHaveBeenLastCalledWith('twitch');
  expect(page.find('dialog').exists()).toBe(false);
  expect(page.get('.twitch').text()).toContain('Niepołączono');
  page.unmount();
});

it('it should retry the first request and warn about a lost connection later', async () => {
  auth.integrations.mockRejectedValueOnce(new Error());
  const page = await render();
  expect(page.get('[role=alert]').text()).toBe('Nie udało się pobrać konfiguracji.');
  await page.get('section button').trigger('click');
  await flushPromises();
  expect(page.find('[role=alert]').exists()).toBe(false);
  auth.integrations.mockRejectedValueOnce(new Error());
  await vi.advanceTimersByTimeAsync(3000);
  expect(page.get('[role=alert]').text()).toContain('Brak połączenia');
  expect(page.get('.twitch').text()).toContain('krolu');
  page.unmount();
});

it.each([
  ['connected', 'Połączono', 'Odbiera podczas zapisów'],
  ['waiting', 'Brak transmisji', 'Czat połączy się sam'],
  ['key', 'Brak klucza API', 'YOUTUBE_API_KEY'],
  ['quota', 'Limit wyczerpany', 'około 9:00'],
])('it should describe the YouTube state %s', async (status, label, copy) => {
  auth.integrations.mockResolvedValue([row, { platform: 'youtube', channel: '@kroluyt', status }]);
  const page = await render();
  expect(page.get('.youtube header').text()).toContain(label);
  expect(page.get('.youtube').text()).toContain('@kroluyt');
  expect(page.get('.youtube').text()).toContain(copy);
  expect(page.get('.twitch').text()).not.toContain(copy);
  page.unmount();
});

it('it should connect and disconnect YouTube separately', async () => {
  const youtube = { platform: 'youtube', channel: '@kroluyt', status: 'connecting' };
  auth.connectChannel.mockResolvedValue([row, youtube]);
  auth.disconnectChannel.mockResolvedValue([row]);
  const page = await render();
  await page.get('.youtube button').trigger('click');
  expect(page.get<HTMLInputElement>('dialog input').element.value).toBe('');
  await page.get('dialog input').setValue('@KroLuYT');
  await page.get('dialog form').trigger('submit');
  await flushPromises();
  expect(auth.connectChannel).toHaveBeenCalledWith('youtube', '@kroluyt');
  await page.get('.youtube .danger').trigger('click');
  expect(page.get('dialog h2').text()).toBe('Rozłączyć YouTube?');
  await page.get('dialog .danger').trigger('click');
  await flushPromises();
  expect(auth.disconnectChannel).toHaveBeenCalledWith('youtube');
  expect(page.get('.twitch').text()).toContain('krolu');
  expect(page.get('.youtube').text()).toContain('Niepołączono');
  page.unmount();
});
