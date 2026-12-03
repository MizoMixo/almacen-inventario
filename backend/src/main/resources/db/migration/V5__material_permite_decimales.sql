-- Cada material indica si admite cantidades con decimales (kg, m, gal...) o solo enteras (und, par, bls...)
ALTER TABLE materiales ADD COLUMN permite_decimales BOOLEAN NOT NULL DEFAULT FALSE;

UPDATE materiales
SET permite_decimales = TRUE
WHERE LOWER(unidad_medida) IN ('kg', 'g', 'm', 'm2', 'm3', 'gal', 'l', 'lt');