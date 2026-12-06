import { Routes } from '@angular/router';
import { Administracion } from './pages/administracion/administracion';

export const ADMINISTRACION_ROUTES: Routes = [
  {
    path: '',
    component: Administracion,
    children: [
      { path: '', redirectTo: 'materiales', pathMatch: 'full' },
      {
        path: 'materiales',
        loadComponent: () =>
          import('./pages/gestion-materiales/gestion-materiales').then((m) => m.GestionMateriales),
      },
      {
        path: 'usuarios',
        loadComponent: () =>
          import('./pages/gestion-usuarios/gestion-usuarios').then((m) => m.GestionUsuarios),
      },
    ],
  },
];
