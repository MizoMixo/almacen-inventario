import { Routes } from '@angular/router';
import { adminGuard } from '@core/auth/admin.guard';

// Los ajustes modifican el stock sin que entre ni salga nada: solo los autoriza el administrador
export const AJUSTE_INVENTARIO_ROUTES: Routes = [
  {
    path: '',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./pages/ajuste-inventario/ajuste-inventario').then((m) => m.AjusteInventario),
  },
  {
    path: 'nuevo',
    canActivate: [adminGuard],
    loadComponent: () => import('./pages/nuevo-ajuste/nuevo-ajuste').then((m) => m.NuevoAjuste),
  },
];
