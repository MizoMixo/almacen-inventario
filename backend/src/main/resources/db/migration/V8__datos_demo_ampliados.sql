-- V8: catálogo ampliado para demostración. No crea usuarios ni operaciones:
-- las operaciones/stock se cargan al iniciar Spring, después del administrador.
INSERT INTO materiales (codigo, nombre, unidad_medida, stock_minimo) VALUES
                                                                         ('MAT-016','Papel bond A4 75 g','paq',10),
                                                                         ('MAT-017','Tóner negro para impresora','und',8),
                                                                         ('MAT-018','Tóner color para impresora','und',8),
                                                                         ('MAT-019','Lapicero azul','und',10),
                                                                         ('MAT-020','Lápiz grafito HB','und',10),
                                                                         ('MAT-021','Borrador blanco','und',8),
                                                                         ('MAT-022','Regla plástica 30 cm','und',8),
                                                                         ('MAT-023','Archivador palanca lomo ancho','und',8),
                                                                         ('MAT-024','Folder manila A4','und',10),
                                                                         ('MAT-025','Sobre manila A4','und',10),
                                                                         ('MAT-026','Cinta masking tape 2 pulgadas','und',8),
                                                                         ('MAT-027','Cinta de embalaje transparente','und',8),
                                                                         ('MAT-028','Tijera de oficina 8 pulgadas','und',5),
                                                                         ('MAT-029','Engrapador metálico','und',5),
                                                                         ('MAT-030','Grapas estándar caja','cja',8),
                                                                         ('MAT-031','Perforador de dos orificios','und',4),
                                                                         ('MAT-032','Papelógrafo blanco','und',10),
                                                                         ('MAT-033','Plumón para pizarra azul','und',8),
                                                                         ('MAT-034','Plumón permanente negro','und',8),
                                                                         ('MAT-035','Batería alcalina AA','paq',8),
                                                                         ('MAT-036','Batería alcalina AAA','paq',8),
                                                                         ('MAT-037','Cable eléctrico THW 12 AWG','m',20),
                                                                         ('MAT-038','Extensión eléctrica 10 m','und',4),
                                                                         ('MAT-039','Fusible cerámico 10 A','und',10),
                                                                         ('MAT-040','Candado de seguridad 40 mm','und',5),
                                                                         ('MAT-041','Llave ajustable 10 pulgadas','und',4),
                                                                         ('MAT-042','Destornillador plano mediano','und',4),
                                                                         ('MAT-043','Destornillador estrella mediano','und',4),
                                                                         ('MAT-044','Alicate universal 8 pulgadas','und',4),
                                                                         ('MAT-045','Cinta métrica 5 m','und',5),
                                                                         ('MAT-046','Pala tipo cuchara','und',4),
                                                                         ('MAT-047','Rastrillo metálico','und',4),
                                                                         ('MAT-048','Baldes plásticos 20 L','und',6),
                                                                         ('MAT-049','Malla raschel 80%','m',20),
                                                                         ('MAT-050','Tubo PVC SAP 3/4 pulgada','und',10)
    ON CONFLICT (codigo) DO NOTHING;

-- Personal ficticio adicional, con DNI de prueba no asociado a personas reales.
INSERT INTO personal (dni, nombres, apellidos, area_id)
SELECT v.dni, v.nombres, v.apellidos, a.id
FROM (VALUES
          ('70000001','Andrea','Salazar','Administración'),
          ('70000002','Diego','Huamán','Mantenimiento'),
          ('70000003','Lucía','Paredes','Conservación'),
          ('70000004','Marco','Cárdenas','Mantenimiento'),
          ('70000005','Rosa','Vílchez','Conservación'),
          ('70000006','Jorge','Mendoza','Administración'),
          ('70000007','Elena','Flores','Mantenimiento'),
          ('70000008','Pablo','Ramos','Conservación'),
          ('70000009','Milagros','Torres','Administración'),
          ('70000010','Renato','García','Mantenimiento')
     ) AS v(dni,nombres,apellidos,area)
         JOIN areas a ON a.nombre = v.area
    ON CONFLICT (dni) DO NOTHING;

-- Mínimos por almacén para algunos materiales nuevos; el resto no genera alertas por almacén.
-- La suma de mínimos por almacén nunca supera el mínimo consolidado del material.
WITH semilla(codigo, almacen, minimo) AS (VALUES
                                              ('MAT-016','Almacén Central',3),('MAT-016','Almacén Campo',2),('MAT-016','Almacén de Obra',2),
                                              ('MAT-017','Almacén Central',2),('MAT-017','Almacén Campo',2),
                                              ('MAT-018','Almacén Campo',3),('MAT-018','Almacén de Obra',2),
                                              ('MAT-019','Almacén Central',3),('MAT-019','Almacén de Obra',2),
                                              ('MAT-023','Almacén Central',2),('MAT-023','Almacén Campo',2),
                                              ('MAT-026','Almacén Central',2),('MAT-026','Almacén de Obra',2),
                                              ('MAT-030','Almacén Central',2),('MAT-030','Almacén Campo',2),
                                              ('MAT-037','Almacén Central',5),('MAT-037','Almacén Campo',5),
                                              ('MAT-045','Almacén Central',2),('MAT-045','Almacén de Obra',2)
), resueltas AS (
    SELECT m.id material_id, a.id almacen_id, s.minimo, m.stock_minimo consolidado
    FROM semilla s JOIN materiales m ON m.codigo=s.codigo
                   JOIN almacenes a ON a.nombre=s.almacen
)
INSERT INTO stock_minimo_almacen(material_id, almacen_id, stock_minimo)
SELECT r.material_id,r.almacen_id,r.minimo FROM resueltas r
WHERE (SELECT SUM(x.minimo) FROM resueltas x WHERE x.material_id=r.material_id)<=r.consolidado
    ON CONFLICT (material_id, almacen_id) DO NOTHING;
