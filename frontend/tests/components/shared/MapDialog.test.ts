import MapDialog from '../../../src/components/shared/MapDialog.vue';
import { mount, flushPromises } from '@vue/test-utils';
import { it, expect, vi, beforeEach, afterEach } from 'vitest';

beforeEach(() => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    value: vi.fn(),
    configurable: true,
  });
});

afterEach(() => {
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const props = { map: null, error: '', busy: false };

it('it should trim the name and allow a photo to be added later', async () => {
  const page = mount(MapDialog, { props });
  expect(page.get('[type=submit]').attributes('disabled')).toBeDefined();
  await page.get('[name=name]').setValue(' Test ');
  await page.get('form').trigger('submit');
  expect(page.emitted('save')).toEqual([[{ name: 'Test', image: null }]]);
  await page.setProps({ busy: true });
  await page.get('form').trigger('submit');
  expect(page.emitted('save')).toHaveLength(1);
  page.unmount();
});

it('it should reject invalid files and handle a failed decode', async () => {
  const page = mount(MapDialog, { props });
  const drop = page.get('.drop');
  await drop.trigger('drop', {
    dataTransfer: { files: [new File(['test'], 'a.txt', { type: 'text/plain' })] },
  });
  expect(page.get('[role=alert]').text()).toContain('10 MB');
  vi.stubGlobal('createImageBitmap', vi.fn().mockRejectedValue(new Error()));
  await drop.trigger('drop', {
    dataTransfer: { files: [new File(['test'], 'a.png', { type: 'image/png' })] },
  });
  await flushPromises();
  expect(page.get('[role=alert]').text()).toContain('wczytać');
  page.unmount();
});

it('it should resize and preview a replacement thumbnail before saving', async () => {
  const page = mount(MapDialog, {
    props: { ...props, map: { name: 'Map', id: '1', image: null } },
  });
  const close = vi.fn();
  vi.stubGlobal(
    'createImageBitmap',
    vi.fn().mockResolvedValue({ width: 1536, height: 768, close }),
  );
  const drawImage = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    drawImage,
    fillRect: vi.fn(),
  } as never);
  const image = 'data:image/jpeg;base64,/9j/AAAA';
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(image);
  const input = page.get('[type=file]');
  Object.defineProperty(input.element, 'files', {
    value: [new File(['test'], 'a.webp', { type: 'image/webp' })],
  });
  await input.trigger('change');
  await flushPromises();
  expect(page.get('img').attributes('src')).toBe(image);
  expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 768, 384);
  expect(close).toHaveBeenCalledOnce();
  await page.get('form').trigger('submit');
  expect(page.emitted('save')).toEqual([[{ name: 'Map', image }]]);
  await page.get('.actions button').trigger('click');
  expect(page.emitted('close')).toHaveLength(1);
  page.unmount();
});
