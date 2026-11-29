import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucidePlus, LucideTrash } from '@lucide/angular';

import { Material } from '@shared/models/inventario';
import { Catalogos } from '@shared/services/catalogos';
import { BuscadorMateriales } from '@shared/components/buscador-materiales/buscador-materiales';
import { EncabezadoFormulario } from '@shared/components/encabezado-formulario/encabezado-formulario';
import { AccionesFormulario } from '@shared/components/acciones-formulario/acciones-formulario';
import {
  claseCampo,
  claseCampoTabla,
  errorFecha,
  errorNumero,
  errorSerie,
  hoyISO,
  irAId,
  irAlPrimerError,
  limpiarNumero,
  limpiarSerie,
} from '@shared/utils/validaciones';
import { HttpErrorResponse } from '@angular/common/http';
import { Operaciones } from '@shared/services/operaciones';
import { mensajeError } from '@shared/utils/errores';

interface Linea {
  material: Material;
  almacen: string;
  cantidad: number | null;
}

@Component({
  selector: 'app-nueva-salida',
  imports: [
    FormsModule,
    LucidePlus,
    LucideTrash,
    BuscadorMateriales,
    EncabezadoFormulario,
    AccionesFormulario,
  ],
  templateUrl: './nueva-salida.html',
  styleUrl: './nueva-salida.css',
})
export class NuevaSalida {
  private operaciones = inject(Operaciones);
  private catalogos = inject(Catalogos);

  // Catálogos (vienen del servicio)
  motivos = this.catalogos.motivosSalida;
  tiposDocumento = this.catalogos.tiposDocumentoSalida;
  areas = this.catalogos.areas;
  receptores = this.catalogos.receptores;
  almacenes = this.catalogos.almacenes;
  materiales = this.catalogos.materiales;

  // Datos de la salida (la fecha empieza vacía)
  fecha = '';
  motivo = '';
  tipoDocumento = '';
  serie = '';
  numeroDocumento = '';
  area = '';
  receptor = '';
  observaciones = '';

  lineas = signal<Linea[]>([]);
  seleccionados = computed(() => this.lineas().map((l) => l.material.codigo));
  modalAbierto = signal(false);

  intentado = signal(false);
  error = signal('');
  guardado = signal(false);
  numeroGuardado = signal(0);
  enviando = signal(false);

  clase = claseCampo;
  claseLinea = claseCampoTabla;
  get hoy() {
    return hoyISO();
  }

  // ---------- Validaciones ----------
  vMotivo() {
    return this.motivo ? '' : 'Selecciona un motivo.';
  }
  vTipoDocumento() {
    return this.tipoDocumento ? '' : 'Selecciona el tipo de documento.';
  }
  vAlmacen(l: Linea) {
    return l.almacen ? '' : 'Elige almacén';
  }
  vCantidad(l: Linea) {
    return l.cantidad !== null && l.cantidad > 0 ? '' : 'Mayor que cero';
  }

  e(mensaje: string) {
    return this.intentado() ? mensaje : '';
  }

  errores() {
    return {
      fecha: this.e(errorFecha(this.fecha)),
      motivo: this.e(this.vMotivo()),
      tipoDocumento: this.e(this.vTipoDocumento()),
      serie: this.e(errorSerie(this.serie)),
      numero: this.e(errorNumero(this.numeroDocumento)),
      lineas: this.e(this.lineas().length === 0 ? 'Agrega al menos un material.' : ''),
    };
  }

  private formularioValido(): boolean {
    const lineas = this.lineas();
    return (
      !errorFecha(this.fecha) &&
      !this.vMotivo() &&
      !this.vTipoDocumento() &&
      !errorSerie(this.serie) &&
      !errorNumero(this.numeroDocumento) &&
      lineas.length > 0 &&
      lineas.every((l) => !this.vAlmacen(l) && !this.vCantidad(l))
    );
  }

  alEscribirSerie(ev: Event) {
    this.serie = limpiarSerie(ev);
  }
  alEscribirNumero(ev: Event) {
    this.numeroDocumento = limpiarNumero(ev);
  }

  // ---------- Materiales ----------
  abrirBuscador() {
    this.modalAbierto.set(true);
  }
  cerrarBuscador() {
    this.modalAbierto.set(false);
  }

  agregar(m: Material) {
    if (this.seleccionados().includes(m.codigo)) return;
    this.lineas.update((l) => [...l, { material: m, almacen: '', cantidad: null }]);
  }

  quitar(index: number) {
    this.lineas.update((l) => l.filter((_, i) => i !== index));
  }

  // ---------- Guardar ----------
  guardar() {
    if (this.guardado() || this.enviando()) return;
    this.intentado.set(true);

    if (!this.formularioValido()) {
      this.error.set('Revisa los campos marcados en rojo.');
      irAlPrimerError();
      return;
    }
    this.error.set('');
    this.enviando.set(true);

    this.operaciones
      .registrar({
        tipo: 'SALIDA',
        fecha: this.fecha,
        motivoId: this.catalogos.idMotivo('SALIDA', this.motivo),
        tipoDocumentoId: this.catalogos.idTipoDocumento(this.tipoDocumento),
        serie: this.serie.trim() || null,
        numeroDocumento: this.numeroDocumento.trim(),
        areaId: this.catalogos.idArea(this.area),
        receptorId: this.catalogos.idReceptor(this.receptor),
        observaciones: this.observaciones.trim() || null,
        items: this.lineas().map((l) => ({
          materialId: l.material.id,
          almacenId: this.catalogos.idAlmacen(l.almacen),
          cantidad: l.cantidad ?? 0,
        })),
      })
      .subscribe({
        next: (op) => {
          this.numeroGuardado.set(op.numero);
          this.guardado.set(true);
          this.enviando.set(false);
          irAId('mensaje-guardado');
        },
        error: (e: HttpErrorResponse) => {
          this.enviando.set(false);
          this.error.set(mensajeError(e));
        },
      });
  }

  nuevaSalida() {
    this.fecha = '';
    this.motivo = '';
    this.tipoDocumento = '';
    this.serie = '';
    this.numeroDocumento = '';
    this.area = '';
    this.receptor = '';
    this.observaciones = '';
    this.lineas.set([]);
    this.intentado.set(false);
    this.error.set('');
    this.guardado.set(false);
    irAId('titulo-formulario', 'start');
  }
}
