import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideX } from '@lucide/angular';
import { mensajeError } from '@shared/utils/errores';
import { claseCampo, maximoDosDecimales } from '@shared/utils/validaciones';
import { MaterialesAdmin, MaterialGestion } from '../../services/materiales-admin';

// Crear (material = null) o editar un material
@Component({
  selector: 'app-modal-material',
  imports: [FormsModule, LucideX],
  templateUrl: './modal-material.html',
  host: { '(document:keydown.escape)': 'cerrar.emit()' },
})
export class ModalMaterial implements OnInit {
  private servicio = inject(MaterialesAdmin);

  material = input<MaterialGestion | null>(null);
  codigoSugerido = input('');
  unidades = input<string[]>([]); // unidades ya usadas, como sugerencia

  cerrar = output<void>();
  guardado = output<string>();

  codigo = '';
  nombre = '';
  unidad = '';
  minimo: number | null = 0;
  permiteDecimales = false;

  intentado = signal(false);
  enviando = signal(false);
  error = signal('');

  clase = claseCampo;

  esNuevo(): boolean {
    return !this.material();
  }

  ngOnInit() {
    const m = this.material();
    if (m) {
      this.codigo = m.codigo;
      this.nombre = m.nombre;
      this.unidad = m.unidad;
      this.minimo = m.stockMinimo;
      this.permiteDecimales = m.permiteDecimales;
    } else {
      this.codigo = this.codigoSugerido();
    }
  }

  alEscribirCodigo(valor: string) {
    this.codigo = valor.toUpperCase();
  }

  // ---------- Validaciones ----------
  vCodigo(): string {
    const v = this.codigo.trim().toUpperCase();
    if (!v) return 'Ingresa el código.';
    if (!/^[A-Z0-9][A-Z0-9-]{0,19}$/.test(v))
      return 'Usa letras, números o guion (máx. 20), sin espacios.';
    return '';
  }
  vNombre(): string {
    const v = this.nombre.trim();
    if (!v) return 'Ingresa el nombre del material.';
    if (v.length > 150) return 'Máximo 150 caracteres.';
    return '';
  }
  vUnidad(): string {
    const v = this.unidad.trim();
    if (!v) return 'Ingresa la unidad de medida.';
    if (v.length > 20) return 'Máximo 20 caracteres.';
    return '';
  }
  vMinimo(): string {
    const v = this.minimo;
    if (v === null || v === undefined || Number.isNaN(v)) return 'Ingresa el mínimo (0 o más).';
    if (v < 0) return 'No puede ser negativo.';
    if (this.permiteDecimales) {
      return maximoDosDecimales(v) ? '' : 'Máximo 2 decimales.';
    }
    return Number.isInteger(v) ? '' : 'Este material solo admite enteros.';
  }

  e(mensaje: string): string {
    return this.intentado() ? mensaje : '';
  }

  private valido(): boolean {
    return !this.vCodigo() && !this.vNombre() && !this.vUnidad() && !this.vMinimo();
  }

  guardar() {
    if (this.enviando()) return;
    this.intentado.set(true);
    if (!this.valido()) {
      setTimeout(() =>
        document
          .querySelector('.campo-error')
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
      );
      return;
    }

    this.enviando.set(true);
    this.error.set('');
    const datos = {
      codigo: this.codigo.trim().toUpperCase(),
      nombre: this.nombre.trim(),
      unidad: this.unidad.trim(),
      stockMinimo: this.minimo ?? 0,
      permiteDecimales: this.permiteDecimales,
    };
    const nuevo = this.esNuevo();
    const peticion = nuevo
      ? this.servicio.crear(datos)
      : this.servicio.actualizar(this.material()!.id, datos);

    peticion.subscribe({
      next: (m) => {
        this.enviando.set(false);
        this.guardado.emit(
          nuevo
            ? `Material ${m.codigo} creado correctamente.`
            : `Material ${m.codigo} actualizado correctamente.`,
        );
      },
      error: (e: HttpErrorResponse) => {
        this.enviando.set(false);
        this.error.set(mensajeError(e));
      },
    });
  }
}
