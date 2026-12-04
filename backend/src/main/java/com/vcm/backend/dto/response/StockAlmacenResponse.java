package com.vcm.backend.dto.response;

import com.vcm.backend.enums.EstadoStock;

import java.math.BigDecimal;

// Un material en un almacén: su stock, el mínimo de ese almacén (0 si no tiene) y su estado
public record StockAlmacenResponse(
        Long almacenId,
        String almacen,
        BigDecimal stock,
        BigDecimal stockMinimo,
        EstadoStock estado
) {
}
