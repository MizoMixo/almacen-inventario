package com.vcm.backend.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

// Lo usa cada usuario para cambiar su propia contraseña (Mi cuenta)
public record CambiarClaveRequest(
        @NotBlank(message = "La contraseña actual es obligatoria")
        String claveActual,

        @NotBlank(message = "La nueva contraseña es obligatoria")
        @Size(min = 8, max = 72, message = "La contraseña debe tener entre 8 y 72 caracteres")
        String claveNueva
) {
}
