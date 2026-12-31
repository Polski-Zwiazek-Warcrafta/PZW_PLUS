import { mount } from '@vue/test-utils';
import { expect, it } from 'vitest';
import PageHead from '../../../src/components/shared/PageHead.vue';

it('it should show the season, the subtitle and actions', () => {
  const page = mount(PageHead, {
    props: { title: 'Mecze', season: 'Sezon 01' },
    slots: { default: 'Opis', actions: '<button>Dodaj</button>' },
  });
  expect(page.get('small').text()).toBe('Sezon 01　/　Panel streamera');
  expect(page.get('h1').text()).toBe('Mecze');
  expect(page.get('p').text()).toBe('Opis');
  expect(page.get('button').text()).toBe('Dodaj');
});

it('it should leave out missing parts', () => {
  const page = mount(PageHead, { props: { title: 'Mecze', season: null, place: 'Liga' } });
  expect(page.get('small').text()).toBe('Liga');
  expect(page.find('p').exists()).toBe(false);
});
