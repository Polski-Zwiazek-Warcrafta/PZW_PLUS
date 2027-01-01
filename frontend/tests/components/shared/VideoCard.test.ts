import { mount } from '@vue/test-utils';
import { expect, it } from 'vitest';
import VideoCard from '../../../src/components/shared/VideoCard.vue';
import { video } from '../../support/data';

const covers = 'https://i.ytimg.com/vi/t-RDXl4Yxvg/';

it('it should describe the video and link to YouTube', () => {
  const card = mount(VideoCard, { props: { video } });
  expect(card.get('.label').text()).toBe('Najnowszy film');
  expect(card.get('h2 a').text()).toBe(video.title);
  expect(card.get('a').attributes()).toMatchObject({
    href: 'https://www.youtube.com/watch?v=t-RDXl4Yxvg',
    rel: 'noopener noreferrer',
  });
  expect(card.get('.date').text()).toContain('grudnia 2026');
  expect(card.get('img').attributes('src')).toBe(covers + 'maxresdefault.jpg');
});

it('it should place extra content under the description', () => {
  const card = mount(VideoCard, { props: { video }, slots: { default: '<i>Extra</i>' } });
  expect(card.get('.about').element.lastElementChild?.textContent).toBe('Extra');
});

it('it should load the player only after a click', async () => {
  const card = mount(VideoCard, { props: { video } });
  expect(card.find('iframe').exists()).toBe(false);
  expect(card.get('button').attributes('aria-label')).toBe('Odtwórz film: ' + video.title);
  await card.get('button').trigger('click');
  expect(card.get('iframe').attributes()).toMatchObject({
    src: 'https://www.youtube-nocookie.com/embed/t-RDXl4Yxvg?autoplay=1',
    title: video.title,
  });
});

it.each([
  [120, 'hqdefault.jpg'],
  [1280, 'maxresdefault.jpg'],
])('it should choose the cover for a picture %i pixels wide', async (width, name) => {
  const card = mount(VideoCard, { props: { video } });
  Object.defineProperty(card.get('img').element, 'naturalWidth', { value: width });
  await card.get('img').trigger('load');
  expect(card.get('img').attributes('src')).toBe(covers + name);
});

it('it should use the smaller cover after an error', async () => {
  const card = mount(VideoCard, { props: { video } });
  await card.get('img').trigger('error');
  expect(card.get('img').attributes('src')).toBe(covers + 'hqdefault.jpg');
});

it('it should return to the cover when the video changes', async () => {
  const card = mount(VideoCard, { props: { video } });
  await card.get('button').trigger('click');
  await card.setProps({ video: { ...video, id: 'gquCRjDXyyo' } });
  expect(card.find('iframe').exists()).toBe(false);
  expect(card.get('img').attributes('src')).toContain('gquCRjDXyyo');
});
