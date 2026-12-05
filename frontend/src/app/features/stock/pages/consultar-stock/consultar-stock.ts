import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  LucideCircleCheck,
  LucideCircleX,
  LucidePackage,
  LucideRotateCcwClock,
  LucideSearch,
  LucideTriangleExclamationPoint,
} from '@lucide/angular';
import { Sesion } from '@core/auth/sesion';
import { EstadoStock, FilaStock, StockAlmacen } from '@shared/models/inventario';
import { Catalogos } from '@shared/services/catalogos';
import { ModalMinimos } from '../../components/modal-minimos/modal-minimos';

type FiltroEstado = '' | 'normal' | 'bajo' | 'agotado' | 'critico' | 'sinminimo'; // "critico" = bajo + agotado
type Orden = 'estado' | 'codigo' | 'mayor' | 'menor';

// Una fila de la tabla según la vista: consolidada (stock total) o de un almacén
interface FilaVista {
  fila: FilaStock;
  stock: number; // total, o el del almacén elegido
  minimo: number; // consolidado, o el del almacén elegido
  estado: EstadoStock; // global, o el del almacén elegido
  enAlerta: StockAlmacen[]; // vista consolidada: almacenes bajo o agotados frente a su propio mínimo
  otros: StockAlmacen[]; // vista de un almacén: los demás almacenes
}

@Component({
  selector: 'app-consultar-stock',
  imports: [
    FormsModule,
    RouterLink,
    LucidePackage,
    LucideCircleCheck,
    LucideTriangleExclamationPoint,
    LucideCircleX,
    LucideSearch,
    LucideRotateCcwClock,
    ModalMinimos,
  ],
  templateUrl: './consultar-stock.html',
  styleUrl: './consultar-stock.css',
})
export class ConsultarStock {
  private catalogos = inject(Catalogos);
  private route = inject(ActivatedRoute);
  sesion = inject(Sesion);

  almacenes = this.catalogos.almacenes;

  // El estado y los mínimos los calcula el backend; aquí solo se muestran
  private filasStock = signal<FilaStock[]>(this.catalogos.filasStock);

  // Filtros y orden
  busqueda = signal('');
  almacen = signal('');
  estado = signal<FiltroEstado>(this.estadoDeLaUrl());
  soloAlertas = signal(false);
  orden = signal<Orden>('estado');

  // Edición de mínimos (administrador) y aviso de guardado
  modal = signal<FilaStock | null>(null);
  aviso = signal('');
  private temporizador: ReturnType<typeof setTimeout> | undefined;

  // Permite llegar con el filtro ya puesto: /stock?estado=critico
  private estadoDeLaUrl(): FiltroEstado {
    const valor = this.route.snapshot.queryParamMap.get('estado');
    return valor === 'normal' || valor === 'bajo' || valor === 'agotado' || valor === 'critico'
      ? valor
      : '';
  }

  // Textos y colores por estado
  etiqueta: Record<EstadoStock, string> = {
    NORMAL: 'Normal',
    BAJO: 'Stock bajo',
    AGOTADO: 'Agotado',
    SIN_MINIMO: 'Sin mínimo',
  };
  chip: Record<EstadoStock, string> = {
    NORMAL: 'bg-emerald-100 text-emerald-700',
    BAJO: 'bg-amber-100 text-amber-700',
    AGOTADO: 'bg-rose-100 text-rose-700',
    SIN_MINIMO: 'bg-slate-100 text-slate-500',
  };

  // Materiales según buscador y vista (todavía sin filtrar por estado)
  private base = computed<FilaVista[]>(() => {
    const texto = this.busqueda().toLowerCase().trim();
    const alm = this.almacen();
    return this.filasStock()
      .filter(
        (f) => f.codigo.toLowerCase().includes(texto) || f.nombre.toLowerCase().includes(texto),
      )
      .map((f): FilaVista => {
        if (alm) {
          const propio = f.almacenes.find((a) => a.almacen === alm);
          return {
            fila: f,
            stock: propio?.stock ?? 0,
            minimo: propio?.minimo ?? 0,
            estado: propio?.estado ?? 'SIN_MINIMO',
            enAlerta: [],
            otros: f.almacenes.filter((a) => a.almacen !== alm),
          };
        }
        return {
          fila: f,
          stock: f.total,
          minimo: f.minimo,
          estado: f.estado,
          enAlerta: f.almacenes.filter((a) => a.estado === 'AGOTADO' || a.estado === 'BAJO'),
          otros: [],
        };
      });
  });

