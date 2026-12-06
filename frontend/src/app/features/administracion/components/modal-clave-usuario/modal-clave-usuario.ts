import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideX } from '@lucide/angular';
import { UsuarioSesion } from '@core/auth/sesion';
import { mensajeError } from '@shared/utils/errores';
import { claseCampo } from '@shared/utils/validaciones';
import { Usuarios } from '../../services/usuarios';

// El administrador define una contraseña nueva para otro usuario
@Component({
  selector: 'app-modal-clave-usuario',
  imports: [FormsModule, LucideX],
  templateUrl: './modal-clave-usuario.html',
  host: { '(document:keydown.escape)': 'cerrar.emit()' },
})
export class ModalClaveUsuario {
  private servicio = inject(Usuarios);

  usuario = input.required<UsuarioSesion>();
  cerrar = output<void>();
  restablecida = output<string>();

  nueva = '';
  confirmar = '';
  mostrar = false;

  intentado = signal(false);
  enviando = signal(false);
  error = signal('');

  clase = claseCampo;

  vNueva(): string {
    if (!this.nueva) return 'Ingresa la nueva contraseña.';
    if (this.nueva.length < 8 || this.nueva.length > 72)
      return 'Debe tener entre 8 y 72 caracteres.';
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
    this.intentado.set(true);
    if (this.vNueva() || this.vConfirmar()) return;

    this.enviando.set(true);
    this.error.set('');
    const u = this.usuario();
    this.servicio.restablecerClave(u.id, this.nueva).subscribe({
      next: () => {
        this.enviando.set(false);
        this.restablecida.emit(`Contraseña de ${u.username} restablecida correctamente.`);
      },
      error: (e: HttpErrorResponse) => {
        this.enviando.set(false);
        this.error.set(mensajeError(e));
      },
    });
  }
}
