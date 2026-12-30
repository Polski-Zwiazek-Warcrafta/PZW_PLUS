import { mount } from '@vue/test-utils';
import { it, expect } from 'vitest';
import RankBadge from '../../../src/components/shared/RankBadge.vue';

it('it should show a rank abbreviation with an optional image and full name', async () => {
  const badge = mount(RankBadge, { props: { name: 'Ranga testowa', abbr: 'RT' } });
  expect(badge.attributes('title')).toBe('Ranga testowa');
  expect(badge.text()).toBe('RT');
  expect(badge.find('img').exists()).toBe(false);
  await badge.setProps({ image: '/rank.png' });
  expect(badge.get('img').attributes('src')).toBe('/rank.png');
});
