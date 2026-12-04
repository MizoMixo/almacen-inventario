package com.vcm.backend.dto.response;

// sinMinimo solo es distinto de 0 al consultar un almacén
public record StockResumenResponse(long totalMateriales, long normal, long bajo, long agotado, long sinMinimo) {
}
