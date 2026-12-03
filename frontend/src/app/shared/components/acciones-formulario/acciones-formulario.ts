import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-acciones-formulario',
  imports: [RouterLink],
  templateUrl: './acciones-formulario.html',
  styleUrl: './acciones-formulario.css',
  // La barra queda fija al borde inferior mientras se desplaza el formulario
  host: { class: 'block sticky bottom-0 z-20' },
})
export class AccionesFormulario {
  guardado = input(false);
  error = input(''); // error del servidor o mensaje general
  // null = el formulario no usa aviso; '' = completo; texto = lo que falta
  aviso = input<string | null>(null);
  enviando = input(false);
  rutaVolver = input.required<string>();
  textoGuardar = input.required<string>();
  textoVolver = input.required<string>();
  textoNuevo = input.required<string>();

  guardar = output<void>();
  nuevo = output<void>();
}
