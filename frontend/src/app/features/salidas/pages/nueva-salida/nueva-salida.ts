import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucidePlus, LucideTrash } from '@lucide/angular';
import { Material, MotivoRegla } from '@shared/models/inventario';
import { Catalogos } from '@shared/services/catalogos';
import { Operaciones } from '@shared/services/operaciones';
import { BuscadorMateriales } from '@shared/components/buscador-materiales/buscador-materiales';
import { EncabezadoFormulario } from '@shared/components/encabezado-formulario/encabezado-formulario';
import { AccionesFormulario } from '@shared/components/acciones-formulario/acciones-formulario';
import { mensajeError } from '@shared/utils/errores';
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
  maximoDosDecimales,
  unirLista,
} from '@shared/utils/validaciones';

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
  areas = this.catalogos.areas;
  receptores = this.catalogos.receptores;
  almacenes = this.catalogos.almacenes;
  materiales = this.catalogos.materiales;

  // Reglas del motivo elegido y documentos que admite (cambian al elegir el motivo)
  regla = signal<MotivoRegla | null>(null);
  tiposDocumento: string[] = [];
  avisoDocumento = signal('');
  etiquetaTercero = computed(() => this.regla()?.etiquetaTercero ?? '');
  // Con receptor, el área es la que solicita; sin receptor (p. ej. una baja) es la responsable
  etiquetaArea = computed(() =>
    this.regla()?.requiereReceptor ? 'Área solicitante' : 'Área responsable',
  );
  placeholderObservaciones = computed(
    () => this.regla()?.ayudaObservaciones ?? 'Información adicional (opcional)',
  );

  // Datos de la salida (la fecha empieza con la de hoy)
  fecha = hoyISO();
  motivo = '';
  tipoDocumento = '';
  numeroDocumento = '';
  serie = '';
  area = '';
  receptor = '';
  tercero = '';
  observaciones = '';

  // "" = Libre: no rellena el almacén de las filas
  almacenGeneral = '';

  lineas = signal<Linea[]>([]);
  seleccionados = computed(() => this.lineas().map((l) => l.material.codigo));
  modalAbierto = signal(false);

  intentado = signal(false);
  error = signal('');
  enviando = signal(false);
  guardado = signal(false);
  numeroGuardado = signal(0);

  numeroEstimado = signal<number | null>(null);
  etiquetaCorrelativo = computed(() =>
    this.numeroEstimado() ? `Salida N.º ${this.numeroEstimado()}` : '',
  );

  clase = claseCampo;
  claseLinea = claseCampoTabla;
  get hoy() {
    return hoyISO();
  }

  constructor() {
    this.cargarCorrelativo();
  }

  private cargarCorrelativo() {
    this.operaciones.siguienteNumero('SALIDA').subscribe({
      next: (n) => this.numeroEstimado.set(n),
      error: () => this.numeroEstimado.set(null),
    });
  }

  // ---------- Motivo y documento ----------
  // Al elegir el motivo se filtran los documentos permitidos y se muestran u ocultan los campos que exige
  cambiarMotivo(nombre: string) {
    this.motivo = nombre;
    const r = nombre ? this.catalogos.reglasDe('SALIDA', nombre) : null;
    this.regla.set(r);
    this.tiposDocumento = r ? r.documentosPermitidos.map((d) => d.nombre) : [];

    // Si el documento elegido ya no corresponde al nuevo motivo, se limpia (y se avisa)
    if (!this.tiposDocumento.includes(this.tipoDocumento)) {
      const habiaDocumento = !!this.tipoDocumento;
      this.tipoDocumento = this.tiposDocumento.length === 1 ? this.tiposDocumento[0] : '';
      this.avisoDocumento.set(
        habiaDocumento && !this.tipoDocumento
          ? 'Se limpió el tipo de documento porque no corresponde a este motivo.'
          : '',
      );
    }

    if (!r?.requiereArea) this.area = '';
    if (!r?.requiereReceptor) this.receptor = '';
    if (!r?.requiereTercero) this.tercero = '';
  }

  elegirDocumento(nombre: string) {
    this.tipoDocumento = nombre;
    this.avisoDocumento.set('');
  }

  // ---------- Validaciones ----------
  vMotivo() {
    return this.motivo ? '' : 'Selecciona un motivo.';
  }
  vTipoDocumento() {
    return this.tipoDocumento ? '' : 'Selecciona el tipo de documento.';
  }
  vArea() {
    return this.regla()?.requiereArea && !this.area
      ? `Selecciona el ${this.etiquetaArea().toLowerCase()}.`
      : '';
  }
  vReceptor() {
    return this.regla()?.requiereReceptor && !this.receptor ? 'Selecciona el receptor.' : '';
  }
  vTercero() {
    const r = this.regla();
    if (!r?.requiereTercero || this.tercero.trim()) return '';
    return `Indica ${(r.etiquetaTercero ?? 'el dato').toLowerCase()}.`;
  }
  vObservaciones() {
    return this.regla()?.requiereObservaciones && !this.observaciones.trim()
      ? 'Las observaciones son obligatorias para este motivo.'
      : '';
  }
  vAlmacen(l: Linea) {
    return l.almacen ? '' : 'Elige almacén';
  }
  vCantidad(l: Linea) {
    const c = l.cantidad;
    if (c === null || !(c > 0)) return 'Mayor que cero';
    if (l.material.permiteDecimales) {
      if (!maximoDosDecimales(c)) return 'Máx. 2 decimales';
    } else if (!Number.isInteger(c)) {
      return 'Solo enteros';
    }
    const stock = this.stockActual(l);
    if (stock !== null && c > stock) return 'Máx. ' + stock;
    return '';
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
      area: this.e(this.vArea()),
      receptor: this.e(this.vReceptor()),
      tercero: this.e(this.vTercero()),
      observaciones: this.e(this.vObservaciones()),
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
      !this.vArea() &&
      !this.vReceptor() &&
      !this.vTercero() &&
      !this.vObservaciones() &&
      lineas.length > 0 &&
      lineas.every((l) => !this.vAlmacen(l) && !this.vCantidad(l))
    );
  }

  // Texto de lo que falta, para la barra de acciones ('' = todo completo)
  avisoFaltantes(): string {
    const faltan: string[] = [];
    if (errorFecha(this.fecha)) faltan.push('Fecha');
    if (this.vMotivo()) faltan.push('Motivo');
    if (this.vTipoDocumento()) faltan.push('Tipo de documento');
    if (errorNumero(this.numeroDocumento)) faltan.push('N.º de documento');
    if (errorSerie(this.serie)) faltan.push('Serie válida');
    if (this.vArea()) faltan.push(this.etiquetaArea());
    if (this.vReceptor()) faltan.push('Receptor');
    if (this.vTercero()) faltan.push(this.etiquetaTercero());
    if (this.vObservaciones()) faltan.push('Observaciones');

    const lineas = this.lineas();
    if (lineas.length === 0) {
      faltan.push('agregar al menos 1 material');
    } else {
      if (lineas.some((l) => this.vAlmacen(l))) faltan.push('almacén en cada material');
      if (lineas.some((l) => this.vCantidad(l))) faltan.push('cantidad válida en cada material');
    }
    return unirLista(faltan);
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
    this.lineas.update((l) => [
      ...l,
      { material: m, almacen: this.almacenGeneral, cantidad: null },
    ]);
  }

  quitar(index: number) {
    this.lineas.update((l) => l.filter((_, i) => i !== index));
  }

  // ---------- Almacén ----------
  // El almacén general se aplica a todas las filas (también a las que se cambiaron a mano)
  cambiarAlmacenGeneral(valor: string) {
    this.almacenGeneral = valor;
    if (!valor) return;
    for (const l of this.lineas()) {
      l.almacen = valor;
    }
  }

  // Cambiar el almacén de una fila a mano deja el almacén general en "Libre"
  cambiarAlmacenLinea(l: Linea, valor: string) {
    l.almacen = valor;
    this.almacenGeneral = '';
  }

  // ---------- Cantidad y stock ----------
  admiteDecimales(l: Linea): boolean {
    return l.material.permiteDecimales;
  }

  stockActual(l: Linea): number | null {
    return l.almacen ? this.catalogos.stockEn(l.almacen, l.material.codigo) : null;
  }

  stockRestante(l: Linea): number | null {
    const actual = this.stockActual(l);
    if (actual === null || !l.cantidad || l.cantidad <= 0) return null;
    return Math.round((actual - l.cantidad) * 10000) / 10000;
  }

  // ---------- Guardar ----------
  guardar() {
    if (this.guardado() || this.enviando()) return;
    this.intentado.set(true);

    if (!this.formularioValido()) {
      this.error.set(''); // la barra de acciones ya indica qué falta
      irAlPrimerError();
      return;
    }
    this.error.set('');
    this.enviando.set(true);

    // Solo se envía lo que el motivo admite (el backend rechaza el resto)
    const r = this.regla();

    this.operaciones
      .registrar({
        tipo: 'SALIDA',
        fecha: this.fecha,
        motivoId: this.catalogos.idMotivo('SALIDA', this.motivo),
        tipoDocumentoId: this.catalogos.idTipoDocumento(this.tipoDocumento),
        serie: this.serie.trim() || null,
        numeroDocumento: this.numeroDocumento.trim(),
        areaId: r?.requiereArea ? this.catalogos.idArea(this.area) : null,
        receptorId: r?.requiereReceptor ? this.catalogos.idReceptor(this.receptor) : null,
        tercero: r?.requiereTercero ? this.tercero.trim() : null,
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
    this.fecha = hoyISO();
    this.motivo = '';
    this.regla.set(null);
    this.tiposDocumento = [];
    this.avisoDocumento.set('');
    this.tipoDocumento = '';
    this.numeroDocumento = '';
    this.serie = '';
    this.area = '';
    this.receptor = '';
    this.tercero = '';
    this.observaciones = '';
    this.almacenGeneral = '';
    this.lineas.set([]);
    this.intentado.set(false);
    this.error.set('');
    this.guardado.set(false);
    this.cargarCorrelativo();
    irAId('titulo-formulario', 'start');
  }
}
