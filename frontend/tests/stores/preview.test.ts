import { it, expect } from 'vitest';
import { createPinia } from 'pinia';
import { usePreview } from '../../src/stores/preview';

it('it should isolate role previews across app instances', () => {
  const store = usePreview(createPinia());
  store.streamer = false;
  expect(usePreview(createPinia()).streamer).toBe(true);
  expect(store.streamer).toBe(false);
});
