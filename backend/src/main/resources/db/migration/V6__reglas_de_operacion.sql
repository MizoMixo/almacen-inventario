-- V6: reglas de operación por motivo
--  * motivos más realistas para cada tipo de operación
--  * qué documentos admite cada motivo (tabla motivo_documento_permitido)
--  * qué campos exige cada motivo (área, receptor, tercero, observaciones)
--  * campo "tercero" (proveedor, donante, entidad) en las operaciones
--  * causas de diferencia para los ajustes de inventario
--  * nombres reales de la sede y del tercer almacén
--
-- Los ids de los motivos existentes se conservan (se renombran) para no romper operaciones ya registradas.

-- =====================================================================
-- 1. Sede y almacén
-- =====================================================================
UPDATE sedes     SET nombre = 'Sede Vichama'    WHERE nombre = 'Sede principal';
UPDATE almacenes SET nombre = 'Almacén de Obra' WHERE nombre = 'Almacén Vichama';

-- =====================================================================
-- 2. Tipos de documento
-- =====================================================================
INSERT INTO tipos_documento (nombre) VALUES
                                         ('Resolución de aceptación'),
                                         ('Acta de devolución'),
                                         ('Acta de recepción'),
                                         ('Acta de transferencia'),
                                         ('PECOSA'),
                                         ('Acta de baja'),
                                         ('Acta de inventario inicial'),
                                         ('Acta de toma de inventario'),
                                         ('Acta de regularización');

-- Ningún motivo las usa; se desactivan (no se borran: operaciones antiguas pueden referirlas)
UPDATE tipos_documento SET activo = FALSE WHERE nombre IN ('Orden de compra', 'Acta de entrega');

-- =====================================================================
-- 3. Causas de diferencia (ajustes de inventario)
-- =====================================================================
CREATE TABLE causas_diferencia (
                                   id        BIGSERIAL PRIMARY KEY,
                                   nombre    VARCHAR(100) NOT NULL UNIQUE,
                                   aplica_a  VARCHAR(10) NOT NULL CHECK (aplica_a IN ('FALTANTE','SOBRANTE','AMBOS')),
                                   activo    BOOLEAN NOT NULL DEFAULT TRUE
);

INSERT INTO causas_diferencia (nombre, aplica_a) VALUES
                                                     ('Error de registro de una salida',      'FALTANTE'),
                                                     ('Merma no registrada',                  'FALTANTE'),
                                                     ('Pérdida o sustracción',                'FALTANTE'),
                                                     ('Error de registro de un ingreso',      'SOBRANTE'),
                                                     ('Material hallado sin registrar',       'SOBRANTE'),
                                                     ('Devolución no registrada',             'SOBRANTE'),
                                                     ('Error en un conteo anterior',          'AMBOS'),
                                                     ('Otra causa (detallar en la nota)',     'AMBOS');

ALTER TABLE movimientos ADD COLUMN causa_id BIGINT REFERENCES causas_diferencia(id);

-- =====================================================================
-- 4. Tercero en las operaciones (proveedor, donante, entidad...)
-- =====================================================================
ALTER TABLE operaciones ADD COLUMN tercero VARCHAR(150);

-- =====================================================================
-- 5. Reglas de cada motivo (columnas nuevas)
-- =====================================================================
ALTER TABLE motivos_operacion
    ADD COLUMN orden                       SMALLINT     NOT NULL DEFAULT 0,
    ADD COLUMN requiere_area               BOOLEAN      NOT NULL DEFAULT FALSE,
    ADD COLUMN requiere_receptor           BOOLEAN      NOT NULL DEFAULT FALSE,
    ADD COLUMN requiere_tercero            BOOLEAN      NOT NULL DEFAULT FALSE,
    ADD COLUMN etiqueta_tercero            VARCHAR(60),
    ADD COLUMN requiere_observaciones      BOOLEAN      NOT NULL DEFAULT FALSE,
    ADD COLUMN ayuda_observaciones         VARCHAR(200),
    ADD COLUMN almacen_origen_fijo_id      BIGINT REFERENCES almacenes(id),   -- transferencias: solo puede salir de este almacén
    ADD COLUMN almacen_destino_fijo_id     BIGINT REFERENCES almacenes(id),   -- transferencias: solo puede llegar a este almacén
    ADD COLUMN requiere_causa              BOOLEAN      NOT NULL DEFAULT FALSE, -- ajustes: causa por cada línea con diferencia
    ADD COLUMN solo_aumentos               BOOLEAN      NOT NULL DEFAULT FALSE, -- ajustes: no admite disminuciones (stock inicial)
    ADD COLUMN exige_todos_los_materiales  BOOLEAN      NOT NULL DEFAULT FALSE; -- ajustes: inventario general

