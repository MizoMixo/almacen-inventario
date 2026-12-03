import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideArrowLeft } from '@lucide/angular';

@Component({
  selector: 'app-encabezado-formulario',
  imports: [RouterLink, LucideArrowLeft],
  templateUrl: './encabezado-formulario.html',
  styleUrl: './encabezado-formulario.css',
})
export class EncabezadoFormulario {
  titulo = input.required<string>();
  subtitulo = input('');
  guardado = input(false);
  mensajeGuardado = input('');
  etiquetaGuardado = input('Guardado · Solo lectura');
  rutaVolver = input(''); // si se indica, aparece el botón de retroceso
  correlativo = input(''); // ej. "Ingreso N.º 8"; vacío = no se muestra
}
