import { mount } from '@vue/test-utils';
import { expect, it } from 'vitest';
import TeamsDialog from '../../../src/components/shared/TeamsDialog.vue';
import { finals, id, useDialogs } from '../../support/data';

useDialogs();

const { finalists, candidates, teams } = finals;
const ids = candidates.map((row) => row.id);

function render(props = {}) {
  return mount(TeamsDialog, { props: { finalists, candidates, teams: [], ...props } });
}

type Page = ReturnType<typeof render>;

const picked = (page: Page) =>
  page.findAll('select').map((field) => (field.element as HTMLSelectElement).value);

async function name(page: Page, ...names: string[]) {
  for (const [i, value] of names.entries()) await page.findAll('li input')[i]!.setValue(value);
}

it('it should build teams from finalists only and require every place', async () => {
  const page = render();
  expect(page.get('small').text()).toContain('6 finalistów　/　2 drużyny');
  expect(page.get('[type=submit]').text()).toBe('Generuj 1 spotkanie');
  expect(page.get('select').text()).not.toContain('Gal');
  expect(page.get('.free').text()).toBe('Bez drużyny: Ala, Bob, Cez, Dan, Ewa, Fil');

  await page.get('form').trigger('submit');
  expect(page.get('[role=alert]').text()).toBe('Nazwij każdą drużynę.');
  await name(page, 'Wilki', ' wilki ');
  await page.get('form').trigger('submit');
  expect(page.get('[role=alert]').text()).toBe('Każda drużyna musi mieć inną nazwę.');
  await name(page, ' Wilki ', 'Koboldy');
  await page.get('form').trigger('submit');
  expect(page.get('[role=alert]').text()).toBe('Wybierz trzech graczy do każdej drużyny.');
  expect(page.emitted('save')).toBeUndefined();

  for (const [i, field] of page.findAll('select').entries()) await field.setValue(ids[i]);
  expect(page.find('.free').exists()).toBe(false);
  await page.get('form').trigger('submit');
  expect(page.emitted('save')).toEqual([
    [
      {
        teams: [
          { name: 'Wilki', players: ids.slice(0, 3) },
          { name: 'Koboldy', players: ids.slice(3, 6) },
        ],
      },
    ],
  ]);
});

it('it should swap players instead of using anyone twice', async () => {
  const page = render({ teams });
  const [first] = page.findAll('select');
  expect(first!.text()).toContain('Dan (Koboldy)');
  await first!.setValue(ids[3]);

  expect(picked(page)).toEqual([3, 1, 2, 0, 4, 5].map((i) => ids[i]));

  await first!.setValue('');
  expect(page.text()).toContain('Bez drużyny: Dan');
});

it('it should offer league players as reserves for a missing finalist', async () => {
  const page = render({ teams });
  const [reserve] = page.findAll('.reserve');
  await reserve!.trigger('click');
  expect(reserve!.attributes('aria-pressed')).toBe('true');
  await page.get('select').setValue(ids[6]);
  expect(reserve!.attributes('disabled')).toBeDefined();
  expect(page.findAll('select')[3]!.text()).not.toContain('Rezerwowi');
  // The reserve keeps being listed after moving to the other team.
  await page.findAll('.reserve')[1]!.trigger('click');
  await page.findAll('select')[3]!.setValue(ids[6]);
  expect(picked(page)[3]).toBe(id('7'));
  await page.get('form').trigger('submit');
  expect(page.emitted('save')).toHaveLength(1);
});

it('it should edit saved teams, show a failure and wait for the server', async () => {
  const page = render({ teams, error: 'Spróbuj ponownie.' });
  expect(page.get('[type=submit]').text()).toBe('Zapisz składy');
  expect(page.text()).toContain('Wpisane wyniki zostają przy drużynach.');
  expect(page.get('[role=alert]').text()).toBe('Spróbuj ponownie.');
  await page.setProps({ busy: true });
  await page.get('form').trigger('submit');
  await page.get('header button').trigger('click');
  expect(page.emitted()).not.toHaveProperty('save');
  expect(page.emitted()).not.toHaveProperty('close');
  await page.setProps({ busy: false });
  await page.get('.actions button').trigger('click');
  expect(page.emitted('close')).toHaveLength(1);
});
