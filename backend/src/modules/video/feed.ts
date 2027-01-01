import { videoSchema, type Video } from '@pzw/shared';

// The public feed of https://www.youtube.com/@KroLuYT. It needs no API key.
export const feedUrl =
  'https://www.youtube.com/feeds/videos.xml?channel_id=UCOQpO_rBsXTcjgBQCQGfyrg';
const freshFor = 10 * 60_000;
const retryAfter = 60_000;

const entities: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  '#39': "'",
};

function decode(text: string) {
  return text.replace(/&(amp|lt|gt|quot|apos|#39);/g, (_, name: string) => entities[name]!);
}

/** Finds the newest regular video. A Short is used only when the feed has nothing else. */
export function newestVideo(xml: string): Video | null {
  const videos = xml
    .split('<entry>')
    .slice(1)
    .flatMap((entry) => {
      const video = videoSchema.safeParse({
        id: /<yt:videoId>([^<]+)</.exec(entry)?.[1],
        title: decode(/<title>([^<]*)</.exec(entry)?.[1] ?? ''),
        date: /<published>([^<]+)</.exec(entry)?.[1],
      });
      return video.success ? [{ ...video.data, short: entry.includes('youtube.com/shorts/') }] : [];
    })
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  const found = videos.find((video) => !video.short) ?? videos[0];
  return found ? { id: found.id, title: found.title, date: found.date } : null;
}

/** Keeps the answer for ten minutes. During an outage of YouTube the last video stays available. */
export function createFeed(load: typeof fetch = (...args) => fetch(...args), now = Date.now) {
  let video: Video | null = null;
  let expires = 0;
  let pending: Promise<void> | undefined;

  async function refresh() {
    try {
      const response = await load(feedUrl, { signal: AbortSignal.timeout(4000) });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const found = newestVideo(await response.text());
      if (!found) throw new Error('empty feed');
      video = found;
      expires = now() + freshFor;
    } catch {
      expires = now() + retryAfter;
    }
  }

  return async () => {
    if (now() >= expires) {
      pending ??= refresh().finally(() => (pending = undefined));

      await pending;
    }
    return video;
  };
}
