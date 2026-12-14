# Migración de Presupuesto Clasificados tipo 2

## Objetivo
Migrar el submódulo legacy de Presupuesto Clasificados tipo 2, preservando el comportamiento confirmado en legacy y la línea visual, componentes, acciones y permisos por rol de los presupuestos ya migrados.

## Specs

### S1 — Alcance funcional autorizado
> "procederemos a migrar el submodulo presupuesto \"Clasificados\" o tipo 2, importante mantener linea visual de los demas presupuestos en todos sus componentes, acciones, permisos por rol etc"

Implementar backend, frontend, rutas, impresión, soportes, órdenes de costo, acciones administrables, permisos backend y seeds idempotentes para Clasificados, sin modificar `Erp/`.

### S2 — Paridad legacy
Replicar únicamente reglas confirmadas en `C_Ppto.php`, `M_Manager.php` y `Erp/application/views/Managerbudget/Ppto/Clasificado/`, usando las tablas existentes `presup_clasificados`, `det_clasi`, `pre_orden_clasificado`, `ordenes`, `sys_oc_ppto`, `sys_historial_orden` y `sys_adjunto_ppto`.

### S3 — Seguridad y administración
Cada menú, botón y endpoint de acción debe usar `app_menus`/`app_actions`, seed idempotente y validación backend por rol. Ocultar acciones en frontend no sustituye la validación backend.

### S4 — Documentación y verificación
Actualizar `docs/ai-context.md`, `docs/modules-status.md` y el espejo portátil de memoria cuando cambie el flujo funcional, permisos o contexto de handoff. Ejecutar las verificaciones aplicables, como mínimo `npm run typecheck` para API y web.

## Tasks

- [x] CL-001 — Auditar y documentar esquema DB y reglas legacy confirmadas — S1-S2 — route: inline — commit: RED/GREEN evidence: legacy sources and read-only MariaDB schema inspection completed; no DB writes
- [x] CL-002 — Implementar API NestJS de Clasificados con CRUD, cálculos, estados, OC, orden, soportes, impresión y permisos — S2-S3 — route: delegated direct — commit: RED exception documented; GREEN API typecheck and diff check passed; independent recheck closed add-order, order-print and OC-remap blockers
- [x] CL-003 — Implementar UI React, rutas, formulario, listado, detalle, impresión y soportes alineados con presupuestos migrados — S1-S3 — route: delegated direct — commit: GREEN web typecheck and diff check passed; no deterministic UI runner available
- [x] CL-004 — Agregar/ajustar seeds idempotentes de menú, acciones y permisos — S3 — route: delegated direct — commit: static SQL/runner checks passed; seed not applied to real DB
- [ ] CL-005 — Ejecutar verificación, actualizar documentación y registrar caveats de DB/roles — S4 — route: inline — status: partial; API/Web typecheck, seed syntax and diff checks pass; runtime DB smoke and native review remain unavailable/pending

## Log

