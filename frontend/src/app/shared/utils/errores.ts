import { HttpErrorResponse } from '@angular/common/http';

export function mensajeError(e: HttpErrorResponse): string {
  if (e.status === 0) {
    return 'No se pudo conectar con el servidor. Verifica que el backend esté en ejecución.';
  }
  if (e.status === 403) {
    return 'No tienes permiso para realizar esta acción.';
  }
  const cuerpo = e.error;
  if (cuerpo?.errores && Object.keys(cuerpo.errores).length > 0) {
    return `${cuerpo.mensaje}: ${Object.values(cuerpo.errores).join(' ')}`;
  }
  if (cuerpo?.mensaje) {
    return cuerpo.mensaje;
  }
  return 'Ocurrió un error inesperado. Intenta de nuevo.';
}
