-- 021_seed_revista_budget_actions.sql
-- Menú y acciones administrables de Presupuesto Revista tipo 3.
-- Idempotente; no modifica tablas legacy ni asigna acciones arbitrarias a roles.

UPDATE app_menus
SET label = 'Revista', route = '/medios/presupuestos/revista/listar', is_active = 1
WHERE code = 'media.budgets.revista';

UPDATE app_menus
SET label = 'Listar', route = '/medios/presupuestos/revista/listar', is_active = 1
WHERE code = 'media.budgets.revista.list';

INSERT INTO app_actions (module_code, action_code, code, label, description, is_active)
SELECT * FROM (
  SELECT 'revista-budgets' AS module_code, 'create' AS action_code, 'revista-budgets.create' AS code, 'Nuevo presupuesto' AS label, 'Crear presupuestos de revista' AS description, 1 AS is_active UNION ALL
  SELECT 'revista-budgets', 'edit', 'revista-budgets.edit', 'Editar', 'Editar cabecera y detalles de revista', 1 UNION ALL
  SELECT 'revista-budgets', 'print', 'revista-budgets.print', 'Imprimir', 'Imprimir presupuesto de revista', 1 UNION ALL
  SELECT 'revista-budgets', 'print-order', 'revista-budgets.print-order', 'Imprimir Orden', 'Imprimir orden de revista', 1 UNION ALL
  SELECT 'revista-budgets', 'support', 'revista-budgets.support', 'Soporte', 'Gestionar soportes de revista', 1 UNION ALL
  SELECT 'revista-budgets', 'duplicate', 'revista-budgets.duplicate', 'Duplicar', 'Duplicar presupuestos de revista', 1 UNION ALL
  SELECT 'revista-budgets', 'replace', 'revista-budgets.replace', 'Reemplazar', 'Reemplazar presupuestos de revista', 1 UNION ALL
  SELECT 'revista-budgets', 'anule', 'revista-budgets.anule', 'Anular', 'Anular presupuestos de revista', 1 UNION ALL
  SELECT 'revista-budgets', 'view-anule', 'revista-budgets.view-anule', 'Ver Anulación', 'Consultar presupuestos anulados', 1 UNION ALL
  SELECT 'revista-budgets', 'add-order', 'revista-budgets.add-order', 'Add Orden', 'Agregar orden al presupuesto de revista', 1
) AS seed
WHERE NOT EXISTS (SELECT 1 FROM app_actions a WHERE a.code = seed.code);

INSERT INTO app_role_menu_permissions (role_id, menu_id, can_view)
SELECT 33, menu.id, 1
FROM app_menus menu
WHERE menu.code IN ('media', 'media.budgets', 'media.budgets.revista', 'media.budgets.revista.list')
  AND EXISTS (SELECT 1 FROM sys_roles role_row WHERE role_row.id_roles = 33)
  AND NOT EXISTS (
    SELECT 1 FROM app_role_menu_permissions permission
    WHERE permission.role_id = 33 AND permission.menu_id = menu.id
  );
