import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { LucidePlus, LucideSearch } from '@lucide/angular';
import { Observable } from 'rxjs';
import { Sesion, UsuarioSesion } from '@core/auth/sesion';
import { mensajeError } from '@shared/utils/errores';
import { Usuarios } from '../../services/usuarios';
import { ModalUsuario } from '../../components/modal-usuario/modal-usuario';
import { ModalClaveUsuario } from '../../components/modal-clave-usuario/modal-clave-usuario';

type FiltroEstado = 'todos' | 'activos' | 'inactivos';

@Component({
  selector: 'app-gestion-usuarios',
  imports: [FormsModule, LucidePlus, LucideSearch, ModalUsuario, ModalClaveUsuario],
  templateUrl: './gestion-usuarios.html',
})
export class GestionUsuarios {
  private servicio = inject(Usuarios);
  private sesion = inject(Sesion);
  private router = inject(Router);

  usuarios = signal<UsuarioSesion[]>([]);
  cargando = signal(true);
  errorCarga = signal('');

  busqueda = signal('');
  filtroEstado = signal<FiltroEstado>('todos');

  aviso = signal('');
  error = signal('');
  trabajando = signal(false);

  // Ventanas abiertas
  creando = signal(false);
  editando = signal<UsuarioSesion | null>(null);
  claveDe = signal<UsuarioSesion | null>(null);
  confirmando = signal<UsuarioSesion | null>(null);

  filtrados = computed(() => {
    const q = this.busqueda().trim().toLowerCase();
    const estado = this.filtroEstado();
    return this.usuarios().filter(
      (u) =>
        (estado === 'todos' || (estado === 'activos') === u.activo) &&
        (!q || u.nombreCompleto.toLowerCase().includes(q) || u.username.toLowerCase().includes(q)),
    );
  });
  totalActivos = computed(() => this.usuarios().filter((u) => u.activo).length);
  totalInactivos = computed(() => this.usuarios().filter((u) => !u.activo).length);

  constructor() {
    this.recargar();
  }

  esYo(u: UsuarioSesion): boolean {
    return u.id === this.sesion.usuario()?.id;
  }

  rolTexto(u: UsuarioSesion): string {
    return u.rol === 'ADMINISTRADOR' ? 'Administrador' : 'Almacenero';
  }

  recargar() {
    this.servicio.listar().subscribe({
      next: (lista) => {
        this.usuarios.set(lista);
        this.cargando.set(false);
        this.errorCarga.set('');
      },
      error: (e) => {
        this.cargando.set(false);
        this.errorCarga.set(mensajeError(e));
      },
    });
  }

  // Se creó o editó un usuario desde la ventana
  alGuardar(ev: { mensaje: string; usuario: UsuarioSesion }) {
    this.creando.set(false);
    this.editando.set(null);
    this.error.set('');
    this.aviso.set(ev.mensaje);

    // Si el administrador se editó a sí mismo, se actualiza su sesión
    if (this.esYo(ev.usuario)) {
      this.sesion.actualizarUsuario(ev.usuario);
      if (ev.usuario.rol !== 'ADMINISTRADOR') {
        this.router.navigate(['/inicio']);
        return;
      }
    }
    this.recargar();
  }

  alRestablecer(mensaje: string) {
    this.claveDe.set(null);
    this.error.set('');
    this.aviso.set(mensaje);
  }

  activar(u: UsuarioSesion) {
    this.ejecutar(this.servicio.activar(u.id), `Usuario ${u.username} activado.`);
  }

  confirmarDesactivar() {
    const u = this.confirmando();
    if (!u) return;
    this.confirmando.set(null);
    this.ejecutar(this.servicio.desactivar(u.id), `Usuario ${u.username} desactivado.`);
  }

  private ejecutar(peticion: Observable<unknown>, mensaje: string) {
    if (this.trabajando()) return;
    this.aviso.set('');
    this.error.set('');
    this.trabajando.set(true);
    peticion.subscribe({
      next: () => {
        this.trabajando.set(false);
        this.aviso.set(mensaje);
        this.recargar();
      },
      error: (e) => {
        this.trabajando.set(false);
        this.error.set(mensajeError(e));
      },
    });
  }
}
