import { mount, flushPromises } from '@vue/test-utils';
import { it, expect, vi, beforeEach, afterEach } from 'vitest';
import RankDialog from '../../../src/components/shared/RankDialog.vue';

const rank = { name: 'Blademaster', short: 'BM', threshold: 1600 };
const base = { rank: null, busy: false, error: '' };

beforeEach(() => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    value: vi.fn(),
    configurable: true,
  });
});

afterEach(() => {
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function upload(dialog: ReturnType<typeof mount>, type: string) {
  const input = dialog.get('[type=file]');
  Object.defineProperty(input.element, 'files', {
    configurable: true,
    value: [new File(['test'], 'rank', { type })],
  });
  await input.trigger('change');
  await flushPromises();
}

it('it should emit a trimmed new rank with a numeric threshold', async () => {
  const dialog = mount(RankDialog, { props: base });
  expect(dialog.get('h2').text()).toBe('Dodaj rangę');
  await dialog.get('form').trigger('submit');
  expect(dialog.get('[role=alert]').text()).toBe('Podaj próg MMR.');
  await dialog.get('[name=name]').setValue(' Peon ');
  await dialog.get('[name=short]').setValue('PE');
  await dialog.get('[name=threshold]').setValue('0');
  await dialog.get('form').trigger('submit');
  expect(dialog.emitted('save')).toEqual([[{ name: 'Peon', short: 'PE', threshold: 0 }]]);
});

it('it should prefill an existing rank and offer removal only when allowed', async () => {
  const dialog = mount(RankDialog, { props: { ...base, rank, error: 'Błąd' } });
  expect(dialog.get('h2').text()).toBe('Edytuj rangę');
  expect(dialog.get<HTMLInputElement>('[name=threshold]').element.value).toBe('1600');
  expect(dialog.get('[role=alert]').text()).toBe('Błąd');
  expect(dialog.find('.remove').exists()).toBe(false);
  await dialog.setProps({ removable: true });
  await dialog.get('.remove').trigger('click');
  expect(dialog.emitted('remove')).toHaveLength(1);
});

it('it should block every action while saving', async () => {
  const dialog = mount(RankDialog, { props: { ...base, rank, busy: true } });
  await dialog.get('form').trigger('submit');
  await dialog.get('header button').trigger('click');
  expect(dialog.emitted()).not.toHaveProperty('save');
  expect(dialog.emitted()).not.toHaveProperty('close');
  expect(dialog.get('[type=submit]').attributes('aria-busy')).toBe('true');
});

it('it should scale a selected image and allow removing it', async () => {
  const close = vi.fn();
  vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 256, height: 128, close }));
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    drawImage: vi.fn(),
  } as never);
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,x');
  const dialog = mount(RankDialog, { props: { ...base, rank } });
  await upload(dialog, 'image/png');
  expect(close).toHaveBeenCalled();
  await dialog.get('form').trigger('submit');
  expect(dialog.emitted('save')?.[0]).toEqual([{ ...rank, image: 'data:image/png;base64,x' }]);
  await dialog.get('.extras button').trigger('click');
  expect(dialog.find('.drop img').exists()).toBe(false);
});

it('it should reject unsupported and unreadable artwork', async () => {
  vi.stubGlobal('createImageBitmap', vi.fn().mockRejectedValue(new Error()));
  const dialog = mount(RankDialog, { props: base });
  await upload(dialog, 'text/plain');
  expect(dialog.get('[role=alert]').text()).toContain('PNG');
  await upload(dialog, 'image/png');
  expect(dialog.get('[role=alert]').text()).toBe('Nie udało się wczytać grafiki.');
});
