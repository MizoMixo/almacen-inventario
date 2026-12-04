-- V7: stock mínimo por almacén
--  * materiales.stock_minimo sigue siendo el mínimo CONSOLIDADO (alerta de compra para toda la entidad)
--  * stock_minimo_almacen guarda el mínimo de cada almacén (alerta de reabastecimiento de ese almacén)
--  * si un material no tiene fila en un almacén, ese almacén no tiene mínimo ("sin mínimo": no genera alertas)
--  * regla de negocio (la valida el backend): el mínimo consolidado debe ser >= la suma de los mínimos de sus almacenes

CREATE TABLE stock_minimo_almacen (
                                      material_id   BIGINT        NOT NULL REFERENCES materiales(id),
                                      almacen_id    BIGINT        NOT NULL REFERENCES almacenes(id),
                                      stock_minimo  NUMERIC(14,4) NOT NULL CHECK (stock_minimo > 0),   -- 0 equivale a no tener fila
                                      PRIMARY KEY (material_id, almacen_id)
);

-- Datos de ejemplo (como la V3): permiten ver alertas por almacén en una base recién creada.
-- Solo se cargan para los materiales cuya suma de mínimos por almacén no supere su mínimo consolidado actual;
-- el resto simplemente queda sin mínimos por almacén (se pueden configurar desde la pantalla de stock).
WITH semilla (codigo, almacen, minimo) AS (
    VALUES
        ('MAT-001', 'Almacén Central',  5), ('MAT-001', 'Almacén Campo',  2), ('MAT-001', 'Almacén de Obra', 2),
        ('MAT-002', 'Almacén Central',  2), ('MAT-002', 'Almacén Campo',  2), ('MAT-002', 'Almacén de Obra', 1),
        ('MAT-003', 'Almacén Central', 30), ('MAT-003', 'Almacén Campo', 15),
        ('MAT-004', 'Almacén Central',  5), ('MAT-004', 'Almacén Campo',  3),
        ('MAT-005', 'Almacén Central',  2), ('MAT-005', 'Almacén de Obra', 2),
        ('MAT-006', 'Almacén Central', 10), ('MAT-006', 'Almacén Campo',  6), ('MAT-006', 'Almacén de Obra', 4),
        ('MAT-007', 'Almacén Central',  3), ('MAT-007', 'Almacén de Obra', 2),
        ('MAT-008', 'Almacén Central',  3), ('MAT-008', 'Almacén Campo',  2),
        ('MAT-009', 'Almacén Central', 10), ('MAT-009', 'Almacén Campo',  8),
        ('MAT-010', 'Almacén Central',  2), ('MAT-010', 'Almacén de Obra', 1),
        ('MAT-011', 'Almacén Central',  6), ('MAT-011', 'Almacén Campo',  4),
        ('MAT-012', 'Almacén Central',  2), ('MAT-012', 'Almacén Campo',  2), ('MAT-012', 'Almacén de Obra', 1),
        ('MAT-013', 'Almacén Central', 15), ('MAT-013', 'Almacén Campo', 10),
        ('MAT-014', 'Almacén Central', 10), ('MAT-014', 'Almacén de Obra', 5),
        ('MAT-015', 'Almacén Central',  3), ('MAT-015', 'Almacén Campo',  2)
),
     resueltas AS (
         SELECT m.id AS material_id, a.id AS almacen_id, s.minimo, m.stock_minimo AS consolidado
         FROM semilla s
                  JOIN materiales m ON m.codigo = s.codigo
                  JOIN almacenes a  ON a.nombre = s.almacen
     )
INSERT INTO stock_minimo_almacen (material_id, almacen_id, stock_minimo)
SELECT r.material_id, r.almacen_id, r.minimo
FROM resueltas r
WHERE (SELECT SUM(x.minimo) FROM resueltas x WHERE x.material_id = r.material_id) <= r.consolidado;