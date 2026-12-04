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
  hoyISO,
  irAId,
  irAlPrimerError,
  limpiarNumero,
  maximoDosDecimales,
  unirLista,
} from '@shared/utils/validaciones';

interface Linea {
  material: Material;
  stock: number; // stock en el origen al agregar la fila
  cantidad: number | null;
}

@Component({
  selector: 'app-nueva-transferencia',
  imports: [
    FormsModule,
    LucidePlus,
    LucideTrash,
    BuscadorMateriales,
    EncabezadoFormulario,
    AccionesFormulario,
  ],
  templateUrl: './nueva-transferencia.html',
  styleUrl: './nueva-transferencia.css',
})
export class NuevaTransferencia {
  private operaciones = inject(Operaciones);
  private catalogos = inject(Catalogos);

  // Catálogos (vienen del servicio)
  almacenes = this.catalogos.almacenes;
  motivos = this.catalogos.motivosTransferencia;
  materiales = this.catalogos.materiales;

  // Reglas del motivo elegido y documentos que admite (cambian al elegir el motivo)
  regla = signal<MotivoRegla | null>(null);
  tiposDocumento: string[] = [];
  avisoDocumento = signal('');
  // Almacén que el motivo fija como origen o destino ('' = libre)
  origenFijo = computed(() =>
    this.catalogos.nombreAlmacen(this.regla()?.almacenOrigenFijoId ?? null),
  );
  destinoFijo = computed(() =>
    this.catalogos.nombreAlmacen(this.regla()?.almacenDestinoFijoId ?? null),
  );
  notaDireccion = computed(() => {
    if (this.origenFijo()) return `Este motivo solo permite transferir desde ${this.origenFijo()}.`;
    if (this.destinoFijo())
      return `Este motivo solo permite transferir hacia ${this.destinoFijo()}.`;
    return '';
  });
  placeholderObservaciones = computed(
    () => this.regla()?.ayudaObservaciones ?? 'Información adicional del traslado (opcional)',
  );

  // Datos de la transferencia (la fecha empieza con la de hoy)
  fecha = hoyISO();
  motivo = '';
  destino = '';
  tipoDocumento = '';
  numeroDocumento = '';
  observaciones = '';

