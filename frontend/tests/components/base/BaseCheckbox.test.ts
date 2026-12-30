import { mount } from '@vue/test-utils';
import { it, expect } from 'vitest';
import BaseCheckbox from '../../../src/components/base/BaseCheckbox.vue';

it('it should render the checkbox label and prevent changes when disabled', async () => {
  const box = mount(BaseCheckbox, { props: { modelValue: false }, slots: { default: 'Wiking' } });
  expect(box.text()).toBe('Wiking');
  const input = box.get('input');
  await input.setValue(true);
  await box.setProps({ disabled: true, modelValue: true });
  input.element.click();
  expect(input.element.checked).toBe(true);
  expect(box.emitted('update:modelValue')).toEqual([[true]]);
});
