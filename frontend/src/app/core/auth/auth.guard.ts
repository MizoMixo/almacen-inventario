import { inject } from '@angular/core';
import { CanActivateFn, Router, UrlTree } from '@angular/router';
import { catchError, forkJoin, map, of } from 'rxjs';
import { Sesion } from '@core/auth/sesion';
import { Catalogos } from '@shared/services/catalogos';
import { Operaciones } from '@shared/services/operaciones';

export const authGuard: CanActivateFn = () => {
  const sesion = inject(Sesion);
  const router = inject(Router);
  const catalogos = inject(Catalogos);
  const operaciones = inject(Operaciones);

  if (!sesion.autenticado()) {
    return router.createUrlTree(['/login']);
  }

  // Los datos se cargan antes de mostrar cualquier pantalla
  return forkJoin([catalogos.cargar(), operaciones.cargar()]).pipe(
    map((): boolean | UrlTree => true),
    catchError(() => of(router.createUrlTree(['/login']))),
  );
};
