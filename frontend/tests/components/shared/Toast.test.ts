import { mount } from '@vue/test-utils';
import { it, expect, vi, afterEach } from 'vitest';
import Toast from '../../../src/components/shared/Toast.vue';

afterEach(() => {
  vi.useRealTimers();
});

it('it should announce a toast and dismiss it after the timeout', () => {
  vi.useFakeTimers();
  const toast = mount(Toast, { slots: { default: 'Zapisano' } });
  expect(toast.attributes('role')).toBe('status');
  expect(toast.text()).toContain('Zapisano');
  vi.advanceTimersByTime(3199);
  expect(toast.emitted('close')).toBeUndefined();
  vi.advanceTimersByTime(1);
  expect(toast.emitted('close')).toHaveLength(1);
  toast.unmount();
});

it('it should clear the toast timer on manual dismissal and unmount', async () => {
  vi.useFakeTimers();
  const toast = mount(Toast);
  await toast.get('button').trigger('click');
  expect(toast.emitted('close')).toHaveLength(1);
  toast.unmount();
  expect(vi.getTimerCount()).toBe(0);
});
