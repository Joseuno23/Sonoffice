# Estado de módulos

## Presupuestos de Avisos tipo 1

Estado: En verificación (API transaccional + UI inicial). La fundación,
configuración scoped, CRUD, catálogos, cálculo, estados, OC, orden, soporte,
duplicar, reemplazar, anular, permisos backend, rutas, listado y formulario están
en `feature/avisos-presupuestos`. La impresión visual muestra el consecutivo de
  factura relacionado cuando existe y recarga los datos después del POST de
  impresión. Pendiente: smoke/cobertura runtime contra una base real.

Hay **un módulo funcional migrado** (Mesa de ayuda). Producción Interna y Externa
cuentan con implementación amplia, pero permanecen **En verificación** hasta
ejecutar evidencia funcional contra API/DB real.

> **Regla de clasificación.** No se marca un módulo como *Migrado* solo porque exista una pantalla o un endpoint. Migrado significa: backend + frontend + verificación funcional confirmada contra su fuente de verdad.

## Tabla de seguimiento

| Módulo | Estado | Backend | Frontend | Tests | Pendiente |
|--------|--------|---------|----------|-------|-----------|
| Infraestructura | Base disponible | NestJS con `/api`, `DbService`, `GET /api/health/db` | React/Vite/TS/Tailwind base | Health DB validado manualmente | Definir estrategia de tests |
| **Mesa de ayuda (Helpdesk)** | **Migrado funcional (con cambios vs legacy)** | `apps/api/src/helpdesk/` completo | `apps/web/src/pages/Helpdesk.tsx` | Sin tests automatizados | Ejecutar SQL `004`, definir tests. Ver `docs/helpdesk-changes-vs-legacy.md` |
| **Presupuesto Producción Externa** | **En verificación** | `apps/api/src/budgets/external-production/` — CRUD, estados, impresión, soportes, OC, orden externa y permisos backend | `ExternalProductionBudgets`, `ExternalProductionBudgetForm/Print/Support` | Sin tests automatizados | Aplicar/verificar seeds `012`/`013`; smoke con rol no-root y DB real; comparar impresión, Add Orden, anulación/reversa, duplicar/reemplazar y soportes contra legacy |
| **Presupuesto Producción Interna** | **En verificación** | `apps/api/src/budgets/internal-production/` — CRUD, estados, impresión, soportes, OC y permisos backend; sin `ordenes` | Reutiliza pantallas de Producción Externa con flujo interno | Sin tests automatizados | Aplicar/verificar seeds `012`/`014`; smoke con rol no-root y DB real; validar reversa/reemplazo de OC. Incentivos excluidos por decisión aprobada; revisar consumidores legacy antes de prometer paridad |
| **Presupuesto Avisos tipo 1** | **En verificación** | API transaccional en `apps/api/src/budgets/avisos/`: CRUD, cálculo, OC, `ordenes.ord_observacion`, soportes, duplicar/reemplazar atómico, anular con motivo obligatorio, impresión/orden y permisos; `GET /:id/orders` valida `print-order`; `Medio` y `Contrato` son obligatorios en la cabecera; `psav_fecha` del listado sale normalizado como `YYYY-MM-DD`; `AuthModule` cableado al módulo; defaults generales y regla SPA especial parametrizadas por `sys_parameter`/`sys_parameter_scoped` | `AvisosBudgets`, `AvisosBudgetForm`, `AvisosBudgetSupport`, `AvisosBudgetPrint`; listado/formulario/soporte alineados con Externa/OC mediante filtros, badges, acciones compartidas, skeleton, paginación, footer estándar con rango/iconos/disabled, estado vacío y limpieza de filtros, cards, SearchSelect con teclado y readonly; creación carga IVA/SPA/IVA SPA al abrir y edición conserva valores persistidos; detalles en orden legacy con Habilitar página antes de Columnas/Centímetros, resumen semántico con Título/Tarifa/Tamaño/Total y sección DOM hermana para alta/edición, OC sin edición de detalles vinculados; icono accesible «Revertir OC» para editable, detalle y Observaciones al ancho completo, layout responsivo, conserva campos históricos y no permite incentivos editables; asociación OC pide/valida el detalle legacy, incluido valor unitario calculado | `tests/avisos/cost-order.test.cjs` (9/9), full suite 99/99, API/Web typecheck OK; smoke mutante con DB real pendiente | Ejecutar/verificar seeds 017 + DDL 018 + 019 en cada ambiente; el 019 copia IVA/SPA/IVA SPA existentes y registra 5% para cliente 1339; `view-anule` no habilita carga ni impresión de orden mutante |
| **Presupuesto Impresos tipo 9** | **En verificación** | `budgets/impresos`: listado, cabecera con IVA sobre SPA protegido, detalles, OC actuales, consulta histórica, orden del cliente (precarga, edición y borrado del valor), anulación, duplicación sin límite de crédito (revisión futura), reemplazo, impresión y soportes con permisos backend | `/medios/presupuestos/impreso/*`; imprimible aislado de `AppShell`, con encabezado empresarial y estructura común; soporte de pauta con diseño compartido de carga/listado; acciones de imprimir abren pestaña nueva; asociación OC valida campos requeridos y vínculos activos; presupuestos no editables abren como solo lectura | `tests/impresos/*.test.cjs`; full Node suite 127/127; API/Web typecheck OK | Runner `npm run db:apply-impresos-budget-seeds` aplica SQL 022–025 en despliegue VM; siguen pendientes comparación integral con legacy y checks de roles/almacenamiento reales |
| **Presupuesto Clasificados tipo 2** | **En verificación** | `apps/api/src/budgets/clasificados/` — CRUD, cálculo legacy, estados, impresión/orden, soportes, duplicar/reemplazar con remapeo `sys_oc_ppto`, asociación OC módulo 2 y permisos backend | `ClassifiedBudgets`, `ClassifiedBudgetForm/Print/Support`, rutas `/medios/presupuestos/clasificado/*` y cliente API; asociación OC pide/valida y persiste campos requeridos legacy; linked delete se rotula como reversa OC; detalle/Observaciones al ancho completo; botón de asociación OC en cabecera, modal se cierra en éxito | `tests/clasificados/cost-order-details.test.cjs` (7/7), full suite 99/99, API/Web typecheck OK; smoke mutante con DB real pendiente | Aplicar/verificar seed `020`; probar con rol no-root, cálculos, impresión, soportes, duplicar/reemplazar, anulación, reversas OC y paridad contra legacy |
| **Presupuesto Revista tipo 3** | **En verificación** | `apps/api/src/budgets/revista/` — CRUD, cálculo legacy, estados, impresión/orden, soportes, duplicar/reemplazar, anulación, asociación OC módulo 3 y permisos backend; asociación OC pide/valida y persiste campos requeridos legacy | `RevistaBudgets`, `RevistaBudgetForm/Print/Support`, rutas `/medios/presupuestos/revista/*` y cliente API; linked delete se rotula como reversa OC y detalle/Observaciones ocupan el ancho disponible; botón de asociación OC en cabecera, modal se cierra en éxito | `tests/revista/oc-required-fields.test.cjs` (9/9), full suite 99/99, API/Web typecheck OK; smoke mutante con DB real pendiente | Aplicar/verificar seed `021`; probar con rol no-root, campos de tinta/tamaño/frecuencia, cálculo, impresión de orden sin SPA/IVA SPA, soportes, duplicar/reemplazar, anulación, reversas OC y paridad contra legacy |
| Autenticación / Login | Funcional | `apps/api/src/auth/` (login contra base legacy, recuperación con Brevo, guards) | `apps/web/src/pages/Login.tsx` | Validado manualmente | Confirmar estrategia final de autorización |
| Órdenes (Orders) | Andamiaje (datos mock) | `apps/api/src/orders/` con `data.ts` (generadores) | `OrdersList`, `OrderDetail`, `OrderForm` | No | No migrado: usa datos generados, falta inventario legacy |
| Sistema (Usuarios/Roles/Menús) | Pantallas/endpoints base | `system-users`, `roles`, `menus` | `SystemUsers`, `SystemRoles`, `SystemMenus` | No | Confirmar equivalencia funcional por submódulo |
| Menú/sidebar | Fundación SQL propuesta | Tablas `app_menus` / `app_role_menu_permissions` pendientes de ejecución | Pendiente | SQL no ejecutado | Aprobar y ejecutar script |
| Permisos de acciones | Fundación SQL propuesta | Tablas `app_actions` / `app_role_action_permissions` pendientes de ejecución | Pendiente | SQL no ejecutado | Aprobar y ejecutar script |
| SIG / Documentos (Políticas, Alcance, Código de ética, Reglamento) | Pantallas base | Pendiente | `SigPolicies`, `SigScope`, `CodeOfEthics`, `InternalRegulation` | No | Confirmar contenido y fuente de datos |
| Dashboard | Pantalla/endpoint base | `apps/api/src/dashboard/` | `apps/web/src/pages/Dashboard.tsx` | No | Confirmar KPIs reales vs legacy |
| Módulos funcionales restantes | No iniciados | Pendiente | Pendiente | Pendiente | Inventariar módulos legacy por fase |

