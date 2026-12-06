import { Routes } from '@angular/router';

export const MI_CUENTA_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/mi-cuenta/mi-cuenta').then((m) => m.MiCuenta),
  },
];
