import { mount } from '@vue/test-utils';
import { expect, it } from 'vitest';
import SocialLinks from '../../../src/components/shared/SocialLinks.vue';

const links = {
  Twitch: 'https://twitch.tv/test',
  YouTube: 'https://www.youtube.com/@test',
  Discord: 'https://discord.gg/test',
  Liquipedia: 'https://liquipedia.net/test',
};

it('it should show an icon with an accessible name for every link', () => {
  const group = mount(SocialLinks, { props: { links } });
  expect(group.attributes('aria-label')).toBe('Linki społeczności');
  const icons = group.findAll('a');

  expect(icons.map((a) => [a.attributes('aria-label'), a.attributes('href')])).toEqual(
    Object.entries(links),
  );

  expect(group.text()).toBe('');

  for (const icon of icons) {
    expect(icon.get('path').attributes('d')).toBeTruthy();
    expect(icon.attributes()).toMatchObject({ target: '_blank', rel: 'noopener noreferrer' });
  }
});

it('it should leave out empty links and render nothing without any', async () => {
  const group = mount(SocialLinks, { props: { links: { ...links, Discord: '', Twitch: '' } } });

  expect(group.findAll('a').map((a) => a.attributes('title'))).toEqual(['YouTube', 'Liquipedia']);

  await group.setProps({ links: { Twitch: '', YouTube: '', Discord: '', Liquipedia: '' } });
  expect(group.find('.social').exists()).toBe(false);
});
