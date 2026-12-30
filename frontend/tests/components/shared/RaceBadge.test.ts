import { mount } from '@vue/test-utils';
import { it, expect } from 'vitest';
import { raceSchema } from '@pzw/shared';
import RaceBadge from '../../../src/components/shared/RaceBadge.vue';

it.each(raceSchema.options)('it should display the race and its color selector for %s', (race) => {
  const badge = mount(RaceBadge, { props: { race } });
  expect(badge.text()).toBe(race);
  expect(badge.attributes('data-race')).toBe(race);
});
