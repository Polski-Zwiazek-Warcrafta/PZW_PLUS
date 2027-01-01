import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import HomePage from '../../src/pages/HomePage.vue';
import { receive } from '../support/live';
import { stats, video } from '../support/data';

const links = { Twitch: 'https://twitch.tv/test', Discord: '', YouTube: '', Liquipedia: '' };
let answers: Record<string, unknown>;

beforeEach(() => {
  answers = { '/api/stats': stats, '/api/video': video, '/api/community': links };

  vi.stubGlobal(
    'fetch',
    vi.fn(async (path: string) =>
      path in answers ? Response.json(answers[path]) : new Response(null, { status: 503 }),
    ),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

async function render() {
  const page = mount(HomePage, { global: { stubs: { RouterLink: RouterLinkStub } } });
  await flushPromises();
  return page;
}

it('it should show the season with its real numbers and lead to the details', async () => {
  const page = await render();
  expect(page.get('h1').text()).toBe('Sezon 01');

  expect(page.findAll('.tile').map((tile) => tile.text())).toEqual([
    'Gracze3Ranking',
    'Rozegrane mecze4Statystyki',
  ]);

  expect(page.findAllComponents(RouterLinkStub).map((link) => link.props('to'))).toEqual([
    '/ranking',
    '/lobby',
    '/ranking',
    '/statystyki',
  ]);

  expect(page.text()).not.toContain('Podgląd');
  page.unmount();
});

it('it should show the newest video and only the filled community links', async () => {
  const page = await render();
  expect(page.get('.video').text()).toContain('Bedzie nerf w 2027?');

  expect(page.findAll('.video .social a').map((a) => a.attributes('href'))).toEqual([
    'https://twitch.tv/test',
  ]);

  page.unmount();
});

it('it should show the totals of all seasons between seasons', async () => {
  answers['/api/stats'] = { ...stats, season: null, players: 0, matches: 0 };
  answers['/api/stats?scope=all'] = { ...stats, season: null, players: 35, matches: 214 };
  const page = await render();
  expect(page.get('h1').text()).toBe('PZW+');

  expect(page.findAll('.tile b').map((b) => b.text())).toEqual(['35', '214']);

  page.unmount();
});

it('it should keep the page usable when every source fails', async () => {
  answers = {};
  const page = await render();

  expect(page.findAll('.tile b').map((b) => b.text())).toEqual(['—', '—']);

  expect(page.find('.video').exists()).toBe(false);
  expect(page.text()).not.toContain('Linki społeczności');
  page.unmount();
});

it('it should hide the video block when the channel has no video', async () => {
  answers['/api/video'] = null;
  const page = await render();
  expect(page.find('.video').exists()).toBe(false);

  expect(page.findAll('.tile b').map((b) => b.text())).toEqual(['3', '4']);

  // The links do not disappear together with the video.
  expect(page.text()).toContain('Linki społeczności');
  expect(page.findAll('.social a')).toHaveLength(1);
  page.unmount();
});

it('it should show no links section when nothing is filled in', async () => {
  answers['/api/video'] = null;
  answers['/api/community'] = { ...links, Twitch: '' };
  const page = await render();
  expect(page.text()).not.toContain('Linki społeczności');
  expect(page.find('.social').exists()).toBe(false);
  page.unmount();
});

it('it should follow new results and links and keep them during an outage', async () => {
  const page = await render();
  answers['/api/stats'] = { ...stats, matches: 9 };
  answers['/api/community'] = { ...links, Discord: 'https://discord.gg/test' };
  receive('changed', 'league');
  await flushPromises();
  answers = {};
  receive('changed', 'league');
  await flushPromises();
  expect(page.findAll('.tile b')[1]!.text()).toBe('9');
  expect(page.findAll('.social a')).toHaveLength(2);
  page.unmount();
});
