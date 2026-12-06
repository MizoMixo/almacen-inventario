import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL } from '@core/config/api';
import { Rol, UsuarioSesion } from '@core/auth/sesion';

export interface NuevoUsuario {
  username: string;
  password: string;
  nombreCompleto: string;
  rol: Rol;
}

export interface CambioUsuario {
  nombreCompleto: string;
  rol: Rol;
}

// Gestión de usuarios (solo administrador): habla con /api/usuarios
@Injectable({ providedIn: 'root' })
export class Usuarios {
  private http = inject(HttpClient);

  listar(): Observable<UsuarioSesion[]> {
    return this.http.get<UsuarioSesion[]>(`${API_URL}/usuarios`);
  }

  crear(datos: NuevoUsuario): Observable<UsuarioSesion> {
    return this.http.post<UsuarioSesion>(`${API_URL}/usuarios`, datos);
  }

  actualizar(id: number, datos: CambioUsuario): Observable<UsuarioSesion> {
    return this.http.put<UsuarioSesion>(`${API_URL}/usuarios/${id}`, datos);
  }

  activar(id: number): Observable<UsuarioSesion> {
    return this.http.patch<UsuarioSesion>(`${API_URL}/usuarios/${id}/activar`, {});
  }

  desactivar(id: number): Observable<UsuarioSesion> {
    return this.http.patch<UsuarioSesion>(`${API_URL}/usuarios/${id}/desactivar`, {});
  }

  restablecerClave(id: number, nuevaPassword: string): Observable<void> {
    return this.http.patch<void>(`${API_URL}/usuarios/${id}/clave`, { nuevaPassword });
  }
}
