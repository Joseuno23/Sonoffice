-- 019_seed_avisos_scoped_defaults.sql
-- Configuración versionada de Avisos. No modifica sys_parameter ni datos de negocio.
-- IVA, SPA e IVA SPA se copian desde los valores existentes de sys_parameter.
-- Si una columna no existe o no tiene valor, no se inventa una tasa: la API la reportará faltante.

INSERT IGNORE INTO sys_parameter_scoped (module_code, parameter_name, parameter_value)
SELECT 'avisos', 'iva', CAST(iva AS CHAR)
FROM sys_parameter
WHERE iva IS NOT NULL;

INSERT IGNORE INTO sys_parameter_scoped (module_code, parameter_name, parameter_value)
SELECT 'avisos', 'spa', CAST(spa AS CHAR)
FROM sys_parameter
WHERE spa IS NOT NULL;

INSERT IGNORE INTO sys_parameter_scoped (module_code, parameter_name, parameter_value)
SELECT 'avisos', 'iva_spa', CAST(ivaspa AS CHAR)
FROM sys_parameter
WHERE ivaspa IS NOT NULL;

-- Regla confirmada en legacy: cliente 1339 usa SPA especial de 5%.
INSERT IGNORE INTO sys_parameter_scoped (module_code, parameter_name, parameter_value)
VALUES
  ('avisos', 'special_spa', '5'),
  ('avisos', 'special_spa_client_id', '1339');
