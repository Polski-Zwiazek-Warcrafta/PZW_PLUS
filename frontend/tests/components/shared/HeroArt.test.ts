import { mount } from '@vue/test-utils';
import { it, expect } from 'vitest';
import HeroArt from '../../../src/components/shared/HeroArt.vue';

it('it should render all five decorative hero layers in order', () => {
  const art = mount(HeroArt);
  expect(art.attributes('aria-hidden')).toBe('true');

  expect(art.findAll('img').map((img) => img.attributes('src')?.split('/').pop())).toEqual([
    'wieza.png',
    'drzewiec.png',
    'ogien.png',
    'graczreakcja.png',
    'peon.png',
  ]);
});