### Verificación local de presupuestos migrados — 2026-12-29

- Base local `bd_medios` accesible; `GET /api/health/db` respondió `database: connected`.
- El runner de Impresos aplicó SQL `022`–`025` y verificó 11 acciones principales activas y 9 acciones secundarias inactivas.
- En la base local ya estaban presentes los menús, acciones y parámetros de los seeds `012`–`014` y `017`–`021`. `scripts/deploy-vm-remote.sh` aplica ahora esos seeds con `npm run db:apply-media-budget-seeds -- --budget-modules-only` antes de los seeds de Impresos (`022`–`025`). La modalidad de despliegue omite `015`/`016` (Órdenes de gastos/reportes); el comando multimedia sin esa opción conserva su comportamiento completo. No se ejecutó el despliegue ni se aplicaron seeds en producción.
- El runner y el orden de despliegue pasaron 5/5 pruebas focalizadas; la suite completa de Node pasó 127/127. El dry-run real enumeró solo los ocho seeds aprobados y no abrió conexión. La revisión independiente de T7 confirmó ambos resultados en scratch. El SQL `018` contiene DDL, por lo que un fallo posterior no garantiza rollback de todo el lote.
- Las descargas de soporte de Clasificados y Revista para presupuestos anulados exigen `view-anule` antes de consultar adjuntos; `support` por sí solo es insuficiente. Las regresiones de ambos módulos pasan y la suite completa actual pasó 127/127.
- Los logins root y de rol 33 funcionaron; los listados API de los seis módulos respondieron HTTP 200. Las pruebas GET de soporte con rol 33 pasan el permiso en Avisos e Interna y son denegadas en Externa, Clasificados, Revista e Impresos, consistente con los grants actuales. El usuario confirmó que los permisos de Interna y Externa son correctos y que Interna no debe tener `add-order` porque es un servicio interno. El usuario reporta que sus pruebas funcionales parecen pasar; aún no hay evidencia de pruebas de aceptación en producción.
- Los tres adjuntos locales ausentes de Revista e Interna fueron identificados por el usuario como archivos cargados solo para probar funcionalidades; se excluyen de la evidencia de storage de producción. No se alteraron registros ni archivos.
- Estos resultados corresponden solo a `bd_medios` local. La validación de otros ambientes, permisos intencionados del rol, archivos reales de soporte y comparación funcional completa contra legacy sigue pendiente.

