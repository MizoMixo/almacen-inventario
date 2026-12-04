import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { LucideDownload, LucidePlus, LucideTrash } from '@lucide/angular';
import { CausaDiferencia, Material, MotivoRegla } from '@shared/models/inventario';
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
  causa: string; // nombre de la causa de la diferencia ('' = sin elegir)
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
  motivos = this.catalogos.tiposAjuste;
  tipoGeneral = this.catalogos.tipoAjusteGeneral;
  materiales = this.catalogos.materiales;

  // Causas ofrecidas según el signo de la diferencia (las "AMBOS" valen para los dos casos)
  causasFaltante = this.catalogos.causas
    .filter((c) => c.aplicaA !== 'SOBRANTE')
    .map((c) => c.nombre);
  causasSobrante = this.catalogos.causas
    .filter((c) => c.aplicaA !== 'FALTANTE')
    .map((c) => c.nombre);
  causasTodas = this.catalogos.causas;

  // Reglas del motivo elegido y documentos que admite (cambian al elegir el motivo)
  regla = signal<MotivoRegla | null>(null);
  tiposDocumento: string[] = [];
  avisoDocumento = signal('');
  placeholderObservaciones = computed(
    () => this.regla()?.ayudaObservaciones ?? 'Información adicional del ajuste (opcional)',
  );

  // Nota azul con las reglas del motivo (se arma con las banderas del motivo, no con su nombre)
  descripcionReglas = computed(() => {
    const r = this.regla();
    if (!r) return '';
    const partes: string[] = [];
    if (r.exigeTodosLosMateriales) {
      partes.push('Debe incluir todos los materiales con stock del almacén.');
    }
    if (r.soloAumentos) {
      partes.push('Solo admite aumentos: el stock contado no puede ser menor que el del sistema.');
    }
    if (r.requiereCausa) {
      partes.push('Toda diferencia necesita una causa.');
    }
    return partes.join(' ');
  });

  // Datos del ajuste (la fecha empieza con la de hoy)
  fecha = hoyISO();
  motivo = '';
  tipoDocumento = '';
  acta = '';
  observaciones = '';

  // "" = Libre: herramienta rápida que rellena la causa de las filas con diferencia
  causaGeneral = '';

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

  // Celda de la tabla: en pantallas pequeñas cada fila se vuelve una tarjeta y la celda muestra su etiqueta
  readonly celda =
    'py-2 px-3 align-top max-md:flex max-md:items-start max-md:justify-between max-md:gap-3 max-md:px-0 max-md:py-1.5 ' +
    'before:content-[attr(data-label)] before:shrink-0 before:text-xs before:font-semibold before:uppercase before:text-slate-500 md:before:hidden';

  get hoy() {
    return hoyISO();
  }

  constructor() {
    this.cargarCorrelativo();
    // Desde el botón "Inventario general" de la lista el motivo ya viene elegido
    if (this.route.snapshot.queryParamMap.get('tipo') === 'general') {
      this.cambiarMotivo(this.tipoGeneral);
    }
  }

  private cargarCorrelativo() {
    this.operaciones.siguienteNumero('AJUSTE').subscribe({
      next: (n) => this.numeroEstimado.set(n),
      error: () => this.numeroEstimado.set(null),
    });
  }

  sistemaEn(codigo: string): number {
    return this.catalogos.stockEn(this.almacen(), codigo);
  }

  // Texto gris del buscador: muestra el stock del sistema
  detalleSistema = (m: Material) =>
    `${m.codigo} · Stock sistema: ${this.sistemaEn(m.codigo)} ${m.unidad}`;

  // ---------- Motivo, documento y almacén ----------
  // Al elegir el motivo se filtran los documentos permitidos y se aplican sus reglas
  cambiarMotivo(nombre: string) {
    this.motivo = nombre;
    const r = nombre ? this.catalogos.reglasDe('AJUSTE', nombre) : null;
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

    // Si el nuevo motivo no pide causa, se descartan las ya elegidas
    if (!r?.requiereCausa) {
      this.causaGeneral = '';
      for (const l of this.lineas()) l.causa = '';
    }
    // El inventario general parte de los materiales que tienen stock en el almacén
    if (r?.exigeTodosLosMateriales && this.almacen()) {
      this.cargarConStock();
    }
  }

  elegirDocumento(nombre: string) {
    this.tipoDocumento = nombre;
    this.avisoDocumento.set('');
  }

  cambiarAlmacen(valor: string) {
    this.almacen.set(valor);
    this.lineas.set([]); // el stock del sistema cambia, así que se vacía la tabla
    if (valor && this.regla()?.exigeTodosLosMateriales) this.cargarConStock();
  }

  // ---------- Causas ----------
  // ¿La causa corresponde a esta diferencia? (faltante si es negativa, sobrante si es positiva)
  private compatible(nombre: string, diferencia: number): boolean {
    const c = this.catalogos.causas.find((x) => x.nombre === nombre);
    if (!c) return false;
    return c.aplicaA === 'AMBOS' || (c.aplicaA === 'FALTANTE' ? diferencia < 0 : diferencia > 0);
  }

  // Aclaración en el selector de la causa general
  sufijoCausa(c: CausaDiferencia): string {
    if (c.aplicaA === 'FALTANTE') return ' (solo faltantes)';
    if (c.aplicaA === 'SOBRANTE') return ' (solo sobrantes)';
    return '';
  }

  // Causa general: se aplica a las filas con diferencia a las que corresponde ("" = Libre no borra nada)
  aplicarCausaGeneral(nombre: string) {
    this.causaGeneral = nombre;
    if (!nombre) return;
    for (const l of this.lineas()) {
      const d = this.diferencia(l);
      if (d !== null && d !== 0 && this.compatible(nombre, d)) l.causa = nombre;
    }
  }

  // Cambiar la causa de una fila a mano deja la causa general en "Libre"
  cambiarCausaLinea(l: Linea, valor: string) {
    l.causa = valor;
    this.causaGeneral = '';
  }

  // Al cambiar el stock físico, una fila que gana una diferencia sin causa válida recibe la causa general
  cambiarFisico(l: Linea, valor: number | null) {
    l.fisico = valor;
    if (!this.causaGeneral || !this.regla()?.requiereCausa) return;
    const d = this.diferencia(l);
    if (d === null || d === 0 || this.compatible(l.causa, d)) return;
    if (this.compatible(this.causaGeneral, d)) l.causa = this.causaGeneral;
  }

  // Filas con diferencia a las que la causa general no corresponde (hay que elegir su causa a mano)
  filasSinCausaGeneral(): number {
    if (!this.causaGeneral) return 0;
    return this.lineas().filter((l) => {
      const d = this.diferencia(l);
      return d !== null && d !== 0 && !this.compatible(this.causaGeneral, d);
    }).length;
  }

  // ---------- Validaciones ----------
  vMotivo() {
    return this.motivo ? '' : 'Selecciona el motivo del ajuste.';
  }
  vAlmacen() {
    return this.almacen() ? '' : 'Selecciona el almacén.';
  }
  vTipoDocumento() {
    return this.tipoDocumento ? '' : 'Selecciona el tipo de documento.';
  }
  vActa(): string {
    const a = this.acta.trim();
    if (!a) return 'Ingresa el número del acta.';
    return /^[A-Z0-9][A-Z0-9\-\/]{0,29}$/.test(a)
      ? ''
      : 'Usa letras, números, guion o barra (máx. 30).';
  }
  vObservaciones() {
    return this.regla()?.requiereObservaciones && !this.observaciones.trim()
      ? 'Las observaciones son obligatorias para este motivo.'
      : '';
  }
  vFisico(l: Linea) {
    const f = l.fisico;
    if (f === null || f === undefined || f < 0) return 'Obligatorio (0 o más)';
    if (l.material.permiteDecimales) {
      if (!maximoDosDecimales(f)) return 'Máx. 2 decimales';
    } else if (!Number.isInteger(f)) {
      return 'Solo enteros';
    }
    if (this.regla()?.soloAumentos && f < l.sistema) return 'Solo aumentos';
    return '';
  }
  // La causa es obligatoria en cada línea con diferencia y debe corresponder a faltante o sobrante
  vCausa(l: Linea) {
    if (!this.regla()?.requiereCausa) return '';
    const d = this.diferencia(l);
    if (d === null || d === 0) return '';
    return this.compatible(l.causa, d) ? '' : 'Elige la causa';
  }

  // Inventario general: materiales con stock en el almacén que aún no están en la tabla
  faltanPorContar = computed(() => {
    if (!this.regla()?.exigeTodosLosMateriales || !this.almacen()) return [] as string[];
    const usados = this.seleccionados();
    return this.materiales
      .filter((m) => this.sistemaEn(m.codigo) > 0 && !usados.includes(m.codigo))
      .map((m) => m.codigo);
  });

  textoCobertura = computed(() => {
    const faltan = this.faltanPorContar();
    if (faltan.length === 0) return '';
    const lista =
      faltan.slice(0, 5).join(', ') + (faltan.length > 5 ? ` y ${faltan.length - 5} más` : '');
    return (
      (faltan.length === 1
        ? 'Falta 1 material con stock'
        : `Faltan ${faltan.length} materiales con stock`) +
      ` por contar: ${lista}. Usa «Cargar todos los materiales».`
    );
  });

  e(mensaje: string) {
    return this.intentado() ? mensaje : '';
  }

  errores() {
    return {
      fecha: this.e(errorFecha(this.fecha)),
      motivo: this.e(this.vMotivo()),
      almacen: this.e(this.vAlmacen()),
      tipoDocumento: this.e(this.vTipoDocumento()),
      acta: this.e(this.vActa()),
      observaciones: this.e(this.vObservaciones()),
      lineas: this.e(this.lineas().length === 0 ? 'Agrega al menos un material.' : ''),
      cobertura: this.e(this.textoCobertura()),
    };
  }

  private formularioValido(): boolean {
    const lineas = this.lineas();
    return (
      !errorFecha(this.fecha) &&
      !this.vMotivo() &&
      !this.vAlmacen() &&
      !this.vTipoDocumento() &&
      !this.vActa() &&
      !this.vObservaciones() &&
      !this.textoCobertura() &&
      lineas.length > 0 &&
      lineas.every((l) => !this.vFisico(l) && !this.vCausa(l))
    );
  }

  // Texto de lo que falta, para la barra de acciones ('' = todo completo)
  avisoFaltantes(): string {
    const faltan: string[] = [];
    if (errorFecha(this.fecha)) faltan.push('Fecha');
    if (this.vMotivo()) faltan.push('Motivo');
    if (this.vAlmacen()) faltan.push('Almacén');
    if (this.vTipoDocumento()) faltan.push('Tipo de documento');
    if (this.vActa()) faltan.push('N.º de acta válido');
    if (this.vObservaciones()) faltan.push('Observaciones');

    const lineas = this.lineas();
    if (lineas.length === 0) {
      faltan.push('agregar al menos 1 material');
    } else if (lineas.some((l) => this.vFisico(l))) {
      faltan.push('stock físico válido en cada material');
    } else {
      if (lineas.some((l) => this.vCausa(l))) faltan.push('causa en cada diferencia');
      if (this.faltanPorContar().length > 0) {
        faltan.push(
          `contar todos los materiales con stock (faltan ${this.faltanPorContar().length})`,
        );
      }
      if (lineas.every((l) => (this.diferencia(l) ?? 0) === 0)) {
        faltan.push('al menos una diferencia con el sistema');
      }
    }
    return unirLista(faltan);
  }

  alEscribirActa(ev: Event) {
    const el = ev.target as HTMLInputElement;
    el.value = el.value.toUpperCase().replace(/[^A-Z0-9\-\/]/g, '');
    this.acta = el.value;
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
    return { material: m, sistema, fisico: sistema, causa: '', nota: '' };
  }

  agregar(m: Material) {
    if (this.seleccionados().includes(m.codigo)) return;
    this.lineas.update((l) => [...l, this.nuevaLinea(m)]);
  }

  // Todos los materiales activos (incluye los que tienen stock cero)
  cargarTodos() {
    const usados = this.seleccionados();
    const nuevas = this.materiales
      .filter((m) => !usados.includes(m.codigo))
      .map((m) => this.nuevaLinea(m));
    this.lineas.update((l) => [...l, ...nuevas]);
  }

  // Solo los materiales con stock en el almacén (los que exige el inventario general)
  private cargarConStock() {
    const usados = this.seleccionados();
    const nuevas = this.materiales
      .filter((m) => this.sistemaEn(m.codigo) > 0 && !usados.includes(m.codigo))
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
      sinCambio = 0,
      sinCausa = 0;
    for (const l of this.lineas()) {
      const d = this.diferencia(l);
      if (d === null) continue;
      if (d > 0) sobrantes++;
      else if (d < 0) faltantes++;
      else sinCambio++;
      if (this.vCausa(l)) sinCausa++;
    }
    return { sobrantes, faltantes, sinCambio, sinCausa };
  }

  private idCausa(nombre: string): number | null {
    return this.catalogos.causas.find((c) => c.nombre === nombre)?.id ?? null;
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

    const pideCausa = this.regla()?.requiereCausa ?? false;

    this.operaciones
      .registrar({
        tipo: 'AJUSTE',
        fecha: this.fecha,
        motivoId: this.catalogos.idMotivo('AJUSTE', this.motivo),
        tipoDocumentoId: this.catalogos.idTipoDocumento(this.tipoDocumento),
        serie: null,
        numeroDocumento: this.acta.trim(), // el número del acta
        almacenId: this.catalogos.idAlmacen(this.almacen()),
        observaciones: this.observaciones.trim() || null,
        // "cantidad" es el stock FÍSICO contado; el backend calcula la diferencia
        items: this.lineas().map((l) => ({
          materialId: l.material.id,
          cantidad: l.fisico ?? 0,
          nota: l.nota.trim() || null,
          causaId: pideCausa && (this.diferencia(l) ?? 0) !== 0 ? this.idCausa(l.causa) : null,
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
    this.motivo = '';
    this.regla.set(null);
    this.tiposDocumento = [];
    this.avisoDocumento.set('');
    this.tipoDocumento = '';
    this.acta = '';
    this.observaciones = '';
    this.causaGeneral = '';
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
