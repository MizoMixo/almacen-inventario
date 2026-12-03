import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { LucideDownload, LucidePlus, LucideTrash } from '@lucide/angular';
import { Material } from '@shared/models/inventario';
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
  hoyISO,
  irAId,
  irAlPrimerError,
  maximoDosDecimales,
  unirLista,
} from '@shared/utils/validaciones';

interface Linea {
  material: Material;
  sistema: number;
  fisico: number | null;
  nota: string;
}

@Component({
  selector: 'app-nuevo-ajuste',
  imports: [
    FormsModule,
    LucideDownload,
    LucidePlus,
    LucideTrash,
    BuscadorMateriales,
    EncabezadoFormulario,
    AccionesFormulario,
  ],
  templateUrl: './nuevo-ajuste.html',
  styleUrl: './nuevo-ajuste.css',
})
export class NuevoAjuste {
  private route = inject(ActivatedRoute);
  private operaciones = inject(Operaciones);
  private catalogos = inject(Catalogos);

  // Catálogos (vienen del servicio)
  almacenes = this.catalogos.almacenes;
  tipos = this.catalogos.tiposAjuste;
  tipoGeneral = this.catalogos.tipoAjusteGeneral;
  materiales = this.catalogos.materiales;

  // Datos del ajuste (la fecha empieza con la de hoy). Desde "Conteo general trimestral" el tipo ya viene elegido.
  fecha = hoyISO();
  tipo =
    this.route.snapshot.queryParamMap.get('tipo') === 'general' ? this.tipoGeneral : this.tipos[0];
  documento = '';
  justificacion = '';

  almacen = signal('');
  lineas = signal<Linea[]>([]);
  seleccionados = computed(() => this.lineas().map((l) => l.material.codigo));
  filtro = signal('');
  modalAbierto = signal(false);

  intentado = signal(false);
  error = signal('');
  enviando = signal(false);
  guardado = signal(false);
  numeroGuardado = signal(0);

  numeroEstimado = signal<number | null>(null);
  etiquetaCorrelativo = computed(() =>
    this.numeroEstimado() ? `Ajuste N.º ${this.numeroEstimado()}` : '',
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
    this.operaciones.siguienteNumero('AJUSTE').subscribe({
      next: (n) => this.numeroEstimado.set(n),
      error: () => this.numeroEstimado.set(null),
    });
  }

  esGeneral() {
    return this.tipo === this.tipoGeneral;
  }

  sistemaEn(codigo: string): number {
    return this.catalogos.stockEn(this.almacen(), codigo);
  }

  // Texto gris del buscador: muestra el stock del sistema
  detalleSistema = (m: Material) =>
    `${m.codigo} · Stock sistema: ${this.sistemaEn(m.codigo)} ${m.unidad}`;

  cambiarAlmacen(valor: string) {
    this.almacen.set(valor);
    this.lineas.set([]); // el stock del sistema cambia, así que se vacía la tabla
    if (valor && this.esGeneral()) this.cargarTodos();
  }

  cambiarTipo(valor: string) {
    this.tipo = valor;
    if (this.esGeneral() && this.almacen() && this.lineas().length === 0) this.cargarTodos();
  }

  // ---------- Validaciones ----------
  vAlmacen() {
    return this.almacen() ? '' : 'Selecciona el almacén.';
  }
  vTipo() {
    return this.tipo ? '' : 'Selecciona el tipo de ajuste.';
  }
  vDocumento(): string {
    const d = this.documento.trim();
    if (!d) return ''; // es opcional
    return /^[A-Z0-9][A-Z0-9\-\/]{0,29}$/.test(d)
      ? ''
      : 'Usa letras, números, guion o barra (máx. 30).';
  }
  vJustificacion(): string {
    const j = this.justificacion.trim();
    if (!j) return 'Describe el motivo del ajuste.';
    if (j.length < 10) return 'Escribe al menos 10 caracteres.';
    if (!/[A-Za-zÁÉÍÓÚáéíóúÑñ]/.test(j)) return 'Debe incluir texto, no solo números o símbolos.';
    return '';
  }
  vFisico(l: Linea) {
    const f = l.fisico;
    if (f === null || f === undefined || f < 0) return 'Obligatorio (0 o más)';
    if (l.material.permiteDecimales) {
      return maximoDosDecimales(f) ? '' : 'Máx. 2 decimales';
    }
    return Number.isInteger(f) ? '' : 'Solo enteros';
  }

  e(mensaje: string) {
    return this.intentado() ? mensaje : '';
  }

  errores() {
    return {
      fecha: this.e(errorFecha(this.fecha)),
      almacen: this.e(this.vAlmacen()),
      tipo: this.e(this.vTipo()),
      documento: this.e(this.vDocumento()),
      justificacion: this.e(this.vJustificacion()),
      lineas: this.e(this.lineas().length === 0 ? 'Agrega al menos un material.' : ''),
    };
  }