## Reglas de actualización

### Actualización UI Avisos — 2026-10-29

El formulario separa visualmente el resumen de detalles de prensa del formulario
de alta/edición, conserva el readonly de detalles asociados a OC y fue verificado
con `npm run typecheck`, `npm run build` y `git diff --check`.

- Agregar/actualizar una fila por módulo cuando cambie su estado real.

El formulario de Avisos incorpora breakpoint responsive para apilar el aside de
Valores y asociaciones explícitas `htmlFor`/`id` en los controles del formulario,
sin cambios de payload ni backend.
- Soporte de Avisos conserva el grid asimétrico en escritorio y apila carga/listado
  en móvil desde `720px`, evitando overflow horizontal; el selector responsive está
  aislado con `.avisos-budget-support-grid` y no afecta Soporte de Producción Externa.
- No marcar un módulo como migrado solo porque exista una pantalla o endpoint.
- Registrar backend, frontend y verificación por separado.
- Mantener "Pendiente" cuando no haya evidencia confirmada.
- Si un módulo migrado se aparta del legacy, documentar los cambios en un archivo propio (ej. `docs/helpdesk-changes-vs-legacy.md`) y tratar ese archivo como su fuente de verdad.

## Estados sugeridos

| Estado | Significado |
|--------|-------------|
| No iniciado | No hay inventario ni implementación |
| Inventario | Se está revisando el legacy |
| Andamiaje | Existe estructura/UI pero con datos mock o sin migración funcional |
| En backend | Contratos/API en construcción |
| En frontend | UI nueva en construcción |
| En verificación | Comparación contra legacy |
| Migrado funcional | Backend + frontend + verificación confirmada |
| Retirado legacy | El módulo legacy dejó de usarse |
### Corrección de accesibilidad semántica de Avisos — 2026-10-29

