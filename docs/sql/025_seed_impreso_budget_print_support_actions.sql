-- Aplicar manualmente después de 024. Conserva permisos y asignaciones existentes.
INSERT INTO app_actions (module_code,action_code,code,label,description,is_active)
SELECT 'impresos-budgets',seed.action_code,CONCAT('impresos-budgets.',seed.action_code),seed.label,seed.label,1
FROM (
  SELECT 'print' action_code,'Imprimir presupuesto de impresos' label
  UNION ALL SELECT 'print-order','Imprimir orden de impresos'
  UNION ALL SELECT 'support','Consultar soportes de impresos'
  UNION ALL SELECT 'support-upload','Cargar soportes de impresos'
  UNION ALL SELECT 'support-download','Descargar soportes de impresos'
) seed
WHERE NOT EXISTS (SELECT 1 FROM app_actions a WHERE a.code=CONCAT('impresos-budgets.',seed.action_code));
