-- Manual after 022. Preserve existing grants and scoped values.
-- Detail CRUD is covered by the edit permission, like the other migrated budgets.
-- Preserve historical grants while removing the redundant choices from role administration.
UPDATE app_actions SET is_active=0
WHERE module_code='impresos-budgets'
  AND action_code IN ('detail-list','detail-add','detail-edit','detail-delete',
    'cost-search','cost-assign','cost-reverse');

-- constants.php OC_OLD and VS_Model::getTotalPptoOc.
INSERT INTO sys_parameter_scoped (module_code,parameter_name,parameter_value)
SELECT 'impresos',seed.name,seed.setting FROM (
  SELECT 'oc_old' name,'30374' setting
  UNION ALL SELECT 'credit_exclusions','82,83,84,85,86,87,94,96,97,98,99,100,101,103'
) seed
WHERE NOT EXISTS (SELECT 1 FROM sys_parameter_scoped p WHERE p.module_code='impresos' AND p.parameter_name=seed.name);
