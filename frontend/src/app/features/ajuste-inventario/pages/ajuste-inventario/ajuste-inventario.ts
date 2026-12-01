import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideBoxes, LucideClipboardList, LucidePlus } from '@lucide/angular';
import { Operacion } from '@shared/models/inventario';
import { Operaciones } from '@shared/services/operaciones';
import { ListaOperaciones } from '@shared/components/lista-operaciones/lista-operaciones';
import { DetalleOperacion } from '@shared/components/detalle-operacion/detalle-operacion';

@Component({
  selector: 'app-ajuste-inventario',
  imports: [
    RouterLink,
    LucideBoxes,
    LucideClipboardList,
    LucidePlus,
    ListaOperaciones,
    DetalleOperacion,
  ],
  templateUrl: './ajuste-inventario.html',
  styleUrl: './ajuste-inventario.css',
})
export class AjusteInventario {
  private todos = inject(Operaciones).porTipo('AJUSTE');
  ajustes = this.todos.slice(0, 10);
  total = this.todos.length;
  seleccionada = signal<Operacion | null>(null);
}
