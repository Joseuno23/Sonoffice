-- Aplicación manual después de 012 y 018. No asigna permisos ni reemplaza parámetros.
UPDATE app_menus SET route='/medios/presupuestos/impreso/listar', is_active=1
WHERE code IN ('media.budgets.impreso','media.budgets.impreso.list');

INSERT INTO app_actions (module_code, action_code, code, label, description, is_active)
SELECT 'impresos-budgets', seed.action_code, CONCAT('impresos-budgets.',seed.action_code), seed.label, seed.description, 1
FROM (
  SELECT 'create' action_code, 'Nuevo presupuesto' label, 'Crear presupuestos de impresos' description
  UNION ALL SELECT 'edit','Editar','Editar la cabecera de impresos'
) seed
WHERE NOT EXISTS (SELECT 1 FROM app_actions a WHERE a.code=CONCAT('impresos-budgets.',seed.action_code));

-- V_Form_New y validateSpa; alcance de ListarClientesNew en VS_Model y url_helper.
INSERT INTO sys_parameter_scoped (module_code,parameter_name,parameter_value)
SELECT 'impresos', seed.name, seed.setting FROM (
  SELECT 'iva' name,'19' setting
  UNION ALL SELECT 'spa','10'
  UNION ALL SELECT 'iva_spa','19'
  UNION ALL SELECT 'special_spa','6'
  UNION ALL SELECT 'special_spa_client_id','1339'
  UNION ALL SELECT 'team_client','1339'
  UNION ALL SELECT 'only_roles','2,3,8,23,24,43'
  UNION ALL SELECT 'exclude_roles','6,7,25,26,30'
) seed
WHERE NOT EXISTS (SELECT 1 FROM sys_parameter_scoped p WHERE p.module_code='impresos' AND p.parameter_name=seed.name);
