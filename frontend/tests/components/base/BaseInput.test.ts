import { mount } from '@vue/test-utils';
import { it, expect } from 'vitest';
import BaseInput from '../../../src/components/base/BaseInput.vue';

it('it should forward numeric constraints to the input and emit a numeric value', async () => {
  const field = mount(BaseInput, {
    props: { label: 'Dewiacja', modelValue: 100 },
    attrs: { type: 'number', min: 80, required: true },
  });
  const input = field.get('input');
  expect(field.get('label').text()).toBe('Dewiacja');
  expect(input.element.value).toBe('100');
  await input.setValue('79');
  expect(input.element.validity.rangeUnderflow).toBe(true);
  expect(field.emitted('update:modelValue')?.[0]).toEqual([79]);
  await input.setValue('');
  expect(input.element.validity.valueMissing).toBe(true);
});

it('it should keep a numeric nickname as text', async () => {
  const field = mount(BaseInput, { props: { label: 'Nick' } });
  await field.get('input').setValue('007');
  expect(field.emitted('update:modelValue')).toEqual([['007']]);
});
