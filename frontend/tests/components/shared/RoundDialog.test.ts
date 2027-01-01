import { mount, RouterLinkStub } from '@vue/test-utils';
import { expect, it } from 'vitest';
import type { FinalsGame } from '@pzw/shared';
import RoundDialog from '../../../src/components/shared/RoundDialog.vue';
import { finals, id, useDialogs } from '../../support/data';

useDialogs();

const teams = ['Wilki', 'Koboldy', 'Smoki'];
const matches: FinalsGame[] = [
  { id: id('a'), a: 0, b: 1, winner: 'B', map: 'Feralas' },
  { id: id('b'), a: 1, b: 2, winner: null, map: null },
];

function render(props = {}) {
  return mount(RoundDialog, {
    props: {
      title: 'Faza grupowa',
      description: 'Opis',
      teams,
      matches,
      maps: finals.maps,
      editable: true,
      ...props,
    },
    global: { stubs: { RouterLink: RouterLinkStub } },
  });
}

type Page = ReturnType<typeof render>;

const open = (page: Page, number: number, word = 'Wpisz') =>
  page.get(`[aria-label="${word} wynik, mecz ${number}"]`).trigger('click');

const click = (page: Page, text: string) =>
  page
    .findAll('button')
    .find((button) => button.text() === text)!
    .trigger('click');

it('it should show viewers results without any controls', () => {
  const page = render({ editable: false });
  const rows = page.findAll('tbody tr').map((row) => row.text());
  expect(rows[0]).toContain('Wilki　/　Koboldy');
  expect(rows[0]).toContain('Feralas');
  expect(rows[0]).toContain('0 : 1');
  expect(rows[1]).toContain('—');
  expect(page.find('tbody :is(button, select)').exists()).toBe(false);
});

it('it should save, correct and clear a result', async () => {
  const page = render();
  await open(page, 2);
  await click(page, 'Smoki');
  await open(page, 1, 'Popraw');
  const current = page.findAll('.choice button').find((button) => button.text() === 'Koboldy')!;
  expect(current.attributes('disabled')).toBeDefined();
  await click(page, 'Wilki');
  await click(page, 'Usuń wynik');
  expect(page.emitted('save')).toEqual([
    [id('b'), 'B', false],
    [id('a'), 'A', false],
    [id('a'), null, false],
  ]);
  const saved = matches.map((match) => ({ ...match, winner: 'A' as const }));
  await page.setProps({ matches: saved });
  expect(page.find('.choice').exists()).toBe(false);
});

it('it should keep the open row during a refresh and repeat the change after a warning', async () => {
  const page = render();
  await open(page, 1, 'Popraw');
  await click(page, 'Wilki');

  await page.setProps({ matches: matches.map((match) => ({ ...match })), warning: id('a') });

  expect(page.get('.choice [role=alert]').text()).toContain('usunie późniejsze wyniki');
  await click(page, 'Zmień i usuń');
  expect(page.emitted('save')!.at(-1)).toEqual([id('a'), 'A', true]);
});

it('it should allow only the next game of a series and none after the third win', async () => {
  const page = render({ matches: finals.final, series: true });
  expect(page.findAll('tbody tr')[0]!.text()).toContain('Koboldy');
  expect(page.find('[aria-label="Wpisz wynik, mecz 2"]').exists()).toBe(true);
  expect(page.find('[aria-label="Wpisz wynik, mecz 3"]').exists()).toBe(false);
  expect(page.findAll('select')).toHaveLength(5);
  const won = finals.final.map((game, i) => ({ ...game, winner: i < 3 ? ('A' as const) : null }));
  await page.setProps({ matches: won });

  expect(page.findAll('.tools button').map((button) => button.text())).toEqual(
    Array(3).fill('Popraw'),
  );

  // Games that will not be played need no map.
  expect(page.findAll('select')).toHaveLength(3);
});

it('it should move on, show a failure and lock itself while saving', async () => {
  const page = render({ next: 'Kolejna runda', error: 'Błąd' });
  await click(page, 'Kolejna runda');
  expect(page.emitted('next')).toHaveLength(1);
  expect(page.get('[role=alert]').text()).toBe('Błąd');
  await page.setProps({ busy: true });
  await page.get('header button').trigger('click');
  expect(page.emitted('close')).toBeUndefined();
  await page.setProps({ busy: false });
  await click(page, 'Zamknij');
  expect(page.emitted('close')).toHaveLength(1);
});

it('it should choose, change and clear a map from the list', async () => {
  const page = render();
  const [first, second] = page.findAll('select');

  const shown = (field = second!) => (field.element as HTMLSelectElement).value;

  expect(shown(first)).toBe(id('d'));

  expect(second!.findAll('option').map((option) => option.text())).toEqual([
    'Wybierz mapę',
    'Feralas',
    'Murgul Oasis',
  ]);

  await first!.setValue('');
  await second!.setValue(id('e'));

  expect(page.emitted('map')).toEqual([
    [id('a'), null],
    [id('b'), id('e')],
  ]);

  // The choice stays visible while saving and returns to the saved map after a failure.
  await page.setProps({ busy: true });
  expect(shown()).toBe(id('e'));
  expect(second!.attributes('disabled')).toBeDefined();
  await page.setProps({ busy: false, error: 'Błąd' });
  expect(shown()).toBe('');
});

it('it should keep a map removed from the library and lead to an empty one', async () => {
  const page = render({ maps: [{ id: id('e'), name: 'Murgul Oasis' }] });
  const field = page.get('select').element as HTMLSelectElement;
  expect(field.selectedOptions[0]!.text).toBe('Feralas');
  expect(page.findComponent(RouterLinkStub).exists()).toBe(false);
  await page.setProps({ maps: [] });
  expect(page.getComponent(RouterLinkStub).props('to')).toBe('/mapy');
});
