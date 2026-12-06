import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL } from '@core/config/api';

export interface MaterialGestion {
  id: number;
  codigo: string;
  nombre: string;
  unidad: string;
  stockMinimo: number;
  permiteDecimales: boolean;
  activo: boolean;
}

export interface PeticionMaterial {
  codigo: string;
  nombre: string;
  unidad: string;
  stockMinimo: number;
  permiteDecimales: boolean;
}

// Gestión de materiales (solo administrador)
@Injectable({ providedIn: 'root' })
export class MaterialesAdmin {
  private http = inject(HttpClient);

  // Incluye los desactivados
  listar(): Observable<MaterialGestion[]> {
    return this.http.get<MaterialGestion[]>(`${API_URL}/materiales/gestion`);
  }

  crear(datos: PeticionMaterial): Observable<MaterialGestion> {
    return this.http.post<MaterialGestion>(`${API_URL}/materiales`, datos);
  }

  actualizar(id: number, datos: PeticionMaterial): Observable<MaterialGestion> {
    return this.http.put<MaterialGestion>(`${API_URL}/materiales/${id}`, datos);
  }

  desactivar(id: number): Observable<void> {
    return this.http.delete<void>(`${API_URL}/materiales/${id}`);
  }

  activar(id: number): Observable<MaterialGestion> {
    return this.http.patch<MaterialGestion>(`${API_URL}/materiales/${id}/activar`, {});
  }
}
