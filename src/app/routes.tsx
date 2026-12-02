import type { RouteDefinition } from './router';
import { HomePage } from '../pages/HomePage';
import { ContentPage } from '../pages/ContentPage';
import { SearchPage } from '../pages/SearchPage';
import { SettingsPage } from '../pages/SettingsPage';
import { FavoritesPage } from '../pages/FavoritesPage';
import { FilesPage } from '../pages/FilesPage';

export const routes: RouteDefinition[] = [
  {
    pattern: '/',
    component: HomePage,
  },
  {
    pattern: '/search',
    component: SearchPage,
  },
  {
    pattern: '/settings',
    component: SettingsPage,
  },
  {
    pattern: '/favorites',
    component: FavoritesPage,
  },
  {
    pattern: '/page/files-here',
    component: FilesPage,
  },
  {
    pattern: '/page/:slug',
    component: ContentPage as any,
  },
];
