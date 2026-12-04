import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideArrowLeftRight } from '@lucide/angular';
import { Operacion } from '@shared/models/inventario';
import { Operaciones } from '@shared/services/operaciones';
import { ListaOperaciones } from '@shared/components/lista-operaciones/lista-operaciones';
import { DetalleOperacion } from '@shared/components/detalle-operacion/detalle-operacion';

@Component({
  selector: 'app-transferencias',
  imports: [RouterLink, LucideArrowLeftRight, ListaOperaciones, DetalleOperacion],
  templateUrl: './transferencias.html',
  styleUrl: './transferencias.css',
})
export class Transferencias {
  private todos = inject(Operaciones).porTipo('TRANSFERENCIA');
  transferencias = this.todos.slice(0, 10);
  total = this.todos.length;
  seleccionada = signal<Operacion | null>(null);
}