  // Números de las tarjetas
  conteo = computed(() => {
    const b = this.base();
    const cuenta = (e: EstadoStock) => b.filter((v) => v.estado === e).length;
    return {
      total: b.length,
      normal: cuenta('NORMAL'),
      bajo: cuenta('BAJO'),
      agotado: cuenta('AGOTADO'),
      sinMinimo: cuenta('SIN_MINIMO'),
    };
  });

  // Materiales con al menos un almacén en alerta (vista consolidada)
  alertas = computed(() => this.base().filter((v) => v.enAlerta.length > 0).length);

  // Filas de la tabla: filtro de estado, de alertas por almacén y orden
  filas = computed(() => {
    const e = this.estado();
    let lista = this.base();
    if (e) lista = lista.filter((v) => this.coincide(v.estado, e));
    if (!this.almacen() && this.soloAlertas()) lista = lista.filter((v) => v.enAlerta.length > 0);
    return this.ordenar(lista);
  });

  totalMateriales = computed(() => this.filasStock().length);

  // Textos que cambian según la vista
  titulo = computed(() =>
    this.almacen() ? 'Existencias en ' + this.almacen() : 'Existencias consolidadas en la entidad',
  );
  subtitulo = computed(() =>
    this.almacen()
      ? 'Stock del almacén frente a su propio mínimo. Los materiales sin mínimo en este almacén no generan alertas.'
      : 'Stock total de todos los almacenes frente al mínimo consolidado. Los almacenes bajo su propio mínimo se resaltan en el desglose.',
  );
  contexto = computed(() =>
    this.almacen()
      ? `Evaluando ${this.almacen()} frente a su propio mínimo`
      : 'Evaluando el stock total frente al mínimo consolidado',
  );
  columnaDesglose = computed(() =>
    this.almacen() ? 'Disponibilidad en otros almacenes' : 'Desglose por almacén',
  );
  columnaStock = computed(() =>
    this.almacen() ? 'Stock vs mínimo del almacén' : 'Stock total vs mínimo consolidado',
  );
  descTotal = computed(() => {
    if (!this.almacen()) return 'Materiales activos en catálogo';
    const sin = this.conteo().sinMinimo;
    return `Evaluados en ${this.almacen()}` + (sin > 0 ? ` · ${sin} sin mínimo` : '');
  });
  descAgotado = computed(() =>
    this.almacen() ? 'Sin existencias en este almacén' : 'Sin existencias (stock = 0)',
  );

  // ---------- Filtros y orden ----------
  private coincide(estado: EstadoStock, filtro: FiltroEstado): boolean {
    switch (filtro) {
      case 'normal':
        return estado === 'NORMAL';
      case 'bajo':
        return estado === 'BAJO';
      case 'agotado':
        return estado === 'AGOTADO';
      case 'critico':
        return estado === 'AGOTADO' || estado === 'BAJO';
      case 'sinminimo':
        return estado === 'SIN_MINIMO';
      default:
        return true;
    }
  }

  // Agotado, bajo, normal con almacenes en alerta, normal y sin mínimo
  private rango(v: FilaVista): number {
    switch (v.estado) {
      case 'AGOTADO':
        return 0;
      case 'BAJO':
        return 1;
      case 'NORMAL':
        return v.enAlerta.length > 0 ? 2 : 3;
      default:
        return 4;
    }
  }

