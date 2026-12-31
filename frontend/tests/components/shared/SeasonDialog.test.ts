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

it('it should validate team size and emit valid settings without a map selector', async () => {
  const wrapper = mount(SeasonDialog, {
    props: { busy: false, error: '' },
  });
  const form = wrapper.get('form');
  await form.trigger('submit');
  expect(wrapper.get('[role=alert]').text()).toContain('nazwę');
  await wrapper.get('[name=name]').setValue(' Test ');
  await wrapper.get('[name=finalists]').setValue('7');
  await form.trigger('submit');
  expect(wrapper.emitted('start')).toBeUndefined();
  await wrapper.get('[name=finalists]').setValue('12');
  expect(wrapper.find('[type=checkbox]').exists()).toBe(false);
  await form.trigger('submit');
  expect(wrapper.emitted('start')).toEqual([[{ name: 'Test', finalists: 12, minimumGames: 40 }]]);
  await wrapper.setProps({ busy: true });
  await form.trigger('submit');
  expect(wrapper.emitted('start')).toHaveLength(1);
  wrapper.unmount();
});
