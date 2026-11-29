CREATE TABLE IF NOT EXISTS auditoria (
  id BIGSERIAL PRIMARY KEY,
  usuario_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  accion VARCHAR(100) NOT NULL,
  entidad VARCHAR(80) NOT NULL,
  entidad_id INTEGER,
  detalle JSONB,
  fecha TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE auditoria
  ADD COLUMN IF NOT EXISTS usuario_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS accion VARCHAR(100),
  ADD COLUMN IF NOT EXISTS entidad VARCHAR(80),
  ADD COLUMN IF NOT EXISTS entidad_id INTEGER,
  ADD COLUMN IF NOT EXISTS detalle JSONB,
  ADD COLUMN IF NOT EXISTS fecha TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE INDEX IF NOT EXISTS auditoria_entidad_idx ON auditoria (entidad);
CREATE INDEX IF NOT EXISTS auditoria_usuario_id_idx ON auditoria (usuario_id);
CREATE INDEX IF NOT EXISTS auditoria_fecha_idx ON auditoria (fecha);

CREATE OR REPLACE FUNCTION rechazar_cambios_auditoria()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'La tabla auditoria es de solo lectura: los registros no se pueden modificar ni eliminar';
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS auditoria_solo_lectura ON auditoria;
CREATE TRIGGER auditoria_solo_lectura
  BEFORE UPDATE OR DELETE ON auditoria
  FOR EACH ROW EXECUTE FUNCTION rechazar_cambios_auditoria();

DROP TRIGGER IF EXISTS auditoria_no_truncate ON auditoria;
CREATE TRIGGER auditoria_no_truncate
  BEFORE TRUNCATE ON auditoria
  FOR EACH STATEMENT EXECUTE FUNCTION rechazar_cambios_auditoria();
