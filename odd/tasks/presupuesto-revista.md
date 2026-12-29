# Migración de Presupuesto Revista tipo 3

Objetivo: migrar Revista tipo 3 con paridad legacy, línea visual consistente y permisos administrables.
Rama: `feature/avisos-presupuestos` · Estrategia: `ask-on-risk` · Verificación base: `npm run typecheck`

## Specs

### S1 — Alcance funcional autorizado
> "procederemos a migrar el submodulo presupuesto \"Revista\" o tipo 3, importante mantener linea visual de los demas presupuestos en todos sus componentes, acciones, permisos por rol etc"

Implementar backend, frontend, rutas, formulario, listado, detalle, impresión, soporte, órdenes de costo, duplicar/reemplazar/anular, acciones administrables, validación backend por rol y seeds idempotentes para Revista, sin modificar `Erp/`.

### S2 — Paridad legacy
Replicar únicamente reglas confirmadas en `C_Ppto.php`, `M_Manager.php`, `M_OP.php`, `M_Bill.php`, `C_Document.php`, `C_OP.php`, `M_Chargue.php`, `M_Incentives.php` y `Erp/application/views/Managerbudget/Ppto/Revista/`, usando `presup_revis`, `det_revis`, `ordenes`, `sys_oc_ppto`, `sys_detalle_costo`, `sys_historial_orden` y `sys_adjunto_ppto`.

### S3 — Seguridad y administración
El menú `media.budgets.revista` y cada acción deben existir en `app_menus`/`app_actions`, tener seed idempotente y validación backend por rol. Ocultar acciones en frontend no sustituye la autorización del endpoint. Las órdenes deben filtrarse por `doc_id` y `tpo_doc='revista'`; las relaciones OC por `modulo=3`.

### S4 — Diseño y documentación
Mantener la línea visual de los presupuestos migrados y actualizar `docs/ai-context.md`, `docs/modules-status.md`, `docs/apply-progress.md` y `docs/engram.md` con el estado real, caveats y verificaciones.

## Tasks

- [x] RV-001 — Auditar legacy, downstream y schema read-only — S1-S2 — route: delegated direct — status: complete; fuentes y tablas confirmadas, sin mutaciones
- [x] RV-002 — Implementar API Revista con CRUD, cálculo, estados, impresión, órdenes, soporte, OC, duplicar/reemplazar/anular y permisos — S2-S3 — route: delegated direct — status: complete; typecheck API y diff check OK; correcciones de remapeo OC y defaults propias verificadas
- [x] RV-003 — Implementar UI React, rutas, formulario, listado, impresión y soporte alineados con módulos migrados — S1-S4 — route: delegated direct — status: complete; typecheck Web y diff check OK; recheck cerró IVA de orden y defaults propios
- [x] RV-004 — Agregar seed idempotente de menú, acciones y runner — S3 — route: inline — status: complete; dry-run del runner OK; no aplicado sobre DB
- [ ] RV-005 — Ejecutar typecheck/build/diff checks, actualizar documentación y registrar caveats — S4 — route: inline — status: partial; typechecks, dry-run y diff check OK; smoke mutante y review nativa bloqueados/pendientes

## Log

- L1 — 2026-11-18: "procederemos a migrar el submodulo presupuesto \"Revista\" o tipo 3, importante mantener linea visual de los demas presupuestos en todos sus componentes, acciones, permisos por rol etc"
- L2 — 2026-11-18: El árbol de trabajo ya contenía cambios preexistentes de Avisos y Clasificados en la misma rama; deben preservarse y no sobrescribirse.
- L3 — 2026-11-18: La auditoría read-only confirmó conexión local a `bd_medios`, tablas `presup_revis`/`det_revis`, órdenes con `tpo_doc='revista'`, relaciones OC con `modulo=3` y ausencia de triggers en las tablas auditadas.
- L4 — 2026-11-18: La impresión de orden excluye SPA/IVA SPA y actualiza contadores; Billing, OP, cargos e incentivos contienen ramas específicas para tipo 3.
- L5 — 2026-11-18: La revisión independiente encontró y se corrigió el remapeo de relaciones OC al reemplazar, el IVA de impresión de orden y la dependencia accidental de defaults de Avisos.
- L6 — 2026-11-18: El recheck final cerró los tres blockers; la review nativa quedó pendiente porque el runtime rechazó dos solicitudes de selección JSON de archivos no rastreados y no creó autoridad.
