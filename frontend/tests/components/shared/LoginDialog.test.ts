import { mount, flushPromises } from '@vue/test-utils';
import { it, expect, vi, afterEach } from 'vitest';
import { createPinia } from 'pinia';
import LoginDialog from '../../../src/components/shared/LoginDialog.vue';

afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
});

it('it should mask credentials, show failures and emit success only after authentication', async () => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value: vi.fn(),
  });
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(
        Response.json({ token: 'token', role: 'superadmin', expiresAt: Date.now() + 60000 }),
      ),
  );
  const modal = mount(LoginDialog, { global: { plugins: [createPinia()] } });
  await modal.get('[name=login]').setValue('demo');
  const password = modal.get('input[type=password]');
  await password.setValue('bad');
  await modal.get('form').trigger('submit');
  await flushPromises();
  expect(modal.get('[role=alert]').text()).toContain('Nieprawidłowy');
  expect(modal.emitted('success')).toBeUndefined();
  await password.setValue('test');
  await modal.get('form').trigger('submit');
  await flushPromises();
  expect(modal.emitted('success')).toHaveLength(1);
  modal.unmount();
});

it('it should ignore backdrop clicks and cancel requests until the close button is pressed', async () => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value: vi.fn(),
  });
  const modal = mount(LoginDialog, { global: { plugins: [createPinia()] } });
  await modal.get('[name=login]').setValue('demo');
  await modal.trigger('click');
  const cancel = new Event('cancel', { cancelable: true });
  modal.element.dispatchEvent(cancel);
  expect(cancel.defaultPrevented).toBe(true);
  expect(modal.emitted('close')).toBeUndefined();
  expect(modal.get<HTMLInputElement>('input[name=login]').element.value).toBe('demo');
  expect(modal.text()).not.toContain('Wróć do rankingu');
  await modal.get('[aria-label="Zamknij"]').trigger('click');
  expect(modal.emitted('close')).toHaveLength(1);
  modal.unmount();
});
