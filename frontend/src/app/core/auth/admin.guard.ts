import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Sesion } from '@core/auth/sesion';

// Solo el administrador puede entrar; el almacenero vuelve a Inicio
export const adminGuard: CanActivateFn = () => {
  const sesion = inject(Sesion);
  return sesion.esAdministrador() ? true : inject(Router).createUrlTree(['/inicio']);
};
