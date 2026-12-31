import { mount } from '@vue/test-utils';
import { it, expect } from 'vitest';
import SignupControl from '../../../src/components/shared/SignupControl.vue';

it('it should switch its copy with the listening state and emit toggle', async () => {
  const control = mount(SignupControl, { props: { open: false } });
  expect(control.get('button').text()).toBe('Start zapisów');
  expect(control.get('small').text()).toBe('Lobby　/　Twitch');
  await control.get('button').trigger('click');
  expect(control.emitted('toggle')).toHaveLength(1);
  await control.setProps({ open: true });
  expect(control.get('button').text()).toBe('Zakończ zapisy');
  expect(control.get('small').text()).toContain('Nasłuchiwanie !join');
});

it.each([{ busy: true }, { disabled: true }])('it should block clicks for %j', async (props) => {
  const control = mount(SignupControl, { props: { open: false, ...props } });
  await control.get('button').trigger('click');
  expect(control.emitted('toggle')).toBeUndefined();
});
