import { expect, it, vi } from 'vitest';
import { createFeed, feedUrl, newestVideo } from '../../../src/modules/video/feed.js';

function entry(id: string, title: string, date: string, kind = 'watch?v=') {
  return `<entry><yt:videoId>${id}</yt:videoId><title>${title}</title>
    <link rel="alternate" href="https://www.youtube.com/${kind}${id}"/>
    <published>${date}</published></entry>`;
}

const older = entry('aaaaaaaaaaa', 'Older', '2026-12-30T10:00:00+00:00');
const newer = entry('bbbbbbbbbbb', 'Orc &amp; Elf &#39;26', '2026-12-31T10:00:00+00:00');
const short = entry('ccccccccccc', 'Short', '2027-01-01T10:00:00+00:00', 'shorts/');
const channel = '<feed><title>KroLu</title><published>2022-07-26T12:04:36+00:00</published>';

it('it should find the newest regular video regardless of the order', () => {
  expect(newestVideo(channel + older + short + newer)).toEqual({
    id: 'bbbbbbbbbbb',
    title: "Orc & Elf '26",
    date: '2026-12-31T10:00:00+00:00',
  });
});

it('it should use a Short only when there is nothing else', () => {
  expect(newestVideo(channel + short)?.id).toBe('ccccccccccc');
});

it.each(['', channel, channel + entry('bad id', 'x', '2026-12-31'), '<html>error</html>'])(
  'it should find no video in %j',
  (xml) => {
    expect(newestVideo(xml)).toBeNull();
  },
);

it('it should ask YouTube once and pick up a new video after ten minutes', async () => {
  let time = 1_000_000;
  const load = vi.fn(async () => new Response(channel + older));
  const latest = createFeed(load, () => time);
  const [first, second] = await Promise.all([latest(), latest()]);
  expect([first?.title, second?.title]).toEqual(['Older', 'Older']);
  expect(load).toHaveBeenCalledExactlyOnceWith(feedUrl, expect.anything());

  load.mockImplementation(async () => new Response(channel + older + newer));

  time += 10 * 60_000 - 1;
  expect((await latest())?.title).toBe('Older');
  time += 1;
  expect((await latest())?.id).toBe('bbbbbbbbbbb');
  expect(load).toHaveBeenCalledTimes(2);
});

it('it should keep the last video during an outage and retry after a minute', async () => {
  let time = 1_000_000;
  const load = vi.fn(async () => new Response(channel + older));
  const latest = createFeed(load, () => time);
  await latest();
  time += 10 * 60_000;
  load.mockRejectedValueOnce(new Error('offline'));
  expect((await latest())?.title).toBe('Older');
  load.mockResolvedValueOnce(new Response(null, { status: 500 }));
  time += 60_000;
  expect((await latest())?.title).toBe('Older');
  time += 59_999;
  await latest();
  expect(load).toHaveBeenCalledTimes(3);
});

it('it should report no video when YouTube has never answered', async () => {
  const latest = createFeed(async () => new Response('<feed></feed>'));
  expect(await latest()).toBeNull();
});
