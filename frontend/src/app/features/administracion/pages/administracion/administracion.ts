import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

interface Pestana {
  texto: string;
  ruta: string;
}

// Contenedor de la sección: título y pestañas (solo administrador)
@Component({
  selector: 'app-administracion',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './administracion.html',
})
export class Administracion {
  readonly pestanas: Pestana[] = [
    { texto: 'Materiales', ruta: '/administracion/materiales' },
    { texto: 'Usuarios', ruta: '/administracion/usuarios' },
  ];
}
