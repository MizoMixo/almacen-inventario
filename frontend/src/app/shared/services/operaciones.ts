import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { forkJoin, map, Observable, switchMap } from 'rxjs';
import { API_URL } from '@core/config/api';
import { Operacion, PeticionOperacion, TipoOperacion } from '@shared/models/inventario';
import { Catalogos } from '@shared/services/catalogos';

interface OperacionApi {
  id: number;
  tipo: TipoOperacion;
  numero: number;
  fecha: string;
  motivo: string;
  tipoDocumento: string | null;
  serie: string | null;
  numeroDocumento: string | null;
  area: string | null;
  receptor: string | null;
  tercero: string | null;
  observaciones: string | null;
  usuario: string;
  estado: 'ACTIVA' | 'ANULADA';
  movimientos: {
    codigo: string;
    material: string;
    unidadMedida: string;
    almacen: string;
    tipo: 'AUMENTO' | 'DISMINUCION';
    cantidad: number;
    nota: string | null;
    causa: string | null;
  }[];
}

function aOperacion(o: OperacionApi): Operacion {
  const numeroDoc = [o.serie, o.numeroDocumento].filter(Boolean).join('-');
  return {
    id: o.id,
    numero: o.numero,
    tipo: o.tipo,
    estado: o.estado,
    fecha: o.fecha,
    documento: [o.tipoDocumento, numeroDoc].filter(Boolean).join(' '),
    motivo: o.motivo,
    registradoPor: o.usuario,
    observaciones: o.observaciones ?? '',
    area: o.area ?? undefined,
    receptor: o.receptor ?? undefined,
    tercero: o.tercero ?? undefined,
    movimientos: o.movimientos.map((m) => ({
      codigo: m.codigo,
      material: m.material,
      unidad: m.unidadMedida,
      almacen: m.almacen,
      tipo: m.tipo,
      cantidad: m.cantidad,
      nota: m.nota ?? undefined,
      causa: m.causa ?? undefined,
    })),
  };
}

// Las operaciones activas se cargan de la API y se guardan aquí; las pantallas las leen con todas(), porTipo() y ultimas()
@Injectable({ providedIn: 'root' })
export class Operaciones {
  private http = inject(HttpClient);
  private catalogos = inject(Catalogos);

  private datos: Operacion[] = [];

  cargar(): Observable<void> {
    return this.http
      .get<OperacionApi[]>(`${API_URL}/operaciones`, {
        params: { estado: 'ACTIVA', limite: 500 },
      })
      .pipe(
        map((lista) => {
          this.datos = lista.map(aOperacion);
        }),
      );
  }

  // Registra en la API y luego refresca operaciones y stock para que las listas muestren el cambio
  registrar(peticion: PeticionOperacion): Observable<Operacion> {
    return this.http.post<OperacionApi>(`${API_URL}/operaciones`, peticion).pipe(
      map(aOperacion),
      switchMap((creada) =>
        forkJoin([this.cargar(), this.catalogos.recargarStock()]).pipe(map(() => creada)),
      ),
    );
  }

  // Anula una operación (solo administrador). El backend rechaza la anulación si el stock quedaría negativo
  anular(id: number): Observable<void> {
    return this.http.patch<OperacionApi>(`${API_URL}/operaciones/${id}/anular`, {}).pipe(
      switchMap(() => forkJoin([this.cargar(), this.catalogos.recargarStock()])),
      map(() => undefined),
    );
  }

  // Número que el backend asignaría hoy a la siguiente operación de ese tipo (estimado)
  siguienteNumero(tipo: TipoOperacion): Observable<number> {
    return this.http
      .get<{ tipo: TipoOperacion; numero: number }>(`${API_URL}/operaciones/siguiente-numero`, {
        params: { tipo },
      })
      .pipe(map((r) => r.numero));
  }

  todas(): Operacion[] {
    return [...this.datos].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id - a.id);
  }

  porTipo(tipo: TipoOperacion): Operacion[] {
    return this.todas().filter((o) => o.tipo === tipo);
  }

  ultimas(cantidad: number): Operacion[] {
    return this.todas().slice(0, cantidad);
  }
}
