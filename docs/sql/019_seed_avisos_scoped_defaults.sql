-- Replica de database/sql/019_seed_avisos_scoped_defaults.sql para aplicación manual.
-- Ejecutar después de 018_create_scoped_parameters.sql.
-- Es idempotente y no modifica sys_parameter ni datos de negocio.

INSERT IGNORE INTO sys_parameter_scoped (module_code, parameter_name, parameter_value)
SELECT 'avisos', 'iva', CAST(iva AS CHAR) FROM sys_parameter WHERE iva IS NOT NULL;

INSERT IGNORE INTO sys_parameter_scoped (module_code, parameter_name, parameter_value)
SELECT 'avisos', 'spa', CAST(spa AS CHAR) FROM sys_parameter WHERE spa IS NOT NULL;

INSERT IGNORE INTO sys_parameter_scoped (module_code, parameter_name, parameter_value)
SELECT 'avisos', 'iva_spa', CAST(ivaspa AS CHAR) FROM sys_parameter WHERE ivaspa IS NOT NULL;

-- Legacy C_Ppto/V_Form_New.php: cliente 1339 usa SPA 5%.
INSERT IGNORE INTO sys_parameter_scoped (module_code, parameter_name, parameter_value)
VALUES ('avisos', 'special_spa', '5'), ('avisos', 'special_spa_client_id', '1339');
