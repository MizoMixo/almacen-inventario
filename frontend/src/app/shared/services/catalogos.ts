import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { forkJoin, map, Observable, switchMap } from 'rxjs';
import { API_URL } from '@core/config/api';
import {
  CausaDiferencia,
  EstadoStock,
  FilaStock,
  Material,
  MotivoRegla,
  PeticionMinimos,
  StockCritico,
  StockPorAlmacen,
  TipoOperacion,
} from '@shared/models/inventario';

interface ItemApi {
  id: number;
  nombre: string;
}
interface PersonalApi {
  id: number;
  nombreCompleto: string;
}
interface MaterialApi {
  id: number;
  codigo: string;
  nombre: string;
  unidad: string;
  permiteDecimales: boolean;
  activo: boolean;
}
interface StockApi {
  materialId: number;
  codigo: string;
  material: string;
  unidadMedida: string;
  stockMinimo: number;
  stockTotal: number;
  estado: 'AGOTADO' | 'BAJO' | 'NORMAL';
  almacenes: {
    almacenId: number;
    almacen: string;
    stock: number;
    stockMinimo: number;
    estado: EstadoStock;
  }[];
}
// Los datos vienen de la API (se cargan una vez antes de mostrar el layout).
// Las pantallas usan las mismas propiedades de siempre; los formularios convierten nombres a ids con idXxx().
// Los documentos permitidos y las reglas de cada motivo vienen con el motivo (reglasDe).
@Injectable({ providedIn: 'root' })
export class Catalogos {
  private http = inject(HttpClient);

  almacenes: string[] = [];
  areas: string[] = [];
  receptores: string[] = [];
  materiales: Material[] = [];

  stock: StockPorAlmacen = {};
  stockMinimo: Record<string, number> = {};
  stockCritico: StockCritico[] = [];
  resumenStock = { total: 0, normal: 0, bajo: 0, agotado: 0 };

  // Stock por material con el mínimo y el estado de cada almacén (lo usa Consultar stock)
  filasStock: FilaStock[] = [];

  motivosIngreso: string[] = [];
  motivosSalida: string[] = [];
  motivosTransferencia: string[] = [];
  tiposAjuste: string[] = [];
  tipoAjusteGeneral = 'Inventario general';

  causas: CausaDiferencia[] = [];

  private idsAlmacen = new Map<string, number>();
  private idsArea = new Map<string, number>();
  private idsReceptor = new Map<string, number>();
  private idsTipoDocumento = new Map<string, number>();
  private idsMotivo = new Map<string, number>(); // clave "TIPO:nombre"
  private reglas = new Map<string, MotivoRegla>(); // clave "TIPO:nombre"

  stockEn(almacen: string, codigo: string): number {
    return this.stock[almacen]?.[codigo] ?? 0;
  }

  idAlmacen(nombre: string): number | null {
    return this.idsAlmacen.get(nombre) ?? null;
  }
  // Nombre de un almacén a partir de su id ('' si no existe)
  nombreAlmacen(id: number | null): string {
    if (id === null) return '';
    for (const [nombre, valor] of this.idsAlmacen) {
      if (valor === id) return nombre;
    }
    return '';
  }
  idArea(nombre: string): number | null {
    return this.idsArea.get(nombre) ?? null;
  }
  idReceptor(nombre: string): number | null {
    return this.idsReceptor.get(nombre) ?? null;
  }
  idTipoDocumento(nombre: string): number | null {
    return this.idsTipoDocumento.get(nombre) ?? null;
  }
  idMotivo(tipo: TipoOperacion, nombre: string): number | null {
    return this.idsMotivo.get(`${tipo}:${nombre}`) ?? null;
  }

  // Reglas del motivo (documentos permitidos, campos que exige...)
  reglasDe(tipo: TipoOperacion, nombre: string): MotivoRegla | null {
    return this.reglas.get(`${tipo}:${nombre}`) ?? null;
  }

