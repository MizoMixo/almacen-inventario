import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, input, output, signal } from '@angular/core';
import { LucideX } from '@lucide/angular';
import { Sesion } from '@core/auth/sesion';
import { Operacion } from '@shared/models/inventario';
import { Operaciones } from '@shared/services/operaciones';
import { mensajeError } from '@shared/utils/errores';
import {
  COLOR_ETIQUETA,
  NOMBRE_TIPO,
  cantidadMateriales,
  resumenAlmacen,
  titulo,
} from '@shared/utils/operaciones';

@Component({
  selector: 'app-detalle-operacion',
  imports: [LucideX],
  templateUrl: './detalle-operacion.html',
  styleUrl: './detalle-operacion.css',
  host: { '(document:keydown.escape)': 'cerrar.emit()' }, // la tecla Esc también cierra
})
export class DetalleOperacion {
  private operaciones = inject(Operaciones);
  sesion = inject(Sesion);

  operacion = input.required<Operacion>();
  cerrar = output<void>();

  confirmando = signal(false);
  anulando = signal(false);
  error = signal('');

  etiqueta = COLOR_ETIQUETA;
  nombreTipo = NOMBRE_TIPO;
  titulo = titulo;
  almacen = resumenAlmacen;
  materiales = cantidadMateriales;

  anular() {
    if (this.anulando()) return;
    this.anulando.set(true);
    this.error.set('');

    this.operaciones.anular(this.operacion().id).subscribe({
      // Se recarga la página para que listas, stock e Inicio muestren los datos actualizados
      next: () => window.location.reload(),
      error: (e: HttpErrorResponse) => {
        this.anulando.set(false);
        this.confirmando.set(false);
        this.error.set(mensajeError(e));
      },
    });
  }
}
