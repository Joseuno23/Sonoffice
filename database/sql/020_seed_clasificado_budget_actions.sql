-- 020_seed_clasificado_budget_actions.sql
-- Menú y acciones administrables de Presupuesto Clasificados tipo 2.
-- Idempotente; no modifica tablas legacy ni asigna acciones arbitrarias a roles.
-- El rol 1 (root) conserva acceso implícito desde PermissionsService.

-- 012 crea este menú; estas actualizaciones hacen que el seed sea seguro también
-- cuando se aplica de forma manual sobre una instalación que ya tiene la fila.
UPDATE app_menus
SET label = 'Clasificado', route = '/medios/presupuestos/clasificado/listar', is_active = 1
WHERE code = 'media.budgets.clasificado';

UPDATE app_menus
SET label = 'Listar', route = '/medios/presupuestos/clasificado/listar', is_active = 1
WHERE code = 'media.budgets.clasificado.list';

INSERT INTO app_actions (module_code, action_code, code, label, description, is_active)
SELECT * FROM (
  SELECT 'clasificados-budgets' AS module_code, 'create' AS action_code, 'clasificados-budgets.create' AS code, 'Nuevo presupuesto' AS label, 'Crear presupuestos de clasificados' AS description, 1 AS is_active UNION ALL
  SELECT 'clasificados-budgets', 'edit', 'clasificados-budgets.edit', 'Editar', 'Editar cabecera y detalles de clasificados', 1 UNION ALL
  SELECT 'clasificados-budgets', 'print', 'clasificados-budgets.print', 'Imprimir', 'Imprimir presupuesto de clasificados', 1 UNION ALL
  SELECT 'clasificados-budgets', 'print-order', 'clasificados-budgets.print-order', 'Imprimir Orden', 'Imprimir orden de clasificados', 1 UNION ALL
  SELECT 'clasificados-budgets', 'support', 'clasificados-budgets.support', 'Soporte', 'Gestionar soportes de clasificados', 1 UNION ALL
  SELECT 'clasificados-budgets', 'duplicate', 'clasificados-budgets.duplicate', 'Duplicar', 'Duplicar presupuestos de clasificados', 1 UNION ALL
  SELECT 'clasificados-budgets', 'replace', 'clasificados-budgets.replace', 'Reemplazar', 'Reemplazar presupuestos de clasificados', 1 UNION ALL
  SELECT 'clasificados-budgets', 'anule', 'clasificados-budgets.anule', 'Anular', 'Anular presupuestos de clasificados', 1 UNION ALL
  SELECT 'clasificados-budgets', 'view-anule', 'clasificados-budgets.view-anule', 'Ver Anulación', 'Consultar presupuestos anulados', 1 UNION ALL
  SELECT 'clasificados-budgets', 'add-order', 'clasificados-budgets.add-order', 'Add Orden', 'Agregar orden al presupuesto de clasificados', 1
) AS seed
WHERE NOT EXISTS (
  SELECT 1 FROM app_actions a WHERE a.code = seed.code
);

-- Como en los seeds 013, 014 y 017, no se asignan acciones automáticamente.
-- Los permisos se administran desde Sistema > Roles/Permisos; root es implícito.
INSERT INTO app_role_menu_permissions (role_id, menu_id, can_view)
SELECT 33, menu.id, 1
FROM app_menus menu
WHERE menu.code IN ('media', 'media.budgets', 'media.budgets.clasificado', 'media.budgets.clasificado.list')
  AND EXISTS (SELECT 1 FROM sys_roles role_row WHERE role_row.id_roles = 33)
  AND NOT EXISTS (
    SELECT 1 FROM app_role_menu_permissions permission
    WHERE permission.role_id = 33 AND permission.menu_id = menu.id
  );
