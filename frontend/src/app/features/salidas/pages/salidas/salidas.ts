import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucidePackageMinus } from '@lucide/angular';
import { Operacion } from '@shared/models/inventario';
import { Operaciones } from '@shared/services/operaciones';
import { ListaOperaciones } from '@shared/components/lista-operaciones/lista-operaciones';
import { DetalleOperacion } from '@shared/components/detalle-operacion/detalle-operacion';

@Component({
  selector: 'app-salidas',
  imports: [RouterLink, LucidePackageMinus, ListaOperaciones, DetalleOperacion],
  templateUrl: './salidas.html',
  styleUrl: './salidas.css',
})
export class Salidas {
  private todos = inject(Operaciones).porTipo('SALIDA');
  salidas = this.todos.slice(0, 10);
  total = this.todos.length;
  seleccionada = signal<Operacion | null>(null);
}
