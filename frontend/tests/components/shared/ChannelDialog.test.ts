import { mount } from '@vue/test-utils';
import { expect, it } from 'vitest';
import ChannelDialog from '../../../src/components/shared/ChannelDialog.vue';
import { useDialogs } from '../../support/data';

useDialogs();

it('it should accept a channel address and send only the channel name', async () => {
  const page = mount(ChannelDialog);
  expect(page.get('h2').text()).toBe('Połącz kanał');
  expect(page.text()).toContain('Klucz transmisji i hasło nie są potrzebne.');
  await page.get('input').setValue('https://www.twitch.tv/KroLu');
  await page.get('form').trigger('submit');
  expect(page.emitted('save')).toEqual([['krolu']]);
});

it('it should explain an invalid name and show server errors', async () => {
  const page = mount(ChannelDialog, { props: { channel: 'krolu', error: 'Błąd' } });
  expect(page.get('h2').text()).toBe('Zmień kanał');
  expect(page.get<HTMLInputElement>('input').element.value).toBe('krolu');
  expect(page.get('[role=alert]').text()).toBe('Błąd');
  await page.get('input').setValue('a b');
  await page.get('form').trigger('submit');
  expect(page.get('[role=alert]').text()).toContain('Podaj nazwę kanału');
  expect(page.emitted('save')).toBeUndefined();
});

it('it should stay open while busy and close otherwise', async () => {
  const page = mount(ChannelDialog, { props: { channel: 'krolu', busy: true } });
  await page.get('header button').trigger('click');
  await page.get('form').trigger('submit');
  expect(page.emitted()).not.toHaveProperty('close');
  expect(page.emitted('save')).toBeUndefined();
  await page.setProps({ busy: false });
  await page.get('.actions button').trigger('click');
  expect(page.emitted('close')).toHaveLength(1);
});
