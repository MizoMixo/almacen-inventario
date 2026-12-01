import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Operacion, TipoOperacion } from '@shared/models/inventario';
import { FilaOperacion } from '@shared/components/fila-operacion/fila-operacion';

// Tarjeta con las últimas operaciones de un tipo: encabezado, filas y pie con el total
@Component({
  selector: 'app-lista-operaciones',
  imports: [RouterLink, FilaOperacion],
  templateUrl: './lista-operaciones.html',
})
export class ListaOperaciones {
  titulo = input.required<string>(); // "Últimos ingresos"
  subtitulo = input.required<string>();
  tipo = input.required<TipoOperacion>();
  plural = input.required<string>(); // "ingresos"
  enlace = input.required<string>(); // "Ver todos los ingresos"
  vacio = input.required<string>();
  operaciones = input.required<Operacion[]>(); // las que se muestran (máx. 10)
  total = input.required<number>(); // todas las de ese tipo

  detalle = output<Operacion>();
}
