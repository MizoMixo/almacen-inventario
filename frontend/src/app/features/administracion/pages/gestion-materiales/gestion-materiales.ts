import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucidePlus, LucideSearch } from '@lucide/angular';
import { Observable } from 'rxjs';
import { Catalogos } from '@shared/services/catalogos';
import { mensajeError } from '@shared/utils/errores';
import { MaterialesAdmin, MaterialGestion } from '../../services/materiales-admin';
import { ModalMaterial } from '../../components/modal-material/modal-material';

type FiltroEstado = 'activos' | 'inactivos' | 'todos';

@Component({
  selector: 'app-gestion-materiales',
  imports: [FormsModule, LucidePlus, LucideSearch, ModalMaterial],
  templateUrl: './gestion-materiales.html',
})
export class GestionMateriales {
  private servicio = inject(MaterialesAdmin);
  private catalogos = inject(Catalogos);

  materiales = signal<MaterialGestion[]>([]);
  cargando = signal(true);
  errorCarga = signal('');

  busqueda = signal('');
  filtroEstado = signal<FiltroEstado>('activos');

  aviso = signal('');
  error = signal('');
  trabajando = signal(false);

  creando = signal(false);
  editando = signal<MaterialGestion | null>(null);
  confirmando = signal<MaterialGestion | null>(null);

  filtrados = computed(() => {
    const q = this.busqueda().trim().toLowerCase();
    const estado = this.filtroEstado();
    return this.materiales().filter(
      (m) =>
        (estado === 'todos' || (estado === 'activos') === m.activo) &&
        (!q || m.codigo.toLowerCase().includes(q) || m.nombre.toLowerCase().includes(q)),
    );
  });
  totalActivos = computed(() => this.materiales().filter((m) => m.activo).length);
  totalInactivos = computed(() => this.materiales().filter((m) => !m.activo).length);

  // Siguiente código MAT-### según el mayor existente
  codigoSugerido = computed(() => {
    let max = 0;
    for (const m of this.materiales()) {
      const r = /^MAT-(\d+)$/.exec(m.codigo);
      if (r) max = Math.max(max, Number(r[1]));
    }
    return 'MAT-' + String(max + 1).padStart(3, '0');
  });

  // Unidades ya usadas (sugerencias del campo Unidad)
  unidades = computed(() =>
    [...new Set(this.materiales().map((m) => m.unidad))].sort((a, b) => a.localeCompare(b)),
  );

  constructor() {
    this.recargar();
  }

  recargar() {
    this.servicio.listar().subscribe({
      next: (lista) => {
        this.materiales.set(lista);
        this.cargando.set(false);
        this.errorCarga.set('');
      },
      error: (e) => {
        this.cargando.set(false);
        this.errorCarga.set(mensajeError(e));
      },
    });
  }

  // Los formularios y Consultar stock leen del caché de Catalogos: se refresca tras cada cambio
  private refrescarCatalogos() {
    this.catalogos.cargar().subscribe({ error: () => {} });
  }

  alGuardar(mensaje: string) {
    this.creando.set(false);
    this.editando.set(null);
    this.error.set('');
    this.aviso.set(mensaje);
    this.recargar();
    this.refrescarCatalogos();
  }

  activar(m: MaterialGestion) {
    this.ejecutar(this.servicio.activar(m.id), `Material ${m.codigo} activado.`);
  }

  confirmarDesactivar() {
    const m = this.confirmando();
    if (!m) return;
    this.confirmando.set(null);
    this.ejecutar(this.servicio.desactivar(m.id), `Material ${m.codigo} desactivado.`);
  }

  private ejecutar(peticion: Observable<unknown>, mensaje: string) {
    if (this.trabajando()) return;
    this.aviso.set('');
    this.error.set('');
    this.trabajando.set(true);
    peticion.subscribe({
      next: () => {
        this.trabajando.set(false);
        this.aviso.set(mensaje);
        this.recargar();
        this.refrescarCatalogos();
      },
      error: (e) => {
        this.trabajando.set(false);
        this.error.set(mensajeError(e));
      },
    });
  }
}