  origen = signal('');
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
    this.numeroEstimado() ? `Transferencia N.º ${this.numeroEstimado()}` : '',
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
    this.operaciones.siguienteNumero('TRANSFERENCIA').subscribe({
      next: (n) => this.numeroEstimado.set(n),
      error: () => this.numeroEstimado.set(null),
    });
  }

  stockEn(codigo: string): number {
    return this.catalogos.stockEn(this.origen(), codigo);
  }

  // Solo materiales con stock en el origen
  disponibles = computed(() => this.materiales.filter((m) => this.stockEn(m.codigo) > 0));

  // Texto gris del buscador: muestra el stock en el origen
  detalleStock = (m: Material) => `${m.codigo} · Stock: ${this.stockEn(m.codigo)} ${m.unidad}`;

  // ---------- Motivo, documento y dirección ----------
  // Al elegir el motivo se filtran los documentos permitidos y se fija el almacén que el motivo exige
  cambiarMotivo(nombre: string) {
    this.motivo = nombre;
    const r = nombre ? this.catalogos.reglasDe('TRANSFERENCIA', nombre) : null;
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

    // Almacén fijo según el motivo (si cambia el origen, se vacían las filas porque cambia el stock)
    const origenFijo = this.origenFijo();
    if (origenFijo && this.origen() !== origenFijo) {
      this.cambiarOrigen(origenFijo);
    }
    const destinoFijo = this.destinoFijo();
    if (destinoFijo) {
      this.destino = destinoFijo;
      if (this.origen() === destinoFijo) this.cambiarOrigen('');
    }
  }

  elegirDocumento(nombre: string) {
    this.tipoDocumento = nombre;
    this.avisoDocumento.set('');
  }

  cambiarOrigen(valor: string) {
    this.origen.set(valor);
    if (this.destino === valor) this.destino = ''; // no puede ser el mismo almacén
    this.lineas.set([]); // el stock cambia, así que se vacía la tabla
  }

  // ---------- Validaciones ----------
  vOrigen() {
    return this.origen() ? '' : 'Selecciona el almacén de origen.';
  }
  vDestino() {
    if (!this.destino) return 'Selecciona el almacén de destino.';
    if (this.destino === this.origen()) return 'Debe ser distinto al de origen.';
    return '';
  }
  vMotivo() {
    return this.motivo ? '' : 'Selecciona un motivo.';
  }
  vTipoDocumento() {
    return this.tipoDocumento ? '' : 'Selecciona el tipo de documento.';
  }
  vObservaciones() {
    return this.regla()?.requiereObservaciones && !this.observaciones.trim()
      ? 'Las observaciones son obligatorias para este motivo.'
      : '';
  }
  vCantidad(l: Linea) {
    const c = l.cantidad;
    if (c === null || !(c > 0)) return 'Mayor que cero';
    if (l.material.permiteDecimales) {
      if (!maximoDosDecimales(c)) return 'Máx. 2 decimales';
    } else if (!Number.isInteger(c)) {
      return 'Solo enteros';
    }
    if (c > l.stock) return 'Máx. ' + l.stock;
    return '';
  }

  e(mensaje: string) {
    return this.intentado() ? mensaje : '';
  }

  errores() {
    return {
      fecha: this.e(errorFecha(this.fecha)),
      motivo: this.e(this.vMotivo()),
      origen: this.e(this.vOrigen()),
      destino: this.e(this.vDestino()),
      tipoDocumento: this.e(this.vTipoDocumento()),
      numero: this.e(errorNumero(this.numeroDocumento)),
      observaciones: this.e(this.vObservaciones()),
      lineas: this.e(this.lineas().length === 0 ? 'Agrega al menos un material.' : ''),
    };
  }

  private formularioValido(): boolean {
    const lineas = this.lineas();
    return (
      !errorFecha(this.fecha) &&
      !this.vMotivo() &&
      !this.vOrigen() &&
      !this.vDestino() &&
      !this.vTipoDocumento() &&
      !errorNumero(this.numeroDocumento) &&
      !this.vObservaciones() &&
      lineas.length > 0 &&
      lineas.every((l) => !this.vCantidad(l))
    );
  }

  // Texto de lo que falta, para la barra de acciones ('' = todo completo)
  avisoFaltantes(): string {
    const faltan: string[] = [];
    if (errorFecha(this.fecha)) faltan.push('Fecha');
    if (this.vMotivo()) faltan.push('Motivo');
    if (this.vOrigen()) faltan.push('Almacén de origen');
    if (this.vDestino()) faltan.push('Almacén de destino');
    if (this.vTipoDocumento()) faltan.push('Documento de respaldo');
    if (errorNumero(this.numeroDocumento)) faltan.push('N.º de documento');
    if (this.vObservaciones()) faltan.push('Observaciones');

    const lineas = this.lineas();
    if (lineas.length === 0) {
      faltan.push('agregar al menos 1 material');
    } else if (lineas.some((l) => this.vCantidad(l))) {
      faltan.push('cantidad válida en cada material');
    }
    return unirLista(faltan);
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
      { material: m, stock: this.stockEn(m.codigo), cantidad: null },
    ]);
  }

  quitar(index: number) {
    this.lineas.update((l) => l.filter((_, i) => i !== index));
  }

  // ---------- Cantidad y stock ----------
  admiteDecimales(l: Linea): boolean {
    return l.material.permiteDecimales;
  }

  private cantidadValida(l: Linea): number | null {
    return l.cantidad !== null && l.cantidad > 0 ? l.cantidad : null;
  }

  restanteOrigen(l: Linea): number | null {
    const c = this.cantidadValida(l);
    return c === null ? null : Math.round((l.stock - c) * 10000) / 10000;
  }

  stockDestino(l: Linea): number | null {
    return this.destino ? this.catalogos.stockEn(this.destino, l.material.codigo) : null;
  }

  nuevoDestino(l: Linea): number | null {
    const c = this.cantidadValida(l);
    const actual = this.stockDestino(l);
    return c === null || actual === null ? null : Math.round((actual + c) * 10000) / 10000;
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

    this.operaciones
      .registrar({
        tipo: 'TRANSFERENCIA',
        fecha: this.fecha,
        motivoId: this.catalogos.idMotivo('TRANSFERENCIA', this.motivo),
        tipoDocumentoId: this.catalogos.idTipoDocumento(this.tipoDocumento),
        serie: null,
        numeroDocumento: this.numeroDocumento.trim(),
        almacenId: this.catalogos.idAlmacen(this.origen()),
        almacenDestinoId: this.catalogos.idAlmacen(this.destino),
        observaciones: this.observaciones.trim() || null,
        items: this.lineas().map((l) => ({
          materialId: l.material.id,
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

  nuevaTransferencia() {
    this.fecha = hoyISO();
    this.motivo = '';
    this.regla.set(null);
    this.tiposDocumento = [];
    this.avisoDocumento.set('');
    this.destino = '';
    this.tipoDocumento = '';
    this.numeroDocumento = '';
    this.observaciones = '';
    this.origen.set('');
    this.lineas.set([]);
    this.intentado.set(false);
    this.error.set('');
    this.guardado.set(false);
    this.cargarCorrelativo();
    irAId('titulo-formulario', 'start');
  }
}
