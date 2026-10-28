-- 018_create_scoped_parameters.sql
-- Estructura replicable para parámetros por módulo. No inserta valores de negocio.
-- Los parámetros existentes de sys_parameter se conservan sin cambios.
CREATE TABLE IF NOT EXISTS sys_parameter_scoped (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  module_code VARCHAR(100) NOT NULL,
  parameter_name VARCHAR(150) NOT NULL,
  parameter_value TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_sys_parameter_scoped_module_name (module_code, parameter_name),
  KEY idx_sys_parameter_scoped_module (module_code)
);
