import { mount } from '@vue/test-utils';
import { it, expect, beforeEach, afterEach, vi } from 'vitest';
import SeasonDialog from '../../../src/components/shared/SeasonDialog.vue';

beforeEach(() => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value: vi.fn(),
  });
});

afterEach(() => {
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
});

it('it should validate team size and emit only selected maps and valid settings', async () => {
  const wrapper = mount(SeasonDialog, {
    props: { busy: false, error: '', maps: [{ id: 'a'.repeat(24), name: 'Map' }] },
  });
  const form = wrapper.get('form');
  await form.trigger('submit');
  expect(wrapper.get('[role=alert]').text()).toContain('nazwę');
  await wrapper.get('[name=name]').setValue(' Test ');
  await wrapper.get('[name=finalists]').setValue('7');
  await form.trigger('submit');
  expect(wrapper.emitted('start')).toBeUndefined();
  await wrapper.get('[name=finalists]').setValue('12');
  await wrapper.get('[type=checkbox]').setValue(false);
  await form.trigger('submit');
  expect(wrapper.emitted('start')).toEqual([
    [{ name: 'Test', finalists: 12, minimumGames: 40, mapIds: [] }],
  ]);
  await wrapper.setProps({ busy: true });
  await form.trigger('submit');
  expect(wrapper.emitted('start')).toHaveLength(1);
  wrapper.unmount();
});