- L1 — proceder's user request: "ya tienes habilitada la base de datos para que puedas conectarte y revisar las tablas que usa el odulo en legacy"
- L2 — 2026-11-18: Se confirmó conexión read-only a `bd_medios` MariaDB 10.4.28. Se inspeccionaron las columnas de las tablas legacy principales y auxiliares. No se modificó la base de datos.
- L3 — 2026-11-18: Se detectaron cambios locales preexistentes en módulos de Avisos y documentación; deben preservarse y no sobrescribirse.
- L4 — 2026-11-18: CL-002, CL-003 y CL-004 completadas con backend, frontend, rutas, acciones y seed. Typechecks API/Web y comprobaciones estáticas pasan; el smoke mutante con roles no-root y datos reales queda pendiente.
- L5 — 2026-11-18: La evaluación nativa clasificó el candidato como high risk por persistencia y cambios ejecutables. La revisión nativa no pudo avanzar porque el runtime rechazó la selección JSON de archivos no rastreados; no se creó autoridad de review. Se conserva el estado parcial y no se afirma aprobación.
- L6 — 2026-11-19: Se aplicó únicamente `database/sql/020_seed_clasificado_budget_actions.sql` en `bd_medios`; quedaron creadas/activas las diez acciones y el menú singular. Se alineó el backend con `media.budgets.clasificado*`, se agregó la etiqueta del módulo en RolePermissions y se corrigió el formulario para seguir Avisos, incluyendo detalle completo, selector multidía, publicaciones derivadas y valores readonly. El smoke con roles no-root y datos reales sigue pendiente.
- L7 — 2026-11-30: La pantalla de Clasificados ahora muestra el detalle completo en un modal para agregar/actualizar y deja el resumen en la vista principal, siguiendo Avisos. Se agregaron estados y mensajes visibles para guardado, actualización, eliminación y asociación de OC, incluida la validación visible del valor asignado. Se conservaron contratos, payloads, cálculos, publicaciones derivadas, readonly y bloqueo de detalles asociados a OC.
- L8 — 2026-11-30: Se corrigieron los valores financieros iniciales de Clasificados mediante `FinancialTaxParametersService` y el alcance configurable real de Avisos (`avisos`), con endpoint `GET /budgets/clasificados/defaults`; la edición no recarga defaults. Servicios usa `id_categoria = 2` según `M_Manager::CargarTipoServicio`, y contratos conservan el filtro legacy por cliente, `parte='CLIENTE'`, `old=0`, `id_estado=1`, con `No Aplica`/`0` visible en UI.
- L9 — 2026-11-30: Se corrigió el error `ER_WRONG_VALUE_COUNT_ON_ROW` al crear la cabecera: el `INSERT` de `presup_clasificados` tenía 16 placeholders para 17 parámetros variables. Ahora tiene 24 columnas y 24 valores; el typecheck de API pasa.
- L10 — 2026-11-30: La creación de Clasificados transporta el mensaje de éxito mediante `location.state` al redirigir a edición y lo consume/limpia en la pantalla destino, replicando el feedback de Avisos.
- L11 — 2026-11-30: El modal de detalle replica el picker multidía de Avisos con fechas ISO CSV, selección múltiple y popover hacia arriba. Los campos siguen el orden legacy solicitado y se mantienen independientes `publica` (fechas) y `numAvisos`.
- L12 — 2026-11-30: La lista de detalles muestra la columna `Detalle` usando `row.detalle` en lugar de `Título`, para evitar desplegar títulos largos y alinearse con legacy.
- L13 — 2026-11-30: Se eliminó la tarjeta lateral redundante `Estado` del formulario de Clasificados, sin modificar el estado ni los cálculos del presupuesto.
- L14 — 2026-11-30: La consulta de detalles de OC dejó de exponer códigos crudos como `not-found`; ahora distingue presupuesto inexistente, OC inexistente, incompatibilidad de cliente/proveedor/tipo/IVA y estados no disponibles, siguiendo las validaciones de `C_Ppto::searchOrdCosto`.
- L15 — 2026-12-02: Se verificó la OC `43050`: es externa, tiene `tipo_ppto = NULL`, coincide en cliente/proveedor/IVA con el presupuesto `373981` y debe ser aceptada por la condición legacy `!empty(tipo_ppto) && tipo_ppto != tipo`. Se corrigió Clasificados para devolver solo las filas de detalles, igual que Avisos, en lugar del tuple `[rows, fields]` de MySQL.
- L16 — 2026-12-02: La consulta de OC estaba recibiendo `304 Not Modified` desde Vite/navegador y mostrando una respuesta cacheada de `not-found`. El wrapper API ahora usa `cache: 'no-store'` por defecto para evitar respuestas antiguas en consultas GET.
- L17 — 2026-12-09: La prueba real desde Chrome confirmó que la consulta devuelve los detalles de la OC. Se corrigió `costDetails` para usar la transacción MySQL como Avisos; antes trataba `DbService.execute()` como `[rows, fields]` y producía falsamente `not-found`.
- L18 — 2026-12-09: La asociación fallaba con `ER_NO_DEFAULT_FOR_FIELD` porque `det_clasi.dclasi_negrilla` es obligatorio. `addCost` ahora envía `dclasi_negrilla=0`, valor legacy. La asociación real quedó persistida: OC `43050`, presupuesto `373981`, detalle OC `21110`, detalle Clasificados `207834`, valor `199026`, módulo `2`.
- L19 — 2026-12-09: Si se elimina desde una OC un detalle que ya fue tomado por un presupuesto, se elimina únicamente `sys_oc_ppto`; el detalle presupuestal permanece y se recalculan `valor_asignado_oc` y `ordcos_id` con las asociaciones restantes. Sin asociaciones, queda como detalle propio y editable.
- L20 — 2026-12-09: La duplicación de Clasificados fallaba por un placeholder faltante en el `INSERT` de la cabecera. Se corrigieron los dos caminos de duplicación para enviar los 19 parámetros esperados y conservar `num_impresiones=-1`, `cargado=0`.
- L21 — 2026-12-09: La cabecera ya pasaba, pero la copia de cada detalle fallaba porque el `INSERT` de `det_clasi` tenía 29 placeholders para 30 valores. Se corrigieron los dos caminos compilados y se validó la inserción transaccional con rollback.
- L22 — 2026-12-09: El imprimible de Clasificados fue alineado visualmente con Avisos y Producción Externa, conservando una tabla específica para sección, título, palabras, publicaciones, fechas, tarifa, valor y total.
