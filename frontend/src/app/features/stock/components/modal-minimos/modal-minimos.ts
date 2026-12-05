import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideX } from '@lucide/angular';
import { EstadoStock, FilaStock } from '@shared/models/inventario';
import { Catalogos } from '@shared/services/catalogos';
import { mensajeError } from '@shared/utils/errores';
import { claseCampoTabla, maximoDosDecimales } from '@shared/utils/validaciones';

interface CampoAlmacen {
  almacenId: number;
  almacen: string;
  stock: number;
  estado: EstadoStock; // estado actual (antes de editar)
  minimo: number | null; // vacío = sin mínimo
}

// Edición de los mínimos de un material (solo administrador): el consolidado y el de cada almacén
@Component({
  selector: 'app-modal-minimos',
  imports: [FormsModule, LucideX],
  templateUrl: './modal-minimos.html',
  host: { '(document:keydown.escape)': 'cerrar.emit()' }, // la tecla Esc también cierra
})
export class ModalMinimos implements OnInit {
  private catalogos = inject(Catalogos);

  fila = input.required<FilaStock>();
  cerrar = output<void>();
  guardado = output<void>();

  consolidado: number | null = null;
  campos: CampoAlmacen[] = [];

  intentado = signal(false);
  enviando = signal(false);
  error = signal('');

  clase = claseCampoTabla;

  etiqueta: Record<EstadoStock, string> = {
    NORMAL: 'Normal',
    BAJO: 'Bajo',
    AGOTADO: 'Agotado',
    SIN_MINIMO: 'Sin mínimo',
  };
  chip: Record<EstadoStock, string> = {
    NORMAL: 'bg-emerald-100 text-emerald-700',
    BAJO: 'bg-amber-100 text-amber-700',
    AGOTADO: 'bg-rose-100 text-rose-700',
    SIN_MINIMO: 'bg-slate-100 text-slate-500',
  };

  ngOnInit() {
    const f = this.fila();
    this.consolidado = f.minimo;
    this.campos = f.almacenes.map((a) => ({
      almacenId: a.almacenId,
      almacen: a.almacen,
      stock: a.stock,
      estado: a.estado,
      minimo: a.minimo > 0 ? a.minimo : null,
    }));
  }

  // ---------- Validaciones (las mismas reglas que aplica el backend) ----------
  private vNumero(v: number): string {
    if (Number.isNaN(v) || v < 0) return 'No puede ser negativo';
    if (this.fila().permiteDecimales) {
      return maximoDosDecimales(v) ? '' : 'Máx. 2 decimales';
    }
    return Number.isInteger(v) ? '' : 'Solo enteros';
  }

  vConsolidado(): string {
    const v = this.consolidado;
    if (v === null || v === undefined) return 'Obligatorio (0 o más)';
    return this.vNumero(v);
  }

  vAlmacen(c: CampoAlmacen): string {
    return c.minimo === null || c.minimo === undefined ? '' : this.vNumero(c.minimo);
  }

  suma(): number {
    const total = this.campos.reduce((t, c) => t + (c.minimo ?? 0), 0);
    return Math.round(total * 10000) / 10000;
  }

  // La suma de los mínimos de los almacenes no puede superar al consolidado
  vSuma(): string {
    const cons = this.consolidado ?? 0;
    return this.suma() > cons
      ? `La suma de los almacenes (${this.suma()}) supera el mínimo consolidado (${cons}).`
      : '';
  }

  // Errores que se muestran solo después de intentar guardar
  e(mensaje: string) {
    return this.intentado() ? mensaje : '';
  }

  private valido(): boolean {
    return !this.vConsolidado() && this.campos.every((c) => !this.vAlmacen(c)) && !this.vSuma();
  }

  guardar() {
    if (this.enviando()) return;
    this.intentado.set(true);
    if (!this.valido()) return;

    this.enviando.set(true);
    this.error.set('');

    this.catalogos
      .guardarMinimos(this.fila().materialId, {
        stockMinimo: this.consolidado ?? 0,
        almacenes: this.campos.map((c) => ({ almacenId: c.almacenId, stockMinimo: c.minimo ?? 0 })),
      })
      .subscribe({
        next: () => {
          this.enviando.set(false);
          this.guardado.emit();
        },
        error: (e: HttpErrorResponse) => {
          this.enviando.set(false);
          this.error.set(mensajeError(e));
        },
      });
  }
}