  cargar(): Observable<void> {
    return forkJoin({
      almacenes: this.http.get<ItemApi[]>(`${API_URL}/catalogos/almacenes`),
      areas: this.http.get<ItemApi[]>(`${API_URL}/catalogos/areas`),
      tiposDoc: this.http.get<ItemApi[]>(`${API_URL}/catalogos/tipos-documento`),
      personal: this.http.get<PersonalApi[]>(`${API_URL}/catalogos/personal`),
      motivos: this.http.get<MotivoRegla[]>(`${API_URL}/catalogos/motivos`),
      causas: this.http.get<CausaDiferencia[]>(`${API_URL}/catalogos/causas-diferencia`),
      materiales: this.http.get<MaterialApi[]>(`${API_URL}/materiales`),
      stock: this.http.get<StockApi[]>(`${API_URL}/stock`),
    }).pipe(
      map((d) => {
        this.almacenes = d.almacenes.map((a) => a.nombre);
        this.idsAlmacen = new Map(d.almacenes.map((a) => [a.nombre, a.id]));

        this.areas = d.areas.map((a) => a.nombre);
        this.idsArea = new Map(d.areas.map((a) => [a.nombre, a.id]));

        this.receptores = d.personal.map((p) => p.nombreCompleto);
        this.idsReceptor = new Map(d.personal.map((p) => [p.nombreCompleto, p.id]));

        this.idsTipoDocumento = new Map(d.tiposDoc.map((t) => [t.nombre, t.id]));

        // La API ya entrega los motivos ordenados por tipo y por su orden
        this.idsMotivo = new Map(d.motivos.map((m) => [`${m.tipoOperacion}:${m.nombre}`, m.id]));
        this.reglas = new Map(d.motivos.map((m) => [`${m.tipoOperacion}:${m.nombre}`, m]));
        const motivos = (tipo: TipoOperacion) =>
          d.motivos.filter((m) => m.tipoOperacion === tipo).map((m) => m.nombre);
        this.motivosIngreso = motivos('INGRESO');
        this.motivosSalida = motivos('SALIDA');
        this.motivosTransferencia = motivos('TRANSFERENCIA');
        this.tiposAjuste = motivos('AJUSTE');

        this.causas = d.causas;

        this.materiales = d.materiales
          .filter((m) => m.activo)
          .map((m) => ({
            id: m.id,
            codigo: m.codigo,
            nombre: m.nombre,
            unidad: m.unidad,
            permiteDecimales: m.permiteDecimales,
          }));

        this.aplicarStock(d.stock);
      }),
    );
  }

  // Se llama después de registrar una operación para que el stock mostrado esté al día
  recargarStock(): Observable<void> {
    return this.http
      .get<StockApi[]>(`${API_URL}/stock`)
      .pipe(map((filas) => this.aplicarStock(filas)));
  }

  // Guarda el mínimo consolidado y el de cada almacén (solo administrador) y refresca el stock
  guardarMinimos(materialId: number, peticion: PeticionMinimos): Observable<void> {
    return this.http
      .put(`${API_URL}/materiales/${materialId}/minimos`, peticion)
      .pipe(switchMap(() => this.recargarStock()));
  }

  private aplicarStock(filas: StockApi[]) {
    const stock: StockPorAlmacen = {};
    const minimo: Record<string, number> = {};
    const critico: StockCritico[] = [];

    for (const f of filas) {
      minimo[f.codigo] = f.stockMinimo;
      for (const a of f.almacenes) {
        (stock[a.almacen] ??= {})[f.codigo] = a.stock;
      }
      // El estado global compara el stock total con el mínimo consolidado
      if (f.estado !== 'NORMAL') {
        critico.push({
          nombre: f.material,
          estado: f.estado,
          actual: f.stockTotal,
          minimo: f.stockMinimo,
          unidad: f.unidadMedida,
        });
      }
    }

    // Más urgentes primero: agotados (mayor mínimo antes), luego bajos (más lejos de su mínimo antes)
    critico.sort((a, b) => {
      if (a.estado !== b.estado) return a.estado === 'AGOTADO' ? -1 : 1;
      if (a.estado === 'AGOTADO') return b.minimo - a.minimo;
      return a.actual / a.minimo - b.actual / b.minimo;
    });

    this.stock = stock;
    this.stockMinimo = minimo;
    this.stockCritico = critico;
    this.resumenStock = {
      total: filas.length,
      normal: filas.filter((f) => f.estado === 'NORMAL').length,
      bajo: filas.filter((f) => f.estado === 'BAJO').length,
      agotado: filas.filter((f) => f.estado === 'AGOTADO').length,
    };

    // Detalle por material y almacén (con el mínimo y el estado que calcula el backend)
    this.filasStock = filas.map((f) => ({
      materialId: f.materialId,
      codigo: f.codigo,
      nombre: f.material,
      unidad: f.unidadMedida,
      permiteDecimales:
        this.materiales.find((m) => m.id === f.materialId)?.permiteDecimales ?? false,
      minimo: f.stockMinimo,
      total: f.stockTotal,
      estado: f.estado,
      almacenes: f.almacenes.map((a) => ({
        almacenId: a.almacenId,
        almacen: a.almacen,
        stock: a.stock,
        minimo: a.stockMinimo,
        estado: a.estado,
      })),
    }));
  }
}
