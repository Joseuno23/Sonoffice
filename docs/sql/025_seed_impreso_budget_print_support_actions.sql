-- Aplicar manualmente después de 024. Conserva permisos y asignaciones existentes.
INSERT INTO app_actions (module_code,action_code,code,label,description,is_active)
SELECT 'impresos-budgets',seed.action_code,CONCAT('impresos-budgets.',seed.action_code),seed.label,seed.label,1
FROM (
  SELECT 'print' action_code,'Imprimir presupuesto de impresos' label
  UNION ALL SELECT 'print-order','Imprimir orden de impresos'
  UNION ALL SELECT 'support','Consultar soportes de impresos'
) seed
WHERE NOT EXISTS (SELECT 1 FROM app_actions a WHERE a.code=CONCAT('impresos-budgets.',seed.action_code));

-- Keep the role-permission labels consistent with sibling budget modules.
UPDATE app_actions SET label=CASE action_code
  WHEN 'print' THEN 'Imprimir'
  WHEN 'print-order' THEN 'Imprimir Orden'
  WHEN 'support' THEN 'Soporte'
  ELSE label END
WHERE module_code='impresos-budgets'
  AND action_code IN ('print','print-order','support');

-- Support listing, upload and download share one permission, like the other budgets.
UPDATE app_actions SET is_active=0
WHERE module_code='impresos-budgets'
  AND action_code IN ('support-upload','support-download');
