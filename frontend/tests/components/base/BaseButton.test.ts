import { mount } from '@vue/test-utils';
import { it, expect, vi } from 'vitest';
import BaseButton from '../../../src/components/base/BaseButton.vue';

it('it should prevent additional button clicks while saving and restore the label', async () => {
  const onClick = vi.fn();
  const button = mount(BaseButton, {
    props: { tone: 'primary' },
    attrs: { onClick },
    slots: { default: 'Zapisz' },
  });
  expect(button.classes()).toContain('primary');
  expect(button.attributes('type')).toBe('button');
  button.element.click();
  await button.setProps({ busy: true });
  expect(button.text()).toBe('Zapisywanie…');
  expect(button.attributes('aria-busy')).toBe('true');
  button.element.click();
  expect(onClick).toHaveBeenCalledTimes(1);
  await button.setProps({ busy: false });
  expect(button.text()).toBe('Zapisz');
  button.element.click();
  expect(onClick).toHaveBeenCalledTimes(2);
});

it('it should respect explicit disabled and submit attributes', () => {
  const button = mount(BaseButton, { attrs: { disabled: true, type: 'submit' } });
  expect(button.attributes('disabled')).toBeDefined();
  expect(button.attributes('type')).toBe('submit');
});