  private ordenar(lista: FilaVista[]): FilaVista[] {
    const porCodigo = (a: FilaVista, b: FilaVista) => a.fila.codigo.localeCompare(b.fila.codigo);
    return [...lista].sort((a, b) => {
      switch (this.orden()) {
        case 'codigo':
          return porCodigo(a, b);
        case 'mayor':
          return b.stock - a.stock || porCodigo(a, b);
        case 'menor':
          return a.stock - b.stock || porCodigo(a, b);
        default:
          return this.rango(a) - this.rango(b) || porCodigo(a, b);
      }
    });
  }

  alternarEstado(e: 'normal' | 'bajo' | 'agotado') {
    this.estado.update((actual) => (actual === e ? '' : e));
  }

  // Al cambiar de almacén se descartan los filtros que solo tienen sentido en la otra vista
  cambiarAlmacen(valor: string) {
    this.almacen.set(valor);
    if (valor) this.soloAlertas.set(false);
    else if (this.estado() === 'sinminimo') this.estado.set('');
  }

  limpiarFiltros() {
    this.busqueda.set('');
    this.almacen.set('');
    this.estado.set('');
    this.soloAlertas.set(false);
    this.orden.set('estado');
  }

  // ---------- Presentación ----------
  private redondear(n: number): number {
    return Math.round(n * 10000) / 10000;
  }

  // Lectura numérica del margen respecto al mínimo que corresponde a la vista
  margen(v: FilaVista): string {
    const u = v.fila.unidad;
    const falta = this.redondear(v.minimo - v.stock);
    switch (v.estado) {
      case 'AGOTADO':
        return v.minimo > 0 ? `Faltan ${this.redondear(v.minimo)} ${u}` : 'Sin existencias';
      case 'BAJO':
        return falta > 0
          ? `Faltan ${falta} ${u} para llegar al mínimo`
          : 'En el mínimo: sin margen';
      case 'NORMAL':
        return v.minimo > 0
          ? `+${this.redondear(v.stock - v.minimo)} ${u} sobre el mínimo`
          : 'Sin mínimo configurado';
      default:
        return 'Sin mínimo en este almacén';
    }
  }

  claseMargen(estado: EstadoStock): string {
    switch (estado) {
      case 'AGOTADO':
        return 'text-rose-600';
      case 'BAJO':
        return 'text-amber-700';
      case 'NORMAL':
        return 'text-slate-500';
      default:
        return 'text-slate-400';
    }
  }

  // Quita el prefijo "Almacén " (y el "de ") para que las etiquetas sean cortas
  corto(nombre: string): string {
    return nombre.replace(/^Almacén (de )?/, '');
  }

  // Color de cada almacén en el desglose, según su propio mínimo
  chipAlmacen(a: StockAlmacen): string {
    if (a.estado === 'AGOTADO') return 'bg-rose-50 border border-rose-200 text-rose-700';
    if (a.estado === 'BAJO') return 'bg-amber-50 border border-amber-200 text-amber-800';
    if (a.estado === 'NORMAL') return 'bg-slate-100 text-slate-700';
    return a.stock > 0 ? 'bg-slate-100 text-slate-700' : 'bg-slate-50 text-slate-400';
  }

  tituloAlmacen(a: StockAlmacen, unidad: string): string {
    return (
      `${a.almacen}: ${a.stock} ${unidad} · ` + (a.minimo > 0 ? `mínimo ${a.minimo}` : 'sin mínimo')
    );
  }

  nombresEnAlerta(v: FilaVista): string {
    return v.enAlerta.map((a) => this.corto(a.almacen)).join(', ');
  }

  // ---------- Mínimos (administrador) ----------
  abrirMinimos(v: FilaVista) {
    this.modal.set(v.fila);
  }

  // El backend ya guardó: se vuelven a leer los datos y se avisa
  alGuardarMinimos() {
    this.filasStock.set(this.catalogos.filasStock);
    this.modal.set(null);
    this.aviso.set('Mínimos actualizados correctamente.');
    clearTimeout(this.temporizador);
    this.temporizador = setTimeout(() => this.aviso.set(''), 4000);
  }
}
