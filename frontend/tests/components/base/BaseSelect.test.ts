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

it('it should show a placeholder that cannot be selected and pass attributes on', () => {
  const select = mount(BaseSelect, {
    props: { label: 'Rasa', options: ['Orki'], placeholder: 'Wybierz rasę', modelValue: '' },
    attrs: { name: 'race', disabled: true },
  });
  const option = select.get('option');
  expect(option.text()).toBe('Wybierz rasę');
  expect(option.attributes('disabled')).toBeDefined();
  expect(select.get('select').attributes()).toMatchObject({ name: 'race', disabled: '' });
  expect(select.get('label').attributes('name')).toBeUndefined();
});
