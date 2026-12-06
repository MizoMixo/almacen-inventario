import { Routes } from '@angular/router';
import { Administracion } from './pages/administracion/administracion';

export const ADMINISTRACION_ROUTES: Routes = [
  {
    path: '',
    component: Administracion,
    children: [
      { path: '', redirectTo: 'usuarios', pathMatch: 'full' },
      {
        path: 'usuarios',
        loadComponent: () =>
          import('./pages/gestion-usuarios/gestion-usuarios').then((m) => m.GestionUsuarios),
      },
      // En el paso 3 se agrega aquí la pestaña "materiales"
    ],
  },
];
