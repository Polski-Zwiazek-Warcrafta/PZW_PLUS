import { mount } from '@vue/test-utils';
import { it, expect, beforeEach, afterEach } from 'vitest';
import ConfirmDialog from '../../../src/components/shared/ConfirmDialog.vue';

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

it.each(['Anuluj', '×', 'Usuń'])(
  'it should emit only the intended action for %s',
  async (label) => {
    const modal = mount(ConfirmDialog, { props: { title: 'Usunąć lobby?', action: 'Usuń' } });

    await modal
      .findAll('button')
      .find((b) => b.text() === label)!
      .trigger('click');

    expect(modal.emitted(label === 'Usuń' ? 'confirm' : 'close')).toHaveLength(1);
    expect(modal.emitted(label === 'Usuń' ? 'close' : 'confirm')).toBeUndefined();
  },
);
