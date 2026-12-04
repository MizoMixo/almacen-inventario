package com.vcm.backend.entity;

import jakarta.persistence.Column;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;


// Mínimo de un material en un almacén. Si no hay fila, ese almacén no tiene mínimo
@Entity
@Table(name = "stock_minimo_almacen")
@Getter
@Setter
@NoArgsConstructor
public class StockMinimoAlmacen {

    @EmbeddedId
    private StockMinimoAlmacenId id;

    @Column(name = "stock_minimo", nullable = false, precision = 14, scale = 4)
    private BigDecimal stockMinimo;

    public StockMinimoAlmacen(Long materialId, Long almacenId, BigDecimal stockMinimo) {
        this.id = new StockMinimoAlmacenId(materialId, almacenId);
        this.stockMinimo = stockMinimo;
    }
}
