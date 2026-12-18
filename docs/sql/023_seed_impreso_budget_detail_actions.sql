-- Manual after 022. Preserve existing grants and scoped values.
INSERT INTO app_actions (module_code,action_code,code,label,description,is_active)
SELECT 'impresos-budgets',seed.action_code,CONCAT('impresos-budgets.',seed.action_code),seed.label,seed.label,1
FROM (
  SELECT 'detail-list' action_code,'Consultar detalles de impresos' label
  UNION ALL SELECT 'detail-add','Agregar detalle de impresos'
  UNION ALL SELECT 'detail-edit','Editar detalle de impresos'
  UNION ALL SELECT 'detail-delete','Eliminar detalle de impresos'
  UNION ALL SELECT 'cost-search','Consultar órdenes de costo de impresos'
  UNION ALL SELECT 'cost-assign','Asignar costo a impresos'
  UNION ALL SELECT 'cost-reverse','Revertir asignación de costo de impresos'
) seed
WHERE NOT EXISTS (SELECT 1 FROM app_actions a WHERE a.code=CONCAT('impresos-budgets.',seed.action_code));

-- constants.php OC_OLD and VS_Model::getTotalPptoOc.
INSERT INTO sys_parameter_scoped (module_code,parameter_name,parameter_value)
SELECT 'impresos',seed.name,seed.setting FROM (
  SELECT 'oc_old' name,'30374' setting
  UNION ALL SELECT 'credit_exclusions','82,83,84,85,86,87,94,96,97,98,99,100,101,103'
) seed
WHERE NOT EXISTS (SELECT 1 FROM sys_parameter_scoped p WHERE p.module_code='impresos' AND p.parameter_name=seed.name);
