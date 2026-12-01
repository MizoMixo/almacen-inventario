import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucidePackagePlus } from '@lucide/angular';
import { Operacion } from '@shared/models/inventario';
import { Operaciones } from '@shared/services/operaciones';
import { ListaOperaciones } from '@shared/components/lista-operaciones/lista-operaciones';
import { DetalleOperacion } from '@shared/components/detalle-operacion/detalle-operacion';

@Component({
  selector: 'app-entradas',
  imports: [RouterLink, LucidePackagePlus, ListaOperaciones, DetalleOperacion],
  templateUrl: './entradas.html',
  styleUrl: './entradas.css',
})
export class Entradas {
  private todos = inject(Operaciones).porTipo('INGRESO');
  ingresos = this.todos.slice(0, 10);
  total = this.todos.length;
  seleccionada = signal<Operacion | null>(null);
}
