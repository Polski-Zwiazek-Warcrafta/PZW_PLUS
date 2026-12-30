import { mount } from '@vue/test-utils';
import { it, expect } from 'vitest';
import RankingPage from '../../src/pages/RankingPage.vue';

it('it should render ranking search results and archive details', async () => {
  const page = mount(RankingPage);
  expect(page.text()).not.toMatch(/40 gier|TOP 4|4\/4|TOP 15|1893/);
  await page.get('input').setValue('rezun');
  expect(page.findAll('tbody tr')).toHaveLength(1);
  expect(page.get('tbody').text()).toContain('Rezun');
  await page.get('input').setValue('unknown');
  expect(page.text()).toContain('Brak wyników');
  await page.setProps({ archive: true });
  expect(page.text()).toContain('Mistrzowie');
  page.unmount();
});