-- =====================================================================
-- 6. Motivos: renombrar los existentes y agregar los nuevos
-- =====================================================================
-- Ingreso
UPDATE motivos_operacion SET nombre = 'Compra por orden de compra'      WHERE tipo_operacion = 'INGRESO' AND nombre = 'Compra';
UPDATE motivos_operacion SET nombre = 'Donación recibida'               WHERE tipo_operacion = 'INGRESO' AND nombre = 'Donación';
UPDATE motivos_operacion SET nombre = 'Devolución de área o personal'   WHERE tipo_operacion = 'INGRESO' AND nombre = 'Devolución';
-- Salida
UPDATE motivos_operacion SET nombre = 'Consumo en actividad de campo'       WHERE tipo_operacion = 'SALIDA' AND nombre = 'Consumo';
UPDATE motivos_operacion SET nombre = 'Atención de requerimiento de área'   WHERE tipo_operacion = 'SALIDA' AND nombre = 'Entrega a personal o área';
UPDATE motivos_operacion SET nombre = 'Donación entregada'                  WHERE tipo_operacion = 'SALIDA' AND nombre = 'Donación';
-- Transferencia
UPDATE motivos_operacion SET nombre = 'Abastecimiento de almacén'       WHERE tipo_operacion = 'TRANSFERENCIA' AND nombre = 'Abastecimiento de obra / sede';
UPDATE motivos_operacion SET nombre = 'Reubicación entre almacenes'     WHERE tipo_operacion = 'TRANSFERENCIA' AND nombre = 'Reubicación';
-- Ajuste
UPDATE motivos_operacion SET nombre = 'Regularización por diferencia'   WHERE tipo_operacion = 'AJUSTE' AND nombre = 'Regularización por diferencia física';
UPDATE motivos_operacion SET nombre = 'Inventario general'              WHERE tipo_operacion = 'AJUSTE' AND nombre = 'Inventario general trimestral';

-- Motivos nuevos
INSERT INTO motivos_operacion (tipo_operacion, nombre) VALUES
                                                           ('INGRESO', 'Compra menor (caja chica)'),
                                                           ('INGRESO', 'Reposición por garantía'),
                                                           ('INGRESO', 'Transferencia recibida de otra entidad'),
                                                           ('SALIDA',  'Transferencia a otra entidad'),
                                                           ('SALIDA',  'Devolución a proveedor'),
                                                           ('AJUSTE',  'Inventario selectivo');

