package com.vcm.backend.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.io.Serializable;
import java.util.Objects;

// Clave compuesta: un material en un almacén
@Embeddable
@Getter
@Setter
@NoArgsConstructor
public class StockMinimoAlmacenId implements Serializable {

    @Column(name = "material_id")
    private Long materialId;

    @Column(name = "almacen_id")
    private Long almacenId;

    public StockMinimoAlmacenId(Long materialId, Long almacenId) {
        this.materialId = materialId;
        this.almacenId = almacenId;
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof StockMinimoAlmacenId otro)) return false;
        return Objects.equals(materialId, otro.materialId) && Objects.equals(almacenId, otro.almacenId);
    }

    @Override
    public int hashCode() {
        return Objects.hash(materialId, almacenId);
    }
}
