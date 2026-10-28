-- 017_seed_avisos_budget_menu_actions.sql
-- Menú y acciones administrables de Avisos tipo 1. Idempotente; no modifica tablas legacy.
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
