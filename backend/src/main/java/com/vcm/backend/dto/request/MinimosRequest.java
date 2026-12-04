package com.vcm.backend.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

import java.math.BigDecimal;
import java.util.List;

// Los mínimos de un material: el consolidado (toda la entidad) y el de cada almacén
public record MinimosRequest(
        @NotNull(message = "El mínimo consolidado es obligatorio")
        @PositiveOrZero(message = "El mínimo consolidado no puede ser negativo")
        BigDecimal stockMinimo,

        // Lo que se envía reemplaza lo anterior: un almacén con 0 (o ausente) queda sin mínimo
        @NotNull(message = "Indica los mínimos por almacén (puede ser una lista vacía)")
        @Valid
        List<MinimoAlmacenRequest> almacenes
) {
    public record MinimoAlmacenRequest(
            @NotNull(message = "El almacén es obligatorio")
            Long almacenId,

            @NotNull(message = "El mínimo es obligatorio")
            @PositiveOrZero(message = "El mínimo no puede ser negativo")
            BigDecimal stockMinimo
    ) {
    }
}
