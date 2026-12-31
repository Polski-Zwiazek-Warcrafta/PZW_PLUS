import {
  createRouter,
  createWebHistory,
  type RouteLocationNormalized,
  type RouterHistory,
} from 'vue-router';
import HomePage from '../pages/HomePage.vue';
import { useAuth } from '../stores/auth';
export const playerLinks = [
  'Ranking',
  'Lobby',
  'Mecze',
  'Statystyki',
  'Tier Lista',
  'Finały',
  'Historia',
  'Zasady',
];
export const adminLinks = ['Sezony', 'Gracze', 'Mapy', 'Integracje', 'Ustawienia'];
const pages = {
  Ranking: () => import('../pages/RankingPage.vue'),
  Historia: () => import('../pages/RankingPage.vue'),
  Statystyki: () => import('../pages/StatsPage.vue'),
  Lobby: () => import('../pages/LobbyPage.vue'),
  'Tier Lista': () => import('../pages/TierPage.vue'),
  Finały: () => import('../pages/FinalsPage.vue'),
  Zasady: () => import('../pages/RulesPage.vue'),
  Sezony: () => import('../pages/SeasonsPage.vue'),
  Gracze: () => import('../pages/PlayersPage.vue'),
  Mecze: () => import('../pages/MatchesPage.vue'),
  Mapy: () => import('../pages/MapsPage.vue'),
  Integracje: () => import('../pages/IntegrationsPage.vue'),
  Ustawienia: () => import('../pages/SettingsPage.vue'),
};

function pageProps(name: string) {
  if (name === 'Historia') return { archive: true };
  if (name !== 'Mecze') return false;
  return ({ query }: RouteLocationNormalized) => {
    const number = Number(query.mecz);
    return Number.isInteger(number) && number > 0 ? { number } : {};
  };
}

export function makeRouter(history: RouterHistory = createWebHistory()) {
  const router = createRouter({
    history,
    routes: [
      { path: '/', component: HomePage },
      { path: '/ui', component: () => import('../pages/GalleryPage.vue') },
      ...[...playerLinks, ...adminLinks].map((name) => ({
        name,
        path: '/' + name.toLowerCase().replace(' ', '-').replace('ł', 'l'),
        meta: { admin: adminLinks.includes(name) },
        props: pageProps(name),
        component: pages[name as keyof typeof pages],
      })),
      { path: '/:pathMatch(.*)*', redirect: '/' },
    ],
  });

  router.beforeEach(async (to) => {
    if (!to.meta.admin) return true;
    const auth = useAuth();
    await auth.restore();
    return auth.authenticated || '/';
  });

  return router;
}
