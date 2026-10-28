-- 017_seed_avisos_budget_menu_actions.sql
-- Menú y acciones administrables de Avisos tipo 1. Idempotente; no modifica tablas legacy.
-- Convención única: código `avisos`, ruta `/medios/presupuestos/avisos`.
-- Renombra filas antiguas de `prensa-aviso` si el seed 012 ya fue aplicado.
UPDATE app_menus old_menu
LEFT JOIN app_menus canonical ON canonical.code='media.budgets.avisos'
SET old_menu.code='media.budgets.avisos', old_menu.label='Avisos'
WHERE old_menu.code='media.budgets.prensa-aviso' AND canonical.id IS NULL;
UPDATE app_menus SET route='/medios/presupuestos/avisos/listar' WHERE code='media.budgets.avisos';
UPDATE app_menus old_menu
LEFT JOIN app_menus canonical ON canonical.code='media.budgets.avisos.list'
SET old_menu.code='media.budgets.avisos.list', old_menu.route='/medios/presupuestos/avisos/listar'
WHERE old_menu.code='media.budgets.prensa-aviso.list' AND canonical.id IS NULL;
UPDATE app_menus SET route='/medios/presupuestos/avisos/listar' WHERE code='media.budgets.avisos.list';
DELETE permission FROM app_role_menu_permissions permission INNER JOIN app_menus menu ON menu.id=permission.menu_id WHERE menu.code IN ('media.budgets.prensa-aviso','media.budgets.prensa-aviso.list');
DELETE child FROM app_menus child INNER JOIN app_menus parent ON parent.id=child.parent_id WHERE child.code='media.budgets.prensa-aviso.list' AND parent.code='media.budgets.prensa-aviso';
DELETE FROM app_menus WHERE code='media.budgets.prensa-aviso';
INSERT INTO app_menus (code,parent_id,label,route,icon,sort_order,is_active)
SELECT 'media.budgets.avisos',m.id,'Avisos','/medios/presupuestos/avisos/listar','file',15,1
FROM app_menus m WHERE m.code='media.budgets' AND NOT EXISTS (SELECT 1 FROM app_menus x WHERE x.code='media.budgets.avisos');
INSERT INTO app_menus (code,parent_id,label,route,icon,sort_order,is_active)
SELECT 'media.budgets.avisos.list',m.id,'Listar','/medios/presupuestos/avisos/listar','file',10,1
FROM app_menus m WHERE m.code='media.budgets.avisos' AND NOT EXISTS (SELECT 1 FROM app_menus x WHERE x.code='media.budgets.avisos.list');
INSERT INTO app_actions(module_code,action_code,code,label,description,is_active)
SELECT * FROM (SELECT 'avisos-budgets','create','avisos-budgets.create','Nuevo presupuesto','Crear presupuestos de avisos',1 UNION ALL
SELECT 'avisos-budgets','edit','avisos-budgets.edit','Editar','Editar cabecera y detalles de avisos',1 UNION ALL
SELECT 'avisos-budgets','print','avisos-budgets.print','Imprimir','Imprimir presupuesto de avisos',1 UNION ALL
SELECT 'avisos-budgets','print-order','avisos-budgets.print-order','Imprimir Orden','Imprimir orden de avisos',1 UNION ALL
SELECT 'avisos-budgets','support','avisos-budgets.support','Soporte','Gestionar soportes de avisos',1 UNION ALL
SELECT 'avisos-budgets','duplicate','avisos-budgets.duplicate','Duplicar','Duplicar presupuestos de avisos',1 UNION ALL
SELECT 'avisos-budgets','replace','avisos-budgets.replace','Reemplazar','Reemplazar presupuestos de avisos',1 UNION ALL
SELECT 'avisos-budgets','add-order','avisos-budgets.add-order','Add Orden','Agregar orden o detalle de OC',1 UNION ALL
SELECT 'avisos-budgets','anule','avisos-budgets.anule','Anular','Anular presupuestos de avisos',1 UNION ALL
SELECT 'avisos-budgets','view-anule','avisos-budgets.view-anule','Ver Anulación','Consultar presupuestos anulados',1) s
WHERE NOT EXISTS (SELECT 1 FROM app_actions a WHERE a.code=s.code);
INSERT INTO app_role_menu_permissions(role_id,menu_id,can_view)
SELECT 33,m.id,1 FROM app_menus m WHERE m.code IN ('media','media.budgets','media.budgets.avisos','media.budgets.avisos.list')
AND EXISTS (SELECT 1 FROM sys_roles r WHERE r.id_roles=33)
AND NOT EXISTS (SELECT 1 FROM app_role_menu_permissions p WHERE p.role_id=33 AND p.menu_id=m.id);
