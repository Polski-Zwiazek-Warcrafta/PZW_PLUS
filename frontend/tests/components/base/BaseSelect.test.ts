import { mount } from '@vue/test-utils';
import { it, expect } from 'vitest';
import BaseSelect from '../../../src/components/base/BaseSelect.vue';

it('it should select the current race and emit changes', async () => {
  const select = mount(BaseSelect, {
    props: { label: 'Rasa', options: ['Orki', 'Ludzie'], modelValue: 'Ludzie' },
  });
  expect(select.get('select').element.value).toBe('Ludzie');
  await select.get('select').setValue('Orki');
  expect(select.emitted('update:modelValue')).toEqual([['Orki']]);
});