-- Orden, campos que exige cada motivo y texto de ayuda de las observaciones
UPDATE motivos_operacion m
SET orden                  = v.orden,
    requiere_area          = v.area,
    requiere_receptor      = v.receptor,
    requiere_tercero       = v.tercero,
    etiqueta_tercero       = v.etiqueta,
    requiere_observaciones = v.obs,
    ayuda_observaciones    = v.ayuda
    FROM (VALUES
          -- tipo, nombre, orden, área, receptor, tercero, etiqueta del tercero, observaciones obligatorias, ayuda
          ('INGRESO', 'Compra por orden de compra',            1, FALSE, FALSE, TRUE,  'Proveedor',                      FALSE, 'Opcional. Ej.: Orden de compra N.º 0123-2026, entrega parcial'),
          ('INGRESO', 'Compra menor (caja chica)',             2, FALSE, FALSE, TRUE,  'Proveedor o comercio',           FALSE, 'Opcional. Ej.: Compra urgente de herramientas para mantenimiento'),
          ('INGRESO', 'Donación recibida',                     3, FALSE, FALSE, TRUE,  'Donante',                        FALSE, 'Opcional. Ej.: Resolución que acepta la donación, estado de los bienes'),
          ('INGRESO', 'Devolución de área o personal',         4, TRUE,  FALSE, FALSE, NULL,                             TRUE,  'Indica por qué se devuelve el material (ej.: sobrante de la actividad, ya no se necesita)'),
          ('INGRESO', 'Reposición por garantía',               5, FALSE, FALSE, TRUE,  'Proveedor',                      FALSE, 'Opcional. Ej.: Reposición del lote defectuoso de la factura F001-00123'),
          ('INGRESO', 'Transferencia recibida de otra entidad',6, FALSE, FALSE, TRUE,  'Entidad de origen',             FALSE, 'Opcional. Ej.: Memorando o resolución que autoriza la transferencia'),

          ('SALIDA',  'Atención de requerimiento de área',     1, TRUE,  TRUE,  FALSE, NULL,                             FALSE, 'Opcional. Ej.: Para reparación del cerco del sector A'),
          ('SALIDA',  'Consumo en actividad de campo',         2, TRUE,  TRUE,  FALSE, NULL,                             FALSE, 'Opcional. Ej.: Excavación unidad 3, mantenimiento de senderos'),
          ('SALIDA',  'Baja o merma',                          3, TRUE,  FALSE, FALSE, NULL,                             TRUE,  'Indica la causa y el estado del material (ej.: vencido, dañado por humedad)'),
          ('SALIDA',  'Donación entregada',                    4, FALSE, FALSE, TRUE,  'Entidad o persona beneficiaria', FALSE, 'Opcional. Ej.: Resolución que autoriza la donación'),
          ('SALIDA',  'Transferencia a otra entidad',          5, FALSE, FALSE, TRUE,  'Entidad de destino',             FALSE, 'Opcional. Ej.: Memorando o resolución que autoriza la entrega'),
          ('SALIDA',  'Devolución a proveedor',                6, FALSE, FALSE, TRUE,  'Proveedor',                      FALSE, 'Opcional. Ej.: Producto defectuoso, error en el pedido'),

          ('TRANSFERENCIA', 'Abastecimiento de almacén',       1, FALSE, FALSE, FALSE, NULL,                             FALSE, 'Opcional. Ej.: Reposición semanal de herramientas del almacén de campo'),
          ('TRANSFERENCIA', 'Devolución a almacén central',    2, FALSE, FALSE, FALSE, NULL,                             TRUE,  'Indica por qué regresa el material (ej.: sobrante de obra, ya no se usará en campo)'),
          ('TRANSFERENCIA', 'Reubicación entre almacenes',     3, FALSE, FALSE, FALSE, NULL,                             TRUE,  'Indica por qué se reubica el material (ej.: se necesita para la obra del sector B)'),

          ('AJUSTE',  'Carga de stock inicial',                1, FALSE, FALSE, FALSE, NULL,                             FALSE, 'Opcional. Ej.: Saldos iniciales según el cuaderno de control anterior'),
          ('AJUSTE',  'Inventario general',                    2, FALSE, FALSE, FALSE, NULL,                             FALSE, 'Opcional. Integrantes de la comisión de conteo u otras observaciones del inventario'),
          ('AJUSTE',  'Inventario selectivo',                  3, FALSE, FALSE, FALSE, NULL,                             FALSE, 'Opcional. Criterio de selección de los materiales (ej.: mayor rotación) y comisión de conteo'),
          ('AJUSTE',  'Regularización por diferencia',         4, FALSE, FALSE, FALSE, NULL,                             FALSE, 'Opcional. Detalla el hallazgo que origina la regularización')
     ) AS v(tipo, nombre, orden, area, receptor, tercero, etiqueta, obs, ayuda)
WHERE m.tipo_operacion = v.tipo AND m.nombre = v.nombre;

-- Dirección de las transferencias
UPDATE motivos_operacion
SET almacen_origen_fijo_id = (SELECT id FROM almacenes WHERE nombre = 'Almacén Central')
WHERE tipo_operacion = 'TRANSFERENCIA' AND nombre = 'Abastecimiento de almacén';

UPDATE motivos_operacion
SET almacen_destino_fijo_id = (SELECT id FROM almacenes WHERE nombre = 'Almacén Central')
WHERE tipo_operacion = 'TRANSFERENCIA' AND nombre = 'Devolución a almacén central';

-- Reglas propias de los ajustes
UPDATE motivos_operacion
SET requiere_causa = v.causa,
    solo_aumentos = v.aumentos,
    exige_todos_los_materiales = v.todos
    FROM (VALUES
          ('Carga de stock inicial',         FALSE, TRUE,  FALSE),
          ('Inventario general',             TRUE,  FALSE, TRUE),
          ('Inventario selectivo',           TRUE,  FALSE, FALSE),
          ('Regularización por diferencia',  TRUE,  FALSE, FALSE)
     ) AS v(nombre, causa, aumentos, todos)
WHERE motivos_operacion.tipo_operacion = 'AJUSTE' AND motivos_operacion.nombre = v.nombre;

