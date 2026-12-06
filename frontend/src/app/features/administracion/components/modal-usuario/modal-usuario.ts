import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideX } from '@lucide/angular';
import { Rol, UsuarioSesion } from '@core/auth/sesion';
import { mensajeError } from '@shared/utils/errores';
import { claseCampo } from '@shared/utils/validaciones';
import { Usuarios } from '../../services/usuarios';

// Crear (usuario = null) o editar un usuario. El nombre de usuario no se puede cambiar.
@Component({
  selector: 'app-modal-usuario',
  imports: [FormsModule, LucideX],
  templateUrl: './modal-usuario.html',
  host: { '(document:keydown.escape)': 'cerrar.emit()' },
})
export class ModalUsuario implements OnInit {
  private servicio = inject(Usuarios);

  usuario = input<UsuarioSesion | null>(null);
  cerrar = output<void>();
  guardado = output<{ mensaje: string; usuario: UsuarioSesion }>();

  username = '';
  nombre = '';
  rol: Rol | '' = '';
  password = '';
  confirmar = '';
  mostrar = false;

  intentado = signal(false);
  enviando = signal(false);
  error = signal('');

  clase = claseCampo;

  descripcionRol: Record<Rol, string> = {
    ALMACENERO:
      'Registra ingresos, salidas y transferencias, y consulta stock, historial y reportes.',
    ADMINISTRADOR:
      'Todo lo del almacenero, y además registra ajustes, anula operaciones, gestiona materiales, mínimos y usuarios.',
  };

  esNuevo(): boolean {
    return !this.usuario();
  }

  ngOnInit() {
    const u = this.usuario();
    if (u) {
      this.username = u.username;
      this.nombre = u.nombreCompleto;
      this.rol = u.rol;
    }
  }

  // ---------- Validaciones ----------
  vUsername(): string {
    if (!this.esNuevo()) return '';
    const v = this.username.trim();
    if (!v) return 'Ingresa el nombre de usuario.';
    if (v.length < 3 || v.length > 50) return 'Debe tener entre 3 y 50 caracteres.';
    if (!/^[A-Za-z0-9._-]+$/.test(v)) return 'Solo letras, números, punto, guion y guion bajo.';
    return '';
  }
  vNombre(): string {
    const v = this.nombre.trim();
    if (!v) return 'Ingresa el nombre completo.';
    if (v.length > 150) return 'Máximo 150 caracteres.';
    return '';
  }
  vRol(): string {
    return this.rol ? '' : 'Elige un rol.';
  }
  vPassword(): string {
    if (!this.esNuevo()) return '';
    if (!this.password) return 'Ingresa una contraseña.';
    if (this.password.length < 8 || this.password.length > 72)
      return 'Debe tener entre 8 y 72 caracteres.';
    return '';
  }
  vConfirmar(): string {
    if (!this.esNuevo()) return '';
    return this.confirmar === this.password ? '' : 'Las contraseñas no coinciden.';
  }

  e(mensaje: string): string {
    return this.intentado() ? mensaje : '';
  }

  private valido(): boolean {
    return (
      !this.vUsername() &&
      !this.vNombre() &&
      !this.vRol() &&
      !this.vPassword() &&
      !this.vConfirmar()
    );
  }

  guardar() {
    if (this.enviando()) return;
    this.intentado.set(true);
    if (!this.valido()) {
      setTimeout(() =>
        document
          .querySelector('.campo-error')
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
      );
      return;
    }

    this.enviando.set(true);
    this.error.set('');
    const rol = this.rol as Rol;
    const nuevo = this.esNuevo();

    const peticion = nuevo
      ? this.servicio.crear({
          username: this.username.trim(),
          password: this.password,
          nombreCompleto: this.nombre.trim(),
          rol,
        })
      : this.servicio.actualizar(this.usuario()!.id, {
          nombreCompleto: this.nombre.trim(),
          rol,
        });

    peticion.subscribe({
      next: (u) => {
        this.enviando.set(false);
        this.guardado.emit({
          mensaje: nuevo
            ? `Usuario ${u.username} creado correctamente.`
            : `Usuario ${u.username} actualizado correctamente.`,
          usuario: u,
        });
      },
      error: (e: HttpErrorResponse) => {
        this.enviando.set(false);
        this.error.set(mensajeError(e));
      },
    });
  }
}
