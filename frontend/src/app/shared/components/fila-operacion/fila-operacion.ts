import { Component, input, output } from '@angular/core';
import { LucideCalendarDays, LucideFileText } from '@lucide/angular';
import { Operacion } from '@shared/models/inventario';
import {
  COLOR_BARRA,
  COLOR_DOCUMENTO,
  resumenAlmacen,
  textoItems,
  titulo,
} from '@shared/utils/operaciones';

@Component({
  selector: 'app-fila-operacion',
  imports: [LucideCalendarDays, LucideFileText],
  templateUrl: './fila-operacion.html',
  styleUrl: './fila-operacion.css',
  host: { class: 'block border-b border-slate-100 last:border-0' },
})
export class FilaOperacion {
  operacion = input.required<Operacion>();
  detalle = output<Operacion>();

  barra = COLOR_BARRA;
  documento = COLOR_DOCUMENTO;
  titulo = titulo;
  almacen = resumenAlmacen;
  items = textoItems;
}
