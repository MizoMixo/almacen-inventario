import { Routes } from '@angular/router';
import { MainLayout } from './core/layout/main-layout/main-layout';
import { authGuard } from './core/auth/auth.guard';
import { adminGuard } from './core/auth/admin.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./features/login/pages/login/login').then((m) => m.Login),
  },
  {
    path: '',
    component: MainLayout,
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: 'inicio', pathMatch: 'full' },
      {
        path: 'historial',
        loadChildren: () =>
          import('./features/historial/historial.routes').then((m) => m.HISTORIAL_ROUTES),
      },
      {
        path: 'inicio',
        loadChildren: () => import('./features/inicio/inicio.routes').then((m) => m.INICIO_ROUTES),
      },
      {
        path: 'entradas',
        loadChildren: () =>
          import('./features/entradas/entradas.routes').then((m) => m.ENTRADAS_ROUTES),
      },
      {
        path: 'salidas',
        loadChildren: () =>
          import('./features/salidas/salidas.routes').then((m) => m.SALIDAS_ROUTES),
      },
      {
        path: 'transferencias',
        loadChildren: () =>
          import('./features/transferencias/transferencias.routes').then(
            (m) => m.TRANSFERENCIAS_ROUTES,
          ),
      },
      {
        path: 'ajuste-inventario',
        loadChildren: () =>
          import('./features/ajuste-inventario/ajuste-inventario.routes').then(
            (m) => m.AJUSTE_INVENTARIO_ROUTES,
          ),
      },
      {
        path: 'stock',
        loadChildren: () => import('./features/stock/stock.routes').then((m) => m.STOCK_ROUTES),
      },
      {
        path: 'administracion',
        canActivate: [adminGuard],
        loadChildren: () =>
          import('./features/administracion/administracion.routes').then(
            (m) => m.ADMINISTRACION_ROUTES,
          ),
      },
      {
        path: 'mi-cuenta',
        loadChildren: () =>
          import('./features/mi-cuenta/mi-cuenta.routes').then((m) => m.MI_CUENTA_ROUTES),
      },
    ],
  },
  { path: '**', redirectTo: 'inicio' },
];
