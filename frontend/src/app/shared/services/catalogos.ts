import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { forkJoin, map, Observable } from 'rxjs';
import { API_URL } from '@core/config/api';
import {
  CausaDiferencia,
  Material,
  MotivoRegla,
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
  codigo: string;
  material: string;
  unidadMedida: string;
  stockMinimo: number;
  stockTotal: number;
  estado: 'AGOTADO' | 'BAJO' | 'NORMAL';
  almacenes: { almacenId: number; almacen: string; stock: number }[];
}

// Pendiente de migrar: Salida y Transferencia aún filtran sus documentos por nombre.
// Ingreso ya usa los documentos permitidos de cada motivo (vienen de la API).
const DOC_SALIDA = ['Requerimiento', 'Guía de remisión', 'Vale de salida'];
const DOC_TRANSFERENCIA = ['Guía de remisión', 'Guía interna'];

// Los datos vienen de la API (se cargan una vez antes de mostrar el layout).
// Las pantallas usan las mismas propiedades de siempre; los formularios convierten nombres a ids con idXxx().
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

  motivosIngreso: string[] = [];
  motivosSalida: string[] = [];
  motivosTransferencia: string[] = [];
  tiposAjuste: string[] = [];
  tipoAjusteGeneral = 'Inventario general';

  causas: CausaDiferencia[] = [];

  tiposDocumentoSalida: string[] = [];
  tiposDocumentoTransferencia: string[] = [];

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

        const todosDoc = d.tiposDoc.map((t) => t.nombre);
        this.idsTipoDocumento = new Map(d.tiposDoc.map((t) => [t.nombre, t.id]));
        this.tiposDocumentoSalida = this.subconjunto(todosDoc, DOC_SALIDA);
        this.tiposDocumentoTransferencia = this.subconjunto(todosDoc, DOC_TRANSFERENCIA);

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

  private aplicarStock(filas: StockApi[]) {
    const stock: StockPorAlmacen = {};
    const minimo: Record<string, number> = {};
    const critico: StockCritico[] = [];

    for (const f of filas) {
      minimo[f.codigo] = f.stockMinimo;
      for (const a of f.almacenes) {
        (stock[a.almacen] ??= {})[f.codigo] = a.stock;
      }
      // El mínimo es único por material, así que el estado se calcula con el stock total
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
  }

  // Si ningún nombre coincide con la base, muestra todos en lugar de dejar la lista vacía
  private subconjunto(todos: string[], permitidos: string[]): string[] {
    const lista = permitidos.filter((n) => todos.includes(n));
    return lista.length > 0 ? lista : todos;
  }
}
