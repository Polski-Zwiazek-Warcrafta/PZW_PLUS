import { mount, flushPromises } from '@vue/test-utils';
import { it, expect, vi, afterEach } from 'vitest';
import RankingPage from '../../src/pages/RankingPage.vue';

it('it should render ranking search results and archive details', async () => {
  const page = mount(RankingPage);
  expect(page.text()).not.toMatch(/40 gier|TOP 4|4\/4|TOP 15|1893/);
  await page.get('input').setValue('rezun');
  expect(page.findAll('tbody tr')).toHaveLength(1);
  expect(page.get('tbody').text()).toContain('Rezun');
  await page.get('input').setValue('unknown');
  expect(page.text()).toContain('Brak wyników');
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      Response.json([
        {
          name: 'Winter',
          id: '1',
          minimumGames: 12,
          result: { team: 'Blue', players: ['A', 'B', 'C'], losses: 1 },
          ranking: [
            {
              place: 1,
              nick: 'Test',
              race: 'Orki',
              points: 4,
              rank: 'King',
              wins: 12,
              losses: 0,
            },
          ],
        },
      ]),
    ),
  );
  await page.setProps({ archive: true });
  await flushPromises();
  expect(page.text()).toContain('Mistrzowie');
  expect(page.text()).toContain('King');
  expect(page.text()).toContain('100,0%');
  page.unmount();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

it('it should show an empty archive without preview players', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json([])));
  const page = mount(RankingPage, { props: { archive: true } });
  await flushPromises();
  expect(page.text()).toContain('Brak zakończonych');
  expect(page.text()).not.toContain('Wiking');
  page.unmount();
});
