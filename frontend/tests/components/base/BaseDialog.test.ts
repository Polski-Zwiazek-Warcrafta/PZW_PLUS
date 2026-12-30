import { mount } from '@vue/test-utils';
import { it, expect, beforeEach, afterEach } from 'vitest';
import BaseDialog from '../../../src/components/base/BaseDialog.vue';

beforeEach(() => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value: function (this: HTMLDialogElement) {
      this.open = true;
    },
  });
});

afterEach(() => {
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
});

it('it should open a labelled dialog and support both escape and the close button', async () => {
  const modal = mount(BaseDialog, { props: { title: 'Dodaj gracza' }, slots: { default: 'Nick' } });
  expect(modal.attributes('open')).toBeDefined();
  expect(modal.attributes('aria-label')).toBe('Dodaj gracza');
  expect(modal.text()).toContain('Nick');
  await modal.trigger('cancel');
  await modal.get('[aria-label="Zamknij"]').trigger('click');
  expect(modal.emitted('close')).toHaveLength(2);
});
