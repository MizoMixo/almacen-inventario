import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Auth } from '@core/auth/auth';
import { Sesion } from '@core/auth/sesion';
import { mensajeError } from '@shared/utils/errores';
import { claseCampo } from '@shared/utils/validaciones';

// Datos del usuario y cambio de su propia contraseña (ambos roles)
@Component({
  selector: 'app-mi-cuenta',
  imports: [FormsModule],
  templateUrl: './mi-cuenta.html',
})
export class MiCuenta {
  sesion = inject(Sesion);
  private auth = inject(Auth);

  actual = '';
  nueva = '';
  confirmar = '';
  mostrar = false;

  intentado = signal(false);
  enviando = signal(false);
  error = signal('');
  exito = signal('');

  clase = claseCampo;

  vActual(): string {
    return this.actual ? '' : 'Ingresa tu contraseña actual.';
  }
  vNueva(): string {
    if (!this.nueva) return 'Ingresa la nueva contraseña.';
    if (this.nueva.length < 8 || this.nueva.length > 72)
      return 'Debe tener entre 8 y 72 caracteres.';
    if (this.nueva === this.actual) return 'La nueva contraseña debe ser distinta de la actual.';
    return '';
  }
  vConfirmar(): string {
    return this.confirmar === this.nueva ? '' : 'Las contraseñas no coinciden.';
  }
  e(mensaje: string): string {
    return this.intentado() ? mensaje : '';
  }

  guardar() {
    if (this.enviando()) return;
    this.exito.set('');
    this.error.set('');
    this.intentado.set(true);
    if (this.vActual() || this.vNueva() || this.vConfirmar()) return;

    this.enviando.set(true);
    this.auth.cambiarClave(this.actual, this.nueva).subscribe({
      next: () => {
        this.enviando.set(false);
        this.actual = '';
        this.nueva = '';
        this.confirmar = '';
        this.intentado.set(false);
        this.exito.set('Tu contraseña se cambió correctamente.');
      },
      error: (e: HttpErrorResponse) => {
        this.enviando.set(false);
        this.error.set(mensajeError(e));
      },
    });
  }
}
