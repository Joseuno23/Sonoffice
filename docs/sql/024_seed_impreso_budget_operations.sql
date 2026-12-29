-- Manual after 023. Preserve existing actions and role grants.
INSERT INTO app_actions (module_code,action_code,code,label,description,is_active)
SELECT 'impresos-budgets',seed.action_code,CONCAT('impresos-budgets.',seed.action_code),seed.label,seed.label,1
FROM (
  SELECT 'add-order' action_code,'Registrar orden del cliente en impresos' label
  UNION ALL SELECT 'anule','Anular presupuesto de impresos'
  UNION ALL SELECT 'anule-with-cost','Anular impresos con órdenes de costo (requiere Anular)'
  UNION ALL SELECT 'view-anule','Consultar anulación de impresos'
  UNION ALL SELECT 'duplicate','Duplicar presupuesto de impresos'
  UNION ALL SELECT 'replace','Reemplazar presupuesto de impresos'
) seed
WHERE NOT EXISTS (SELECT 1 FROM app_actions a WHERE a.code=CONCAT('impresos-budgets.',seed.action_code));

-- Keep the role-permission labels consistent with sibling budget modules.
UPDATE app_actions SET label=CASE action_code
  WHEN 'add-order' THEN 'Add Orden'
  WHEN 'anule' THEN 'Anular'
  WHEN 'view-anule' THEN 'Ver Anulación'
  WHEN 'duplicate' THEN 'Duplicar'
  WHEN 'replace' THEN 'Reemplazar'
  ELSE label END
WHERE module_code='impresos-budgets'
  AND action_code IN ('add-order','anule','view-anule','duplicate','replace');