-- Si el motivo exige tercero, debe indicar cómo se llama el campo
ALTER TABLE motivos_operacion
    ADD CONSTRAINT ck_motivo_etiqueta_tercero CHECK (NOT requiere_tercero OR etiqueta_tercero IS NOT NULL);

-- =====================================================================
-- 7. Documentos permitidos por motivo
-- =====================================================================
CREATE TABLE motivo_documento_permitido (
                                            motivo_id          BIGINT NOT NULL REFERENCES motivos_operacion(id),
                                            tipo_documento_id  BIGINT NOT NULL REFERENCES tipos_documento(id),
                                            PRIMARY KEY (motivo_id, tipo_documento_id)
);

INSERT INTO motivo_documento_permitido (motivo_id, tipo_documento_id)
SELECT m.id, d.id
FROM (VALUES
          ('INGRESO', 'Compra por orden de compra',             'Factura'),
          ('INGRESO', 'Compra por orden de compra',             'Guía de remisión'),
          ('INGRESO', 'Compra menor (caja chica)',              'Boleta'),
          ('INGRESO', 'Compra menor (caja chica)',              'Factura'),
          ('INGRESO', 'Donación recibida',                      'Acta de donación'),
          ('INGRESO', 'Donación recibida',                      'Resolución de aceptación'),
          ('INGRESO', 'Donación recibida',                      'Guía de remisión'),
          ('INGRESO', 'Devolución de área o personal',          'Acta de devolución'),
          ('INGRESO', 'Reposición por garantía',                'Guía de remisión'),
          ('INGRESO', 'Reposición por garantía',                'Acta de recepción'),
          ('INGRESO', 'Transferencia recibida de otra entidad', 'Guía de remisión'),
          ('INGRESO', 'Transferencia recibida de otra entidad', 'Acta de transferencia'),

          ('SALIDA',  'Atención de requerimiento de área',      'PECOSA'),
          ('SALIDA',  'Atención de requerimiento de área',      'Requerimiento'),
          ('SALIDA',  'Atención de requerimiento de área',      'Vale de salida'),
          ('SALIDA',  'Consumo en actividad de campo',          'Vale de salida'),
          ('SALIDA',  'Consumo en actividad de campo',          'Requerimiento'),
          ('SALIDA',  'Baja o merma',                           'Acta de baja'),
          ('SALIDA',  'Donación entregada',                     'Acta de donación'),
          ('SALIDA',  'Donación entregada',                     'Guía de remisión'),
          ('SALIDA',  'Transferencia a otra entidad',           'Guía de remisión'),
          ('SALIDA',  'Transferencia a otra entidad',           'Acta de transferencia'),
          ('SALIDA',  'Devolución a proveedor',                 'Guía de remisión'),
          ('SALIDA',  'Devolución a proveedor',                 'Acta de devolución'),

          ('TRANSFERENCIA', 'Abastecimiento de almacén',        'Guía interna'),
          ('TRANSFERENCIA', 'Devolución a almacén central',     'Guía interna'),
          ('TRANSFERENCIA', 'Reubicación entre almacenes',      'Guía interna'),

          ('AJUSTE',  'Carga de stock inicial',                 'Acta de inventario inicial'),
          ('AJUSTE',  'Inventario general',                     'Acta de toma de inventario'),
          ('AJUSTE',  'Inventario selectivo',                   'Acta de toma de inventario'),
          ('AJUSTE',  'Regularización por diferencia',          'Acta de regularización')
     ) AS v(tipo, motivo, documento)
         JOIN motivos_operacion m ON m.tipo_operacion = v.tipo AND m.nombre = v.motivo
         JOIN tipos_documento d   ON d.nombre = v.documento;

-- =====================================================================
-- 8. Verificación: si algún nombre no coincidió, la migración falla y se revierte completa
-- =====================================================================
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM motivos_operacion WHERE orden = 0) THEN
        RAISE EXCEPTION 'V6: hay motivos sin orden (algún nombre no coincidió)';
END IF;
    IF EXISTS (SELECT 1 FROM motivos_operacion m
               WHERE NOT EXISTS (SELECT 1 FROM motivo_documento_permitido p WHERE p.motivo_id = m.id)) THEN
        RAISE EXCEPTION 'V6: hay motivos sin documentos permitidos (algún nombre no coincidió)';
END IF;
    IF (SELECT COUNT(*) FROM motivo_documento_permitido) <> 31 THEN
        RAISE EXCEPTION 'V6: se esperaban 31 combinaciones motivo-documento';
END IF;
END $$;