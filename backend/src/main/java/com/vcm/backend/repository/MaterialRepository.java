package com.vcm.backend.repository;

import com.vcm.backend.entity.Material;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface MaterialRepository extends JpaRepository<Material, Long> {

    boolean existsByCodigo(String codigo);

    boolean existsByCodigoAndIdNot(String codigo, Long id);

    @Query("""
            select m from Material m
            where m.activo = true
              and (lower(m.codigo) like lower(concat('%', :q, '%'))
                   or lower(m.nombre) like lower(concat('%', :q, '%')))
            order by m.codigo
            """)
    List<Material> buscarActivos(@Param("q") String q);

    // Para la pantalla de administración: incluye los materiales desactivados
    @Query("""
            select m from Material m
            where lower(m.codigo) like lower(concat('%', :q, '%'))
               or lower(m.nombre) like lower(concat('%', :q, '%'))
            order by m.codigo
            """)
    List<Material> buscarTodos(@Param("q") String q);

    // ¿Alguna cantidad registrada del material tiene parte decimal? (incluye operaciones anuladas)
    @Query(value = """
            select exists (select 1 from movimientos
                           where material_id = :id and cantidad <> trunc(cantidad))
            """, nativeQuery = true)
    boolean tieneMovimientosConDecimales(@Param("id") Long id);

    // ¿Queda stock distinto de 0 en algún almacén? (solo operaciones activas)
    @Query(value = """
            select exists (select 1 from v_stock_actual
                           where material_id = :id and stock <> 0)
            """, nativeQuery = true)
    boolean tieneExistencias(@Param("id") Long id);
}
