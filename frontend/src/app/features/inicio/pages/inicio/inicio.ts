import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  LucideArrowLeftRight,
  LucideCalendarDays,
  LucideCircleX,
  LucideClipboardCheck,
  LucidePackageMinus,
  LucidePackagePlus,
  LucideTrendingUp,
  LucideTriangleExclamationPoint,
} from '@lucide/angular';
import { Operacion } from '@shared/models/inventario';
import { Catalogos } from '@shared/services/catalogos';
import { Operaciones } from '@shared/services/operaciones';
import { DetalleOperacion } from '@shared/components/detalle-operacion/detalle-operacion';
import { COLOR_BARRA, cantidadMateriales, resumenAlmacen, titulo } from '@shared/utils/operaciones';
import { Sesion } from '@core/auth/sesion';

const CRITICOS_VISIBLES = 5; // cuántos materiales críticos se muestran en Inicio

@Component({
  selector: 'app-inicio',
  imports: [
    RouterLink,
    DetalleOperacion,
    LucideArrowLeftRight,
    LucideCalendarDays,
    LucideCircleX,
    LucideClipboardCheck,
    LucidePackageMinus,
    LucidePackagePlus,
    LucideTrendingUp,
    LucideTriangleExclamationPoint,
  ],
  templateUrl: './inicio.html',
  styleUrl: './inicio.css',
})
export class Inicio {
  private operaciones = inject(Operaciones);
  private catalogos = inject(Catalogos);
  sesion = inject(Sesion);

  // Últimas operaciones y detalle de la seleccionada
  ultimos = this.operaciones.ultimas(5);
  seleccionada = signal<Operacion | null>(null);

  barra = COLOR_BARRA;
  titulo = titulo;
  almacen = resumenAlmacen;
  materiales = cantidadMateriales;

  // Stock: contadores y los materiales más urgentes
  resumenStock = this.catalogos.resumenStock;
  stockCritico = this.catalogos.stockCritico.slice(0, CRITICOS_VISIBLES);
  totalCritico = this.catalogos.stockCritico.length;

  // Actividad
  resumenMes = this.calcularMes();
  operacionesHoy = this.calcularHoy();
  masMovidos = this.calcularMasMovidos();

  mesTexto = this.nombreMes();

  private nombreMes(): string {
    const hoy = new Date();
    const mes = hoy.toLocaleDateString('es', { month: 'long' });
    return mes.charAt(0).toUpperCase() + mes.slice(1) + ' ' + hoy.getFullYear();
  }

  private delMes(): Operacion[] {
    const mes = new Date().toLocaleDateString('en-CA').slice(0, 7); // ej. 2026-11
    return this.operaciones.todas().filter((o) => o.fecha.startsWith(mes));
  }

  private calcularMes() {
    const delMes = this.delMes();
    const cuenta = (tipo: Operacion['tipo']) => delMes.filter((o) => o.tipo === tipo).length;
    return {
      total: delMes.length,
      ingresos: cuenta('INGRESO'),
      salidas: cuenta('SALIDA'),
      transferencias: cuenta('TRANSFERENCIA'),
      ajustes: cuenta('AJUSTE'),
    };
  }

  private calcularHoy(): number {
    const hoy = new Date().toLocaleDateString('en-CA'); // ej. 2026-11-30
    return this.operaciones.todas().filter((o) => o.fecha === hoy).length;
  }

  // Materiales que aparecen en más operaciones del mes (los ajustes no cuentan: no son consumo)
  private calcularMasMovidos() {
    const conteo = new Map<string, { codigo: string; nombre: string; operaciones: number }>();
    for (const o of this.delMes().filter((x) => x.tipo !== 'AJUSTE')) {
      const vistos = new Set<string>();
      for (const m of o.movimientos) {
        if (vistos.has(m.codigo)) continue;
        vistos.add(m.codigo);
        const actual = conteo.get(m.codigo) ?? {
          codigo: m.codigo,
          nombre: m.material,
          operaciones: 0,
        };
        actual.operaciones++;
        conteo.set(m.codigo, actual);
      }
    }
    const lista = [...conteo.values()]
      .sort((a, b) => b.operaciones - a.operaciones || a.codigo.localeCompare(b.codigo))
      .slice(0, 5);
    const maximo = lista[0]?.operaciones ?? 1;
    return lista.map((m) => ({ ...m, porcentaje: Math.round((m.operaciones / maximo) * 100) }));
  }
}
