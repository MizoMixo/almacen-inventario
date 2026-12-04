package com.vcm.backend.repository;

import com.vcm.backend.entity.StockMinimoAlmacen;
import com.vcm.backend.entity.StockMinimoAlmacenId;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface StockMinimoAlmacenRepository extends JpaRepository<StockMinimoAlmacen, StockMinimoAlmacenId> {

    List<StockMinimoAlmacen> findByIdMaterialId(Long materialId);
}