  private formularioValido(): boolean {
    const lineas = this.lineas();
    return (
      !errorFecha(this.fecha) &&
      !this.vAlmacen() &&
      !this.vTipo() &&
      !this.vDocumento() &&
      !this.vJustificacion() &&
      lineas.length > 0 &&
      lineas.every((l) => !this.vFisico(l))
    );
  }

  // Texto de lo que falta, para la barra de acciones ('' = todo completo)
  avisoFaltantes(): string {
    const faltan: string[] = [];
    if (errorFecha(this.fecha)) faltan.push('Fecha');
    if (this.vAlmacen()) faltan.push('Almacén');
    if (this.vTipo()) faltan.push('Tipo de ajuste');
    if (this.vDocumento()) faltan.push('Acta válida');
    if (this.vJustificacion()) faltan.push('Justificación');

    const lineas = this.lineas();
    if (lineas.length === 0) {
      faltan.push('agregar al menos 1 material');
    } else if (lineas.some((l) => this.vFisico(l))) {
      faltan.push('stock físico válido en cada material');
    } else if (lineas.every((l) => (this.diferencia(l) ?? 0) === 0)) {
      faltan.push('al menos una diferencia con el sistema');
    }
    return unirLista(faltan);
  }

  alEscribirDocumento(ev: Event) {
    const el = ev.target as HTMLInputElement;
    el.value = el.value.toUpperCase().replace(/[^A-Z0-9\-\/]/g, '');
    this.documento = el.value;
  }

  // ---------- Tabla y materiales ----------
  lineasVisibles = computed(() => {
    const texto = this.filtro().toLowerCase().trim();
    return this.lineas().filter(
      (l) =>
        l.material.codigo.toLowerCase().includes(texto) ||
        l.material.nombre.toLowerCase().includes(texto),
    );
  });

  abrirBuscador() {
    this.modalAbierto.set(true);
  }
  cerrarBuscador() {
    this.modalAbierto.set(false);
  }

  // El stock físico empieza igual al del sistema
  private nuevaLinea(m: Material): Linea {
    const sistema = this.sistemaEn(m.codigo);
    return { material: m, sistema, fisico: sistema, nota: '' };
  }

  agregar(m: Material) {
    if (this.seleccionados().includes(m.codigo)) return;
    this.lineas.update((l) => [...l, this.nuevaLinea(m)]);
  }

  cargarTodos() {
    const usados = this.seleccionados();
    const nuevas = this.materiales
      .filter((m) => !usados.includes(m.codigo))
      .map((m) => this.nuevaLinea(m));
    this.lineas.update((l) => [...l, ...nuevas]);
  }

  quitar(codigo: string) {
    this.lineas.update((l) => l.filter((x) => x.material.codigo !== codigo));
  }

  // Diferencia = stock físico contado - stock del sistema
  diferencia(l: Linea): number | null {
    if (l.fisico === null || l.fisico === undefined) return null;
    return Math.round((l.fisico - l.sistema) * 10000) / 10000;
  }

  resumen() {
    let sobrantes = 0,
      faltantes = 0,
      sinCambio = 0;
    for (const l of this.lineas()) {
      const d = this.diferencia(l);
      if (d === null) continue;
      if (d > 0) sobrantes++;
      else if (d < 0) faltantes++;
      else sinCambio++;
    }
    return { sobrantes, faltantes, sinCambio };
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

    // Solo las líneas con diferencia generan movimientos
    const hayDiferencias = this.lineas().some((l) => (this.diferencia(l) ?? 0) !== 0);
    if (!hayDiferencias) {
      this.error.set('No hay diferencias que aplicar: todo coincide con el stock del sistema.');
      return;
    }
    this.error.set('');
    this.enviando.set(true);

    this.operaciones
      .registrar({
        tipo: 'AJUSTE',
        fecha: this.fecha,
        motivoId: this.catalogos.idMotivo('AJUSTE', this.tipo),
        tipoDocumentoId: null,
        serie: null,
        numeroDocumento: this.documento.trim() || null, // en los ajustes guarda el acta
        almacenId: this.catalogos.idAlmacen(this.almacen()),
        observaciones: this.justificacion.trim() || null,
        // "cantidad" es el stock FÍSICO contado; el backend calcula la diferencia
        items: this.lineas().map((l) => ({
          materialId: l.material.id,
          cantidad: l.fisico ?? 0,
          nota: l.nota.trim() || null,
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

  nuevoAjuste() {
    this.fecha = hoyISO();
    this.tipo = this.tipos[0];
    this.documento = '';
    this.justificacion = '';
    this.almacen.set('');
    this.lineas.set([]);
    this.filtro.set('');
    this.intentado.set(false);
    this.error.set('');
    this.guardado.set(false);
    this.cargarCorrelativo();
    irAId('titulo-formulario', 'start');
  }
}
