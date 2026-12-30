import { mount, flushPromises } from '@vue/test-utils';
import { createPinia } from 'pinia';

import { it, expect, vi, beforeEach, afterEach } from 'vitest';
import GalleryPage from '../../src/pages/GalleryPage.vue';

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn());
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value: function (this: HTMLDialogElement) {
      this.open = true;
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
});

async function gallery() {
  const wrapper = mount(GalleryPage, { global: { plugins: [createPinia()] } });

  const click = async (name: string) => {
    await wrapper
      .findAll('button')
      .find((b) => b.text() === name)!
      .trigger('click');

    await flushPromises();
  };

  return { wrapper, click };
}

it('it should filter players and disable selection during registration', async () => {
  const { wrapper, click } = await gallery();
  await wrapper.get('select').setValue('Orki');
  expect(wrapper.findAll('tbody tr')).toHaveLength(1);
  await click('Start zapisów');
  expect(wrapper.get('input[type=checkbox]').attributes('disabled')).toBeDefined();
  await click('Zakończ zapisy');
  await wrapper.get('input[type=checkbox]').setValue(true);
  expect(wrapper.text()).toContain('2 z 6');
  await click('Reset wyboru');
  await click('Potwierdź');
  expect(wrapper.text()).toContain('0 z 6');
  wrapper.unmount();
});

it('it should add and edit a preview player without writing to the API', async () => {
  const { wrapper, click } = await gallery();
  await click('Dodaj gracza');
  await wrapper.get('dialog input').setValue('TestPlayer');
  await wrapper.get('form').trigger('submit');
  expect(wrapper.get('tbody').text()).toContain('TestPlayer');
  await click('Edytuj');
  await wrapper.get('dialog input').setValue('OtherPlayer');
  await wrapper.get('form').trigger('submit');
  expect(wrapper.get('tbody').text()).toContain('OtherPlayer');
  expect(fetch).not.toHaveBeenCalled();
  wrapper.unmount();
});
