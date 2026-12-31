import { mount } from '@vue/test-utils';
import { it, expect } from 'vitest';
import SeasonForm from '../../../src/components/shared/SeasonForm.vue';
const props = { suggestion: 'Sezon 01', busy: false, active: false, error: '' };

it.each(['', '0', '3', '7', '14', '16', '15.5'])(
  'it should block invalid finalist count %s before starting',
  async (value) => {
    const page = mount(SeasonForm, { props });
    await page.get('[name=finalists]').setValue(value);
    expect(page.get('#finalists-error').text()).toContain('podzielna przez 3');
    expect(page.get('button').attributes('disabled')).toBeDefined();
    await page.get('form').trigger('submit');
    expect(page.emitted('start')).toBeUndefined();
    await page.get('[name=finalists]').setValue(6);
    expect(page.find('[role=alert]').exists()).toBe(false);
    await page.get('form').trigger('submit');
    expect(page.emitted('start')).toEqual([[{ name: 'Sezon 01', finalists: 6, minimumGames: 40 }]]);
    page.unmount();
  },
);

it('it should validate inline data, accept zero games and block repeated submissions', async () => {
  const page = mount(SeasonForm, { props });
  expect(page.text()).toContain('Tych ustawień nie można zmieniać podczas trwania sezonu.');
  expect(page.find('[type=checkbox]').exists()).toBe(false);
  await page.get('[name=name]').setValue(' ');
  await page.get('[name=minimumGames]').setValue(-1);
  expect(page.findAll('[role=alert]')).toHaveLength(2);
  await page.get('[name=name]').setValue(' Test ');
  await page.get('[name=minimumGames]').setValue(0);
  await page.get('form').trigger('submit');
  expect(page.emitted('start')).toEqual([[{ name: 'Test', finalists: 15, minimumGames: 0 }]]);
  await page.setProps({ busy: true });
  await page.get('form').trigger('submit');
  await page.setProps({ busy: false, active: true });
  await page.get('form').trigger('submit');
  expect(page.emitted('start')).toHaveLength(1);
  page.unmount();
});
