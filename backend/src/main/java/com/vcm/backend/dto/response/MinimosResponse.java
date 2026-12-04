package com.vcm.backend.dto.response;

import java.math.BigDecimal;
import java.util.List;

public record MinimosResponse(
        Long materialId,
        String codigo,
        String material,
        String unidad,
        BigDecimal stockMinimo,        // consolidado
        BigDecimal sumaAlmacenes,      // suma de los mínimos por almacén (nunca supera al consolidado)
        List<MinimoAlmacenResponse> almacenes   // todos los almacenes activos; 0 = sin mínimo
) {
    public record MinimoAlmacenResponse(Long almacenId, String almacen, BigDecimal stockMinimo) {
    }
}