`AvisosBudgetForm` usa IDs estables y asociaciones `htmlFor` declaradas en JSX,
incluyendo labels independientes para Habilitar página y Tamaño y controles
dinámicos de órdenes de costo derivados del detalle. Se eliminó la asociación
post-render mediante `useEffect`.

Los inputs internos de búsqueda de `SearchSelect` también tienen ahora labels
`htmlFor`/`id` estables mediante un label visually-hidden, sin duplicar las
etiquetas visibles ni cambiar payloads o comportamiento.

La búsqueda del listado, el motivo de anulación y el input file de soporte también
usan IDs estables y labels semánticos; no quedan otros controles sin etiqueta en
las tres pantallas revisadas.

### Modal de detalles de Avisos — 2026-11-19

La captura de detalles ahora usa un modal para alta y edición, manteniendo todos
los campos y cálculos legacy. El encabezado incluye accesos explícitos a
`Agregar detalle` y `Agregar desde orden de costo`.

### Auditoría de paridad legacy de Avisos — 2026-11-18

La comparación confirmó alta, edición, detalles, fechas y cálculos, duplicar,
reemplazar, anular, impresión, soportes, órdenes de costo, observaciones,
permisos y payloads principales. La edición posterior a la primera impresión
queda bloqueada en listado, formulario y backend, como en legacy. Los anulados
vuelven a exponer Imprimir e Imprimir Orden bajo `view-anule`, conservando sus
contadores. La validación mutante con datos de negocio y roles no-root queda
 pendiente de credenciales o fixtures autorizados.

### Corrección UI y permisos de Clasificados — 2026-11-19

El seed `020_seed_clasificado_budget_actions.sql` fue aplicado en `bd_medios`.
Las acciones del módulo ya aparecen en `app_actions` y el backend usa los códigos
de menú singulares que registra el seed. El formulario fue alineado visual y
funcionalmente con Avisos: catálogos buscables, cabecera completa, resumen,
detalle legacy, selector multidía, publicaciones derivadas y valores readonly.
Los permisos de ejecución siguen siendo administrables por rol y no se asignan
automáticamente. Falta smoke con roles no-root y datos mutantes reales.
