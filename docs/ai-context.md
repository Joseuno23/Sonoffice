# AI Context — Sonoffice

Última actualización: 2026-10-06

Este archivo es el handoff oficial para trabajar `Sonoffice` desde más de una máquina
o con más de un agente. GitHub sincroniza código; este archivo sincroniza contexto.

## Contexto Engram portable

Antes de tocar código en una máquina nueva, leer y verificar `docs/engram.md`.
Ese archivo es el snapshot versionado de memorias Engram para compartir contexto
entre equipos cuando la SQLite local de Engram no está disponible o no coincide.

- Bucket canónico de Engram: `sonoffice` en minúscula.
- El bucket histórico `Sonoffice` ya fue migrado hacia `sonoffice` para el
  contexto inicial portable; no guardar memorias nuevas en `Sonoffice`.
- Si Engram local y `docs/engram.md` difieren, usar `docs/engram.md` como
  baseline de arranque y luego guardar nuevas memorias en `sonoffice`.

## Regla irrompible

Cada vez que se haga algo importante en el proyecto, este archivo DEBE actualizarse
en el mismo commit o en un commit inmediatamente posterior.

Se considera “importante” cualquier cambio que afecte:

- arquitectura o patrones de implementación;
- módulos nuevos o cambios de flujo funcional;
- decisiones de producto o permisos;
- scripts SQL, seeds, migraciones o datos base;
- comandos de instalación, build, test o despliegue;
- bugs complejos, gotchas o deuda técnica descubierta;
- coordinación Mac/Windows o handoff entre agentes.

Si un agente empieza a trabajar en Windows, debe leer este archivo ANTES de tocar código.

## Reglas irrompibles de migración ERP

- Todo menú nuevo, botón nuevo o acción nueva DEBE tener permisos administrables
  en el sistema nuevo (`app_menus`, `app_actions`, permisos de rol y validación
  backend). Solo se omite si el usuario lo indica explícitamente.
- Ocultar botones en frontend NO alcanza: cada endpoint que ejecute una acción
  debe validar el permiso correspondiente en backend.
- Para cada módulo legacy a migrar, si el usuario no indicó las fuentes, pedir
  primero controlador, modelo y vistas antes de implementar. No asumir rutas ni
  flujos desde nombres de menú.
- Las reglas de permisos son parte del alcance base de migración de cada módulo,
  no un follow-up opcional.
- Cada módulo migrado debe incluir sus SQL necesarios (`app_menus`, `app_actions`,
  permisos/datos base, etc.) y esos SQL deben agregarse al comando de aplicación
  de seeds correspondiente para que, después del deploy en VM, las novedades de
  base de datos puedan aplicarse de forma segura e idempotente.
- `scripts/deploy-vm-remote.sh` aplica los seeds de los seis presupuestos con
  `npm run db:apply-media-budget-seeds -- --budget-modules-only` (SQL 012–014 y
  017–021), antes de los seeds de Impresos 022–025. El runner multimedia conserva
  su comportamiento completo por defecto (012–021); la opción omite 015/016,
  que corresponden a Órdenes de gastos y sus reportes y requieren una decisión
  de despliegue aparte. El SQL 018 crea una tabla: MariaDB/MySQL puede confirmar
  implícitamente la transacción al ejecutar DDL, por lo que el lote no garantiza
  rollback atómico si un SQL posterior falla.

## Flujo multi-equipo

- El código se sincroniza con Git: `commit` + `push` antes de cambiar de equipo,
  `pull --rebase` al empezar en el otro equipo.
- No confiar en `git stash` para pasar trabajo entre máquinas: el stash es local.
- No confiar en cambios sin commit: quedan atrapados en esa máquina.
- Los `.env` no se commitean. Cada equipo debe tener su `.env` local.
- Engram puede tener memorias bajo nombres distintos (`Sonoffice` y `sonoffice`),
  por eso este archivo es la fuente versionada de contexto operativo.

## Estado actual del repo

### Impresos (módulo 9) — etapa parcial T5

Listado, filtros y cabecera en `/medios/presupuestos/impreso/listar` y `/budgets/impresos`. El número del presupuesto en la tabla abre su formulario de edición, igual que en Avisos.
La búsqueda automática (350 ms) y los estados presentes en `impresos` reinician la página.
El servidor aplica ambos filtros antes del conteo y la paginación. El listado es global;
el menú contextual solo ofrece edición si el rol, el equipo y el presupuesto lo permiten.
En Valores se pueden modificar descuento, IVA y SPA. El IVA sobre SPA es de solo lectura:
el alta usa la configuración y la edición conserva la tasa histórica bajo bloqueo.
Si se envía una tasa distinta, el servidor responde «El IVA sobre SPA es de solo lectura.»
Aplicar manualmente `docs/sql/022_seed_impreso_budget_actions.sql` después de 012 y 018.
Administrar el menú Impreso > Listar y `impresos-budgets.create` / `edit` en Roles/Permisos.
El alcance `impresos` separa el cliente con SPA especial del cliente restringido por equipo.
El alta bloquea el consecutivo `presupuesto` y crea la orden. La edición exige estado activo
sin impresiones y recalcula desde `det_impresos`; el cambio de proveedor se bloquea con OC.
Aplicar manualmente `docs/sql/023_seed_impreso_budget_detail_actions.sql` después de 022.
En edición se requieren `edit` y `detail-list`; habilitar por rol `detail-add`, `detail-edit`,
`detail-delete`, `cost-search`, `cost-assign` (requiere consulta) y `cost-reverse` según corresponda.
Los detalles se guardan por separado, sin reemplazar cambios pendientes de la cabecera. «Agregar desde orden de costo» desplaza suavemente hasta un panel con búsqueda de OC, formulario de detalle de Impresos y tabla de líneas disponibles con monto editable y acción Agregar. Cada asignación valida los campos obligatorios de Pieza, Concepto, Cantidad, Tintas, Unidad y Valor antes de persistir; sus etiquetas muestran asterisco rojo. Conserva los demás campos del formulario y usa la descripción bloqueada de la línea OC como Observación. La búsqueda y asignación excluyen/rechazan vínculos activos de otros módulos y conservan saldo y permisos.
Desde la lista, los presupuestos no editables también abren en modo «Ver»: cabecera y detalles visibles, controles y acciones de escritura deshabilitados/ocultos. El API conserva validación de alcance y requiere `view-anule` para presupuestos anulados; toda escritura sigue limitada a presupuestos editables.
La asignación usa el importe elegido, no la cantidad por precio unitario. Solo se pueden
asignar y revertir órdenes actuales de `sys_orden_costos`. Hasta `oc_old` inclusive,
`ord_costos` y `det_ordcostos` son de solo consulta. La validación del límite de
crédito no forma parte de esta migración y queda pendiente de revisión futura.
Aplicar manualmente `docs/sql/024_seed_impreso_budget_operations.sql` después de 023 y asignar por rol:

| Acción | Efecto |
|---|---|
| `add-order` | Actualiza la referencia del cliente sin asignar costos. |
| `anule` | Sin OC, consume `anulacion_ppto` y desvincula la preorden si corresponde. |
| `anule` + `anule-with-cost` | Con OC, exige motivo y revierte los cargos propios sin consumir consecutivo de anulación. |
| `view-anule` | Consulta fecha, consecutivo y observación. |
| `duplicate` | Copia sin vínculos de costo y sin validar el límite de crédito. |
| `replace` | En estado 47, transfiere vínculos actuales sin volver a cobrar. |

La API comprueba los vínculos bajo bloqueo. Las OC históricas no se transfieren ni se revierten.
Agregar y editar detalles validan que el cliente siga activo, pero no calculan ni
rechazan por saldo o límite de crédito.
Pruebas: `node --test tests/impresos/*.test.cjs`. T5 agrega impresión, impresión de orden sin SPA/IVA SPA, contadores legacy y soportes descargables con lista Helpdesk para cargas nuevas. Como en los demás presupuestos, CRUD de detalles usa «Editar», operaciones de costo usan «Add Orden» y consulta/carga/descarga usan «Soporte»; las acciones secundarias no aparecen como permisos separados. `scripts/deploy-vm-remote.sh` ejecuta `npm run db:apply-impresos-budget-seeds` antes de reiniciar la API; el comando aplica 022–025 en orden, dentro de una transacción y detiene el despliegue ante error. Para aplicación manual: `npm run db:apply-impresos-budget-seeds`. Pendiente verificación con roles y almacenamiento reales; las cargas usan `EXTERNAL_PRODUCTION_SUPPORT_DIR` y conservan accesibles los archivos históricos.

### 2026-12-14 — Cambio de proveedor con detalle asociado a OC

Los módulos migrados Avisos (módulo 1), Clasificados (módulo 2), Revista
(módulo 3) y Producción Externa (su constante de módulo configurable) rechazan
transaccionalmente el cambio de proveedor cuando existe cualquier asociación del
presupuesto en `sys_oc_ppto`. La respuesta exacta es: `No es posible cambiar el
proveedor porque el presupuesto tiene un detalle asociado a una orden de costo.`
La validación se ejecuta dentro de la misma transacción antes de actualizar la
cabecera y la orden; sin asociación se conservan las actualizaciones existentes.
Producción Interna no participa porque no tiene proveedor editable.

### 2026-12-29 — Verificación de seeds de Impresos en base nueva

El runner de Impresos acepta que no existan acciones secundarias redundantes en
una base nueva, pero rechaza cualquiera de ellas si está activa. Mantiene la
validación de las 11 acciones principales y solo confirma la transacción cuando
las validaciones pasan.

### 2026-12-29 — Faltante de órdenes finalizadas en reporte general

En el reporte general de órdenes de costo, «Faltante» se informa como 0 cuando
el estado de la orden es 8 (finalizada), tanto para registros actuales como
legacy. Para los demás estados se conserva el cálculo/valor existente.

### 2026-12-29 — Recarga al cambiar entre Producción Interna y Externa

La lista compartida de presupuestos recarga sus datos cuando cambia de ruta entre
Producción Interna y Producción Externa. Cada ruta mantiene su endpoint y su tabla
propios (`presup_prodi` para interna y `presup_prode` para externa).

### 2026-12-28 — Campos requeridos al asociar una OC

La asociación desde OC conserva campos y defaults propios de cada módulo. Los
modales buscan primero la OC, permiten
seleccionar un detalle disponible y luego muestran el formulario completo de
detalle, con asteriscos rojos en campos requeridos y feedback de validación
dentro del modal. Avisos conserva fechas/descripción en la persistencia; calcula
por columnas y centímetros o por tarifa directa con tamaño, y mantiene el monto
asignado en `valor_asignado_oc`. Clasificados conserva controles opcionales de
logos, detalle y fechas, además de valor/total calculados. Revista incluye Tipo,
Fecha Inserción con selector múltiple, Detalle y Valor/Total calculados; su
payload conserva estos campos mientras mantiene el monto asignado como total OC.
En el modal OC, Fecha Inserción y Detalle ocupan todo el ancho del formulario,
igual que en el alta manual.
Impresos presenta búsqueda, selección del detalle OC y luego el formulario normal
completo dentro de un modal, como Avisos, Clasificados y Revista. «Agregar
detalle» valida y ejecuta la asociación directamente; no requiere una segunda
confirmación. El modal se cierra después de una asignación exitosa.
«Agregar orden» desde el listado precarga `imp_numorden` y permite guardar el
valor tal como se escribió, incluido dejarlo vacío, igual que el flujo legacy.
El campo del diálogo usa la misma altura, borde, radio, tipografía y ancho de
los controles de formulario migrados.
El imprimible de Impresos conserva su información propia, pero comparte la
estructura visual de encabezado empresarial, metadatos, observaciones, totales,
nota y firmas de los demás presupuestos; solo la presentación de los campos del
detalle se adapta a Impresos. Las acciones «Imprimir» e «Imprimir orden» abren
el imprimible en una pestaña nueva fuera de `AppShell`, sin navegación ni menús
de la aplicación, y disparan la impresión automáticamente. El encabezado de
Impresos replica el de Avisos; valores largos se permiten en dos líneas y se
truncan con puntos suspensivos. El número del presupuesto se toma de `data.id`
del documento imprimible, no de `header.id`; el título de presupuesto usa 18px.
La pantalla de Soporte de Pauta de Impresos usa el mismo diseño de dos tarjetas,
estado vacío, tabla de archivos, validación de carga y acciones accesibles que
Avisos y Clasificados.
Los detalles vinculados a OC muestran un icono de reversión, siguiendo el patrón
de Impresos, solo cuando el presupuesto es editable. Su etiqueta accesible dice
«Revertir OC»; la confirmación aclara que se elimina el detalle y se libera el
valor cobrado. La acción usa los endpoints de eliminación existentes,
que revierten el vínculo/cargo con las validaciones de permiso y transacción ya
implementadas. La tarjeta de detalles y Observaciones ocupan el ancho disponible
en los tres formularios; Información general y Valores conservan su distribución
de escritorio, con apilamiento responsive. En Clasificados y Revista, «Agregar
desde orden de costo» está en la cabecera junto a las demás acciones, igual que
en Avisos. Después de agregar correctamente un detalle desde OC, el modal se
cierra automáticamente y el feedback positivo queda visible en el formulario.
Los tres módulos conservan
validaciones de saldo, pertenencia y vínculo. Pruebas
enfocadas: `tests/avisos/cost-order.test.cjs`,
`tests/clasificados/cost-order-details.test.cjs` y
`tests/revista/oc-required-fields.test.cjs`; suite Node actual 99/99 y API/Web
typecheck pasan. El verificador independiente marcó S1 como no cumplida porque
no hay fixture/comando autorizado para probar con DB real saldo, ownership y
rollback; el código y las pruebas deterministas no demuestran esa ejecución. Se
requiere decidir entre proporcionar/autorizar un fixture aislado o aceptar la
evidencia de código y pruebas sin prueba DB. Errores de OC incompatible/no disponible se traducen a
mensajes claros en español, sin exponer códigos internos.

### 2026-12-14 — Línea gráfica de impresión Revista

La vista imprimible migrada de Revista usa el mismo shell visual que Avisos y
Clasificados: encabezado con empresa, metadatos compactos, tabla, observaciones,
totales, nota y firmas. La tabla conserva el orden legacy: `MEDIO`, `TAMAÑO`,
`TITULO`, `FECHA PUBLICACIÓN`, `PÁGINA`, `TINTAS`, `No. AVISOS`, `TARIFA`,
`UNITARIO` y `TOTAL`. El texto `DETALLE` aparece en una fila independiente.
La impresión de una orden excluye SPA e IVA SPA del total, igual que la vista
legacy. El API expone `medioName` y `tintaName` mediante joins de catálogo.
Para evitar páginas adicionales con pocos items, la impresión compacta las
filas y permite que observaciones y totales fluyan después de la tabla; la
restricción de no dividir queda reservada a filas de items y firmas.
La página está configurada en A4 vertical como legacy, y las firmas pueden
fluir dentro de la primera hoja cuando existe espacio suficiente.
Avisos y Clasificados conservan ahora la misma orientación vertical y reglas de
compactación de impresión para no desperdiciar espacio con pocos items.

### 2026-11-30 — Corrección financiera y catálogos de Clasificados

Clasificados expone `GET /budgets/clasificados/defaults` y resuelve IVA, SPA e
IVA SPA mediante `FinancialTaxParametersService` con el alcance configurable
`avisos`, que consulta `sys_parameter_scoped` y `sys_parameter` siguiendo el
patrón existente de Avisos. La pantalla de creación carga esos valores al
abrirse y la edición conserva los valores persistidos. El catálogo de servicios
usa el filtro legacy `id_categoria = 2`; los contratos se filtran por cliente,
`parte = 'CLIENTE'`, `old = 0` e `id_estado = 1`, y la UI muestra `No Aplica`
con valor `0`.

Rama local actual al crear este archivo: `main`.

Últimos commits relevantes antes de este handoff:

- `84c01f0 feat(cost-orders): support budget lines during order creation`
- `222258d feat(reports): add cost order export reports`
- `ee62c42 docs(erp): estimate legacy module migration scope`
- `cc774b5 feat(system-users): confirm password reset with shared dialog`
- `70761f3 feat(cost-orders): complete lifecycle actions and compensation`

### 2026-11-18 — Migración de Presupuesto Revista tipo 3

Se inició la migración de Revista sobre la rama `feature/avisos-presupuestos`,
preservando cambios locales preexistentes de Avisos y Clasificados. La auditoría
read-only confirmó `presup_revis`/`det_revis`, `ordenes.tpo_doc = 'revista'`,
relaciones `sys_oc_ppto.modulo = 3` y ausencia de triggers en las tablas auditadas.
La implementación nueva agrega API NestJS, páginas React, rutas y cliente API.
El seed `021_seed_revista_budget_actions.sql` fue aplicado y validado de forma
idempotente en la base local `bd_medios`; aún debe aplicarse en cada VM destino.

La impresión de orden excluye SPA/IVA SPA y actualiza los contadores legacy.
Billing, OP, cargos e incentivos tienen ramas específicas de tipo 3. El smoke
mutante contra datos reales y roles no-root sigue pendiente; no se debe marcar
Revista como Migrado funcional hasta completar esa evidencia.
La revisión independiente corrigió y revalidó el remapeo de relaciones OC al
reemplazar, el IVA de la orden y los defaults financieros propios de Revista.
La revisión nativa high-risk quedó pendiente porque el runtime rechazó la
selección JSON de archivos no rastreados; no se creó autoridad ni recibo.
2026-12-10: el listado de Revista normaliza fechas SQL/ISO antes de mostrarlas,
evitando `Invalid Date` cuando la API entrega fecha con hora o zona horaria.
La pantalla de Roles/Permisos también reconoce el módulo técnico
`revista-budgets` como “Presupuesto Revista”; las acciones solo aparecen después
de que existan en `app_actions` mediante el seed 021.
El formulario de Revista ahora replica el flujo de Clasificados: la cabecera se
crea primero, luego aparece `Agregar detalle`, el detalle se captura en un modal
específico y la sección de órdenes de costo permite consultar y asociar valores
disponibles con validación visible.
En alta nueva, Revista carga IVA, SPA e IVA SPA inmediatamente desde
`GET /budgets/revista/defaults`, igual que Clasificados; no espera a que se
seleccionen cliente o servicio y no hardcodea porcentajes.
El catálogo de servicios Revista usa `sys_tipo_servicio.id_categoria = 3`,
porque el legacy llama `CargarTipoServicio(3)`. Contrato de Consumo muestra
siempre la opción legacy `0 = No Aplica` y agrega contratos activos filtrados
por cliente.
La cabecera Revista no muestra ni envía fechas de facturación ni el campo
`cargado`: esos campos no existen en `V_Form_New.php`/`V_Form_Update.php` como
datos editables de esta cabecera.
El `INSERT` de creación de Revista debe mantener 24 expresiones para las 24
columnas de `presup_revis`; incluye 16 parámetros variables después de los
valores fijos de fecha/estado y cuatro valores iniciales de cálculo/estado.
Después de crear una cabecera Revista, la navegación al modo edición conserva
un mensaje de éxito mediante el estado de React Router; el formulario lo
muestra y limpia el estado para no repetir el aviso al refrescar.
El modal de detalle Revista replica los controles de `V_Form_New.php` y
`V_Form_Update.php`: Unidad, Tinta y Tipo son selectores; Tinta consulta
`cat_tintas` y Unidad/Tipo conservan los catálogos legacy. Fecha Inserción usa
un selector multidía y solo se cierra con `Terminar selección`, no al elegir
cada fecha ni al pulsar fuera del modal.
En el detalle Revista, `Valor` y `Total` usan la misma fórmula legacy:
`tarifa * número de avisos`; ambos muestran ese resultado.
El resumen de Revista calcula y expone `totalDescuento`, `baseDescuento`,
`totalIva`, `totalSpa` y `totalIvaSpa` desde el servicio API, usando la fórmula
legacy antes de que el frontend renderice los valores.
La consulta de detalles de OC Revista valida el presupuesto por el `:id` de la
ruta y luego valida la OC por cliente, proveedor, estado, tipo externo,
módulo Revista e IVA. Sus errores distinguen presupuesto inexistente de OC
inexistente o no compatible.
Regla técnica para todos los repositorios: `DbService.execute()` ya devuelve el
arreglo de filas (`RowDataPacket[]`); no debe desestructurarse como
`const [rows] = await this.db.execute(...)`. En cambio,
`PoolConnection.execute()` dentro de `DbService.transaction()` sí devuelve la
tupla `[rows, fields]`. Confundir ambas APIs hace que `rows[0]` sea `undefined`
y puede producir falsos mensajes de `not-found`.
Cuando `tipo_ppto` de la OC pertenece a otro módulo, la API informa el tipo
registrado (`Avisos`, `Clasificados`, `Revista` o su código) en lugar de
reportar incorrectamente que falta el presupuesto.
Al agregar un detalle Revista desde una OC, el backend debe persistir también
`tinta_id` y `unidad`, porque `tinta_id` es obligatorio en `det_revis`. La
combinación legacy observada para estos detalles es Policromía (`tinta_id=3`)
y unidad `2`; omitirla produce `ER_NO_DEFAULT_FOR_FIELD`.
Un detalle Revista asociado a una OC no se puede editar, pero sí se puede
eliminar mientras el presupuesto esté editable. El backend resta el valor
asignado del detalle de la OC, recalcula `sys_orden_costos` y elimina la fila
de `sys_oc_ppto`; la interfaz debe mostrar el botón de eliminar aunque muestre
la leyenda de solo lectura. Si la OC estaba finalizada (`id_estado=8`) y al
eliminar vuelve a tener saldo, se reabre con el estado legacy `27`. Los errores
de eliminación no se convierten en respuestas exitosas.
El backend normaliza explícitamente todos los campos del detalle antes de
persistirlos, convirtiendo textos/números ausentes en `NULL` o valores seguros;
no envía `undefined` a mysql2.
La primera ejecución reveló que MariaDB no aceptaba el alias derivado sin nombres
explícitos de columna; se corrigió el seed y se confirmó el `COMMIT` exacto sin
duplicados.

Archivos principales:

- `apps/api/src/budgets/revista/`
- `apps/web/src/pages/RevistaBudget*.tsx`
- `apps/web/src/routes/AppRoutes.tsx`
- `apps/web/src/services/api.ts`
- `database/sql/021_seed_revista_budget_actions.sql`
- `docs/sql/021_seed_revista_budget_actions.sql`

## Trabajo pendiente incluido en el handoff inicial

El estado actual incluye cambios grandes relacionados principalmente con presupuestos
de producción externa y ajustes alrededor de órdenes de costo.

Áreas tocadas:

- Backend de presupuestos:
  - `apps/api/src/budgets/`
  - `apps/api/src/config/external-production-budget.config.ts`
  - `apps/api/src/financial-parameters/`
  - `apps/api/src/app.module.ts`
- Ajustes de órdenes de costo:
  - `apps/api/src/cost-orders/cost-orders.repository.ts`
  - `apps/api/src/cost-orders/cost-orders.service.ts`
  - `apps/api/src/cost-orders/cost-orders.types.ts`
  - `apps/web/src/pages/CostOrderForm.tsx`
  - `apps/web/src/pages/CostOrderPrint.tsx`
  - `apps/web/src/pages/CostOrdersList.tsx`
- Frontend de presupuestos de producción externa:
  - `apps/web/src/pages/ExternalProductionBudgets.tsx`
  - `apps/web/src/pages/ExternalProductionBudgetForm.tsx`
  - `apps/web/src/pages/ExternalProductionBudgetPrint.tsx`
  - `apps/web/src/pages/ExternalProductionBudgetSupport.tsx`
  - `apps/web/src/pages/BudgetPlaceholder.tsx`
  - `apps/web/src/components/ToastMessage.tsx`
  - `apps/web/src/routes/AppRoutes.tsx`
  - `apps/web/src/services/api.ts`
- Seed de menú:
  - `database/sql/012_seed_media_budgets_menu.sql`
- Documentación:
  - `README.md`
  - `docs/manual-administracion-vm.md`
  - `docs/manual-administracion-vm.pdf`

## Ajustes posteriores al handoff

- 2026-09-18: Usuarios del módulo de OC pidieron mejorar la captura de
  descripciones largas. Se cambió solo el campo `detalle` de líneas de órdenes
  de costo y de presupuestos de producción externa de `input` a `textarea`,
  conservando los iconos y tooltips existentes. El `textarea` debe iniciar con
  apariencia de input normal (`rows=1`) y permitir agrandarlo manualmente con el
  mouse si el usuario necesita más espacio.
  - `apps/web/src/pages/CostOrderForm.tsx`
  - `apps/web/src/pages/ExternalProductionBudgetForm.tsx`
- 2026-09-18: Mejora UX solicitada para selects con buscador: al escribir en el
  buscador, el usuario puede navegar resultados con flecha abajo/arriba,
  seleccionar con Enter y cerrar con Escape. El resultado resaltado hace scroll
  dentro de la lista. Aplica a los `SearchSelect` de OC y presupuestos externos.
  - `apps/web/src/pages/CostOrderForm.tsx`
  - `apps/web/src/pages/ExternalProductionBudgetForm.tsx`
- 2026-09-18: Ajuste de legibilidad en valores monetarios: se reemplazó la
  tipografía mono en valores por Inter/system con `font-variant-numeric:
  tabular-nums` para evitar que el `0` parezca `8`, conservando alineación de
  cifras. No aplica a IDs/códigos, solo valores visibles.
  - `apps/web/src/pages/CostOrderForm.tsx`
  - `apps/web/src/pages/ExternalProductionBudgetForm.tsx`
- 2026-09-18: Ajuste de cabecera en imprimible de OC: se retiraron `Tipo`,
  `Servicio`, `Producto`, `Copia`, `Estado` y `N° orden` de la cabecera compacta.
  El número de orden ya se muestra en el encabezado superior.
  - `apps/web/src/pages/CostOrderPrint.tsx`
- 2026-09-18: Ajuste de búsqueda en listados: el buscador de órdenes de costo
  ahora incluye el usuario creador (`sys_users.name`) y el buscador de
  presupuestos de producción externa incluye el usuario creador legacy
  (`usuarios.usr_nombre` + `usr_apellido`). También se actualizaron los
  placeholders para indicar búsqueda por usuario.
  - `apps/api/src/cost-orders/cost-orders.repository.ts`
  - `apps/api/src/budgets/external-production/external-production-budgets.repository.ts`
  - `apps/web/src/pages/CostOrdersList.tsx`
  - `apps/web/src/pages/ExternalProductionBudgets.tsx`
- 2026-09-18: Ajuste de creación solo cabecera: las órdenes de costo pueden
  crearse sin líneas de detalle ni detalle de presupuesto, siempre que la
  cabecera obligatoria esté completa. Presupuesto de producción externa ya
  guardaba cabecera por separado; se verificó que no exige detalles para crear.
  - `apps/api/src/cost-orders/cost-orders.service.ts`
  - `apps/web/src/pages/CostOrderForm.tsx`
- 2026-09-18: Corrección de edición de OC con borrados locales + agregado desde
  presupuesto: al asociar un detalle de presupuesto ya no se refresca toda la OC
  desde backend, porque eso revivía líneas manuales borradas en pantalla pero aún
  no guardadas. El backend devuelve el `idDetalle` creado y el frontend inserta
  esa línea en el estado local actual para preservar la transacción de edición.
  - `apps/api/src/cost-orders/cost-orders.repository.ts`
  - `apps/api/src/cost-orders/cost-orders.service.ts`
  - `apps/web/src/pages/CostOrderForm.tsx`
- 2026-09-18: Se revisó el flujo equivalente en presupuesto de producción
  externa. Borrar detalles ahí persiste inmediatamente, pero al agregar detalle
  desde OC se eliminó el `loadBudget(id)` para no pisar estado local de cabecera
  o detalles; el backend devuelve el detalle creado y el frontend lo agrega al
  estado actual. También se aplicó la fuente legible de valores (`Inter` +
  `tabular-nums`) a los valores monetarios de listados de OC y presupuestos.
  - `apps/api/src/budgets/external-production/external-production-budgets.repository.ts`
  - `apps/api/src/budgets/external-production/external-production-budgets.service.ts`
  - `apps/web/src/pages/ExternalProductionBudgetForm.tsx`
  - `apps/web/src/pages/CostOrdersList.tsx`
  - `apps/web/src/pages/ExternalProductionBudgets.tsx`
- 2026-09-18: Nombres sugeridos para guardar PDF desde imprimibles: el título del
  documento se ajusta antes de imprimir para que el navegador sugiera nombres de
  archivo legibles. OC usa `OC_<numero>_<proveedor>`; presupuesto externo usa
  `Produccion-Externa_<numero>_<cliente>`. Los nombres se sanitizan para quitar
  acentos y caracteres no seguros.
  - `apps/web/src/pages/CostOrderPrint.tsx`
  - `apps/web/src/pages/ExternalProductionBudgetPrint.tsx`
- 2026-09-19: El imprimible de OC muestra ambas observaciones en la sección
  Observación sin subtítulos internos: la observación de cabecera
  (`sys_orden_costos.observacion`) y la observación agregada desde el listado
  (`sys_orden_costos.obs_final`), una debajo de la otra cuando ambas existen.
  - `apps/api/src/cost-orders/cost-orders.repository.ts`
  - `apps/api/src/cost-orders/cost-orders.service.ts`
  - `apps/api/src/cost-orders/cost-orders.types.ts`
  - `apps/web/src/pages/CostOrderPrint.tsx`
- 2026-09-24: Presupuesto de producción externa ahora distingue impresión de
  presupuesto vs. `Imprimir Orden` con `?orden=1`. La orden reutiliza el
  imprimible migrado pero replica diferencias legacy: título `ORDEN DE EXTERNA`,
  copia desde `ordenes.num_impresiones`, observación/historial de orden, total sin
  SPA/IVA SPA, nota de facturación a Sonovista y firmas `Dpto de medios` /
  `Recibido Por`. El side effect de imprimir orden marca el presupuesto como
  impreso según regla legacy y además incrementa `ordenes.num_impresiones`. La UI
  de soporte de pauta no expone ni mantiene endpoint de eliminar adjuntos, igual
  que el legacy de soporte.
  - `apps/api/src/budgets/external-production/external-production-budgets.controller.ts`
  - `apps/api/src/budgets/external-production/external-production-budgets.service.ts`
  - `apps/api/src/budgets/external-production/external-production-budgets.repository.ts`
  - `apps/api/src/budgets/external-production/external-production-budgets.types.ts`
  - `apps/web/src/pages/ExternalProductionBudgetPrint.tsx`
  - `apps/web/src/pages/ExternalProductionBudgetSupport.tsx`
  - `apps/web/src/services/api.ts`
- 2026-09-25: Limpieza del submenu obsoleto `Órdenes` dentro de cada tipo de
  presupuesto. Ese submenu pertenecía a pre-órdenes legacy y ya no se crea en el
  seed; si existía, el seed elimina sus filas y permisos. Se removieron las rutas
  frontend placeholder `/medios/presupuestos/:tipo/ordenes` y la página/listado
  global de órdenes de Producción Externa. Se mantiene intacto el flujo válido de
  Producción Externa: acciones de fila `Imprimir Orden` / `Add Orden`, impresión
  con `?orden=1`, endpoint `POST /budgets/external-production/:id/order` y
  consulta por presupuesto `GET /budgets/external-production/:id/orders`.
  - `database/sql/012_seed_media_budgets_menu.sql`
  - `apps/web/src/routes/AppRoutes.tsx`
  - `apps/web/src/pages/BudgetPlaceholder.tsx`
  - `apps/web/src/services/api.ts`
  - `apps/api/src/budgets/external-production/external-production-budgets.controller.ts`
- 2026-09-25: Defensa runtime para bases que ya tenían aplicado el seed viejo:
  la API de menús filtra códigos `media.budgets.%.orders` en menús visibles,
  menús activos y administración de menús. Esto oculta filas stale aunque sigan en
  `app_menus`, sin afectar órdenes de costo ni las acciones válidas por
  presupuesto externo (`Imprimir Orden`, `Add Orden`, endpoint per-budget e
  impresión con `?orden=1`). La limpieza física de DB sigue recomendada.
  - `apps/api/src/menus/menus.repository.ts`
- 2026-09-25: Migración inicial de Presupuesto Producción Interna como módulo
  separado (`internal-production-budgets`, tipo 7). Usa `presup_prodi` /
  `det_prodi`, proveedor fijo `SONOVISTA` (`pvcl_id_prov = 0`), servicio de
  cabecera `cod_ser`, total sin SPA/IVA SPA y NO crea ni usa `ordenes`.
  Acciones administrables: `create`, `edit`, `print`, `support`, `duplicate`,
  `replace`, `anule`, `view-anule`; no existen `print-order` ni `add-order`.
  La asociación de detalle desde OC queda bajo permiso `edit`, exige OC tipo `I`
  y aplica incremento interno desde `sys_data_billing.porcentaje_interna` con
  mínimo/fallback 20%, pero reversa OC usando el valor real asignado.
  - `apps/api/src/budgets/internal-production/`
  - `apps/api/src/config/internal-production-budget.config.ts`
  - `database/sql/014_seed_internal_production_budget_actions.sql`
  - `apps/web/src/pages/InternalProductionBudget*.tsx`
  - `apps/web/src/pages/ExternalProductionBudget*.tsx`
  - `apps/web/src/services/api.ts`
- 2026-09-25: Producción Externa migró runtime de botones desde legacy
  `sys_roles_button/sys_button` hacia `app_actions` con módulo
  `external-production-budgets`, siguiendo el patrón de Órdenes de costo. El seed
  `013_seed_external_production_budget_actions.sql` registra acciones administrables
  (`create`, `edit`, `print`, `print-order`, `support`, `duplicate`, `replace`,
  `add-order`, `anule`, `view-anule`) sin asignarlas a roles; root mantiene acceso
  implícito por `PermissionsService`. El listado devuelve `moduleActions` para el
  botón “Nuevo presupuesto” y acciones de fila filtradas por permisos + reglas de
  estado. La pantalla de permisos de rol ahora renderiza menús recursivamente para
  administrar rutas profundas como `media > budgets > produccion-externa > list`.
  - `database/sql/013_seed_external_production_budget_actions.sql`
  - `apps/api/src/budgets/external-production/external-production-budgets.module.ts`
  - `apps/api/src/budgets/external-production/external-production-budgets.controller.ts`
  - `apps/api/src/budgets/external-production/external-production-budgets.service.ts`
  - `apps/api/src/budgets/external-production/external-production-budgets.repository.ts`
  - `apps/web/src/pages/ExternalProductionBudgets.tsx`
  - `apps/web/src/pages/RolePermissions.tsx`
- 2026-09-25: Estabilización de Presupuesto Producción Interna: el frontend
  reutiliza las pantallas de Producción Externa detectando la ruta interna, pero
  filtra defensivamente `print-order` y `add-order` para Interna, oculta SPA/IVA
  SPA y usa copy de solo lectura sin jerga de implementación. Al asociar detalle
  desde OC interna, la API devuelve `valor` con incremento interno y
  `valorAsignadoOc` con el valor real asignado, preservando reversas de OC por el
  valor real.
  - `apps/api/src/budgets/internal-production/internal-production-budgets.service.ts`
  - `apps/api/src/budgets/internal-production/internal-production-budgets.repository.ts`
  - `apps/web/src/pages/ExternalProductionBudgets.tsx`
  - `apps/web/src/pages/ExternalProductionBudgetForm.tsx`
  - `apps/web/src/pages/ExternalProductionBudgetSupport.tsx`
- 2026-09-25: Se agregó comando manual para aplicar en VM los seeds de menús y
  acciones de presupuestos sin acoplarlo al deploy: `npm run
  db:apply-media-budget-seeds`. Lee `.env` (`DB_HOST`, `DB_PORT`, `DB_NAME`,
  `DB_USER`, `DB_PASSWORD`), muestra destino/archivos, rechaza ejecución si faltan
  `DB_NAME` o `DB_USER`, ejecuta solo `012`, `013` y `014` en ese orden y reporta
  conteos de `app_menus`/`app_actions`. Para validar sin mutar DB: `node
  scripts/apply-media-budget-seeds.js --dry-run`.
  - `scripts/apply-media-budget-seeds.js`
  - `package.json`
- 2026-10-06: Producción Interna ahora también expone la acción de fila `Add Orden`
  en el listado cuando el rol tiene `internal-production-budgets.add-order` y el
  presupuesto está activo o impreso. El flujo reutiliza el modal compartido del
  listado, llama `POST /budgets/internal-production/:id/order`, valida el permiso
  en backend y actualiza `presup_prodi.psin_numorden`. No toca el flujo de
  asociación de detalles desde OC, que sigue siendo otro caso de uso. Para roles
  no-root, ejecutar el seed `014` y otorgar el permiso desde Roles/Permisos.
  - `apps/web/src/pages/ExternalProductionBudgets.tsx`
  - `apps/web/src/services/api.ts`
  - `apps/api/src/budgets/internal-production/internal-production-budgets.controller.ts`
  - `apps/api/src/budgets/internal-production/internal-production-budgets.service.ts`
  - `apps/api/src/budgets/internal-production/internal-production-budgets.repository.ts`
  - `apps/api/src/permissions/permissions.service.ts`
  - `database/sql/014_seed_internal_production_budget_actions.sql`
- 2026-10-06: Los formularios migrados de Producción Externa e Interna ahora
  recuperan el campo legacy `Contrato De Consumo`. En legacy era un select
  obligatorio con opción `0 = No Aplica`, filtrado por cliente desde
  `sys_contratos` (`contra_parte = cliente`, `parte = 'CLIENTE'`, `old = 0`,
  `id_estado = 1`) y persistido en `presup_prode.contrato` /
  `presup_prodi.contrato`. No se muestra en listados ni print legacy, por eso la
  migración solo lo agrega al formulario y a los catálogos API.
  - `apps/web/src/pages/ExternalProductionBudgetForm.tsx`
  - `apps/api/src/budgets/external-production/external-production-budgets.service.ts`
  - `apps/api/src/budgets/external-production/external-production-budgets.repository.ts`
  - `apps/api/src/budgets/internal-production/internal-production-budgets.service.ts`
  - `apps/api/src/budgets/internal-production/internal-production-budgets.repository.ts`
- 2026-10-06: En Producción Interna, `Departamento` y `Municipio` quedan
  opcionales para respetar legacy. En las vistas legacy internas esos campos solo
  se renderizan para roles TeamBTL o root; al guardar con `FormData`, si no se
  renderizan no viajan en el payload. La migración mantiene los selects visibles,
  pero ya no bloquea guardar si están vacíos y la API persiste `NULL` en
  `presup_prodi.cod_dpto` / `presup_prodi.id_ciudad` cuando se omiten. Producción
  Externa no se relajó por este cambio.
  - `apps/web/src/pages/ExternalProductionBudgetForm.tsx`
  - `apps/api/src/budgets/internal-production/internal-production-budgets.service.ts`
  - `apps/api/src/budgets/internal-production/internal-production-budgets.repository.ts`
- 2026-10-06: Se agregó el comando de proyecto `.opencode/commands/new-module.md`
  para guiar migraciones de nuevos módulos legacy. El comando obliga a leer
  `AGENTS.md` y este contexto, auditar legacy antes de implementar, identificar
  controlador/modelos/vistas/tablas/validaciones/permisos, planear backend,
  frontend, seeds y verificaciones, y documentar/memorizar el handoff.
  - `.opencode/commands/new-module.md`
- 2026-10-06: Se agregó el skill de proyecto `sonoffice-legacy-migration` para
  concentrar reglas reutilizables de migración: no inventar comportamiento,
  auditar legacy primero, no hardcodear valores de negocio, exigir permisos y
  seeds para menús/botones/acciones, validar permisos en backend, mantener diseño
  consistente y usar español neutro. `AGENTS.md` lo registra como obligatorio para
  migraciones o cambios funcionales de módulos.
  - `.opencode/skills/sonoffice-legacy-migration/SKILL.md`
  - `AGENTS.md`
- 2026-10-07: Migración inicial de Órdenes de gastos como módulo nuevo
  `expense-orders`. Replica el legacy `Managerbudget/O_Expense` para listado,
  cabecera, detalles, impresión, aprobación, anulación y recurrencia manual.
  `Expense/Report`, `executeRecurrencia` automático y aprobación masiva Excel
  quedan fuera del primer slice; se dejó permiso administrable `approve-bulk`
  reservado sin UI/endpoint. El IVA inicial se toma de `sys_data_billing.iva` y
  usa fallback documentado 19 solo si la fuente no devuelve valor válido. Los
  endpoints validan `app_actions` por módulo `expense-orders`; root tiene fallback
  implícito en `PermissionsService`. El seed `015` crea menú
  `media.expense-orders` / `media.expense-orders.list`, acciones `create`,
  `edit`, `print`, `approve`, `anule`, `recurrence`, `approve-bulk`, y visibilidad
  de menú para rol 33. El runner `npm run db:apply-media-budget-seeds` ahora
  incluye también este seed; se agregó alias `npm run db:apply-media-seeds`.
  - `apps/api/src/expense-orders/`
  - `apps/web/src/pages/ExpenseOrdersList.tsx`
  - `apps/web/src/pages/ExpenseOrderForm.tsx`
  - `apps/web/src/pages/ExpenseOrderPrint.tsx`
  - `apps/web/src/services/api.ts`
  - `apps/web/src/routes/AppRoutes.tsx`
  - `database/sql/015_seed_expense_orders_menu_actions.sql`
  - `scripts/apply-media-budget-seeds.js`
  - `package.json`
- 2026-10-07: Corrección quirúrgica de paridad legacy en el formulario de
  Órdenes de gastos. Las vistas legacy `V_Form_New.php` y `V_Form_Update.php`
  no muestran ni exigen `Servicio` ni `Cantidad`; el formulario migrado ahora
  solo muestra proveedor, observación, descuento/IVA/valores y detalles con
  descripción + valor. El payload ya no envía `idServicio`; los detalles viajan
  con `cantidad: 1` solo por compatibilidad interna. Backend permite crear con
  `ord_gastos.tpsv_id = NULL` y, al editar sin `idServicio`, preserva el
  `tpsv_id` existente para órdenes legacy.
  - `apps/web/src/pages/ExpenseOrderForm.tsx`
  - `apps/api/src/expense-orders/expense-orders.service.ts`
  - `apps/api/src/expense-orders/expense-orders.repository.ts`
- 2026-10-07: Corrección de blockers de Órdenes de gastos. La anulación replica
  `VS_Model::getConsecutivo('anulacion_og')`: usa `consecutivo + 1` como número
  del documento y persiste ese mismo valor en `sys_consecutivos`; si falta la
  fila retorna error de consecutivo y el valor actual `0` ahora produce `1`.
  También se bloquea anulación para estados `39` y `9999`. El acceso de lectura
  de `list`/`get` valida menú `media.expense-orders.list` / `media.expense-orders`
  con root implícito, y `requireAction` valida primero menú y luego acción para
  mutaciones, impresión y recurrencia. La impresión distingue permiso `print` para
  órdenes aprobadas y nuevo permiso administrable `print-preview` para preview de
  no aprobadas; el listado muestra `Imprimir` o `Vista previa` según `aprobada`, y
  `Vista previa` abre la misma vista imprimible sin disparar autoimpresión desde el
  listado. Se retiró la columna `Servicio` del listado y se dejó de exponer el
  endpoint/helper de servicios para órdenes de gastos.
  - `apps/api/src/expense-orders/`
  - `apps/api/src/permissions/permissions.service.ts`
  - `apps/web/src/pages/ExpenseOrdersList.tsx`
  - `apps/web/src/services/api.ts`
  - `database/sql/015_seed_expense_orders_menu_actions.sql`
- 2026-10-07: Se revirtió el intento de renombre técnico de Órdenes de gastos:
  rutas API, `module_code`, códigos de menú/acción, helpers del cliente, carpeta
  backend, páginas frontend y seed vuelven a `expense-orders`. Los textos visibles
  permanecen en español y las rutas frontend siguen usando `/medios/ordenes-gastos`;
  la acción técnica `print-preview` muestra el label
  visible `Vista previa`.
  - `apps/api/src/expense-orders/`
  - `apps/web/src/pages/ExpenseOrdersList.tsx`
  - `apps/web/src/pages/ExpenseOrderForm.tsx`
  - `apps/web/src/pages/ExpenseOrderPrint.tsx`
  - `database/sql/015_seed_expense_orders_menu_actions.sql`
  - `scripts/apply-media-budget-seeds.js`
- 2026-10-07: Seguimiento de Órdenes de gastos OG-007/008/009. La creación se
  ajustó para replicar mejor el legacy: al crear sin servicio el backend omite
  `ord_gastos.tpsv_id` y deja actuar el default de la tabla, como `V_Form_New.php`,
  y los detalles se insertan con `det_ordgasto.tpsrv_id = 0` para no depender del
  default implícito de MySQL no estricto. La reproducción local con INSERT rollback
  sigue bloqueada por infraestructura de DB: el trigger `inserOrdgasto` de
  `ord_gastos` tiene definer `adminop@%`, pero ese usuario no existe en la base
  local (`ER_NO_SUCH_USER`). La API ahora devuelve un mensaje específico para ese
  caso en lugar del genérico.
  - `apps/api/src/expense-orders/expense-orders.repository.ts`
  - `apps/api/src/expense-orders/expense-orders.service.ts`
- 2026-10-07: Imprimible de Órdenes de gastos alineado con el patrón visual de
  `CostOrderPrint`: toolbar, hoja, cabecera, filas compactas, secciones, tabla,
  totales, observación, nota y firmas. Mantiene autoimpresión y el título saneado
  `OG_<id>_<proveedor>` para sugerir nombre de PDF.
  Importante: las firmas de OG quedan en una sola línea de 3 columnas; no se
  deben compactar al patrón de 2 columnas de OC sin pedido explícito.
  - `apps/web/src/pages/ExpenseOrderPrint.tsx`
- 2026-10-08: Convención de UI para módulos migrados: mantener la misma línea
  visual del módulo hermano existente salvo pedido explícito del usuario. En OG,
  el paginador del listado debe seguir el footer de `CostOrdersList` (rango,
  botones con iconos y estilos de navegación), mientras que las firmas del
  imprimible conservan su estructura propia de 3 columnas.
  - `apps/web/src/pages/ExpenseOrdersList.tsx`
  - `apps/web/src/pages/ExpenseOrderPrint.tsx`
- 2026-10-08: El imprimible de OG replica la firma autorizada del legacy: usa
  la imagen corporativa estática `/firma.PNG` solo cuando `aprobada = 1`; cuando
  no está aprobada, el espacio sobre la línea queda vacío, sin texto alternativo.
  La imagen fuente se copia a `apps/web/public/firma.PNG` para no servir assets
  desde `Erp/` en runtime.
  - `apps/web/public/firma.PNG`
  - `apps/web/src/pages/ExpenseOrderPrint.tsx`
- 2026-10-07: Estados de Órdenes de gastos validados contra `cat_estados`. El
  repositorio nuevo usa `LEFT JOIN cat_estados e ON o.ordgas_estado = e.est_id`
  para listado/detalle y `findStatuses()` consulta `ord_gastos` + `cat_estados`;
  el legacy `M_Expense.php` usa la misma fuente en `GetPptoCompleteInfo()` y
  `GetOrder()`. No se agregó tabla/fuente alternativa de estados.
  - `apps/api/src/expense-orders/expense-orders.repository.ts`
  - `Erp/application/models/Managerbudget/O_Expense/M_Expense.php` (solo lectura)
  - `odd/tasks/ordenes-gastos.md`
- 2026-10-07: Se agregó reparación operativa idempotente para triggers de
  Órdenes de gastos con `DEFINER` inválido. El comando
  `npm run db:repair-expense-order-triggers` lee `.env`, revisa triggers de
  `ord_gastos`/`det_ordgasto` en `information_schema.TRIGGERS`, valida el
  `DEFINER` contra `mysql.user` y solo recrea los triggers cuyo usuario no
  existe, sin `DEFINER` explícito para que queden bajo el usuario conectado.
  No ejecuta DDL dentro de transacciones y soporta `-- --dry-run`. En la base
  local `bd_medios` se ejecutó la reparación real: `inserOrdgasto` pasó de
  `adminop@%` inexistente a `root@localhost`; un dry-run posterior confirmó
  idempotencia sin cambios pendientes.
  - `scripts/repair-expense-order-triggers.js`
  - `package.json`
  - `odd/tasks/ordenes-gastos.md`
- 2026-10-07: Órdenes de gastos aprobadas o impresas quedan solo lectura en la
  migración nueva. El número de orden sigue abriendo el formulario para verla,
  pero `edit` no se expone si `aprobada = 1` o `num_impresiones <> -1`, el
  detalle devuelve `editable: false` y `PUT /expense-orders/:id` rechaza cambios
  con `Solo se pueden editar órdenes activas sin aprobar ni imprimir`.
  - `apps/api/src/expense-orders/expense-orders.service.ts`
  - `apps/api/src/expense-orders/expense-orders.repository.ts`
  - `odd/tasks/ordenes-gastos.md`
- 2026-10-07: Submenu legacy `Aprobar orden` migrado para Órdenes de gastos.
  La ruta nueva `/medios/ordenes-gastos/aprobacion-masiva` carga un Excel
  `.xls/.xlsx` en el campo `files` y llama `POST /expense-orders/approve-bulk`.
  El backend valida menú y acción `expense-orders.approve-bulk`, lee la primera
  hoja desde fila 2 hasta la primera columna `A` vacía, toma columna `B` como
  `ordgas_id` y solo aprueba filas con columna `O` exactamente `OK` luego de
  `trim`. La actualización mantiene el efecto legacy (`ord_gastos.aprobada = 1`)
  pero omite órdenes anuladas para quedar consistente con la aprobación individual
  migrada. La respuesta informa parseadas, aprobadas y omitidas. El seed `015`
  agrega el submenu visible `Aprobar orden` bajo `media.expense-orders` y lo
  incluye en la visibilidad de rol 33 siguiendo el patrón del módulo.
  - `apps/api/src/expense-orders/expense-orders.controller.ts`
  - `apps/api/src/expense-orders/expense-orders.service.ts`
  - `apps/api/src/expense-orders/expense-orders.repository.ts`
  - `apps/api/src/expense-orders/expense-orders.types.ts`
  - `apps/web/src/pages/ExpenseOrderApproveBulk.tsx`
  - `apps/web/src/routes/AppRoutes.tsx`
  - `apps/web/src/services/api.ts`
  - `database/sql/015_seed_expense_orders_menu_actions.sql`
  - `apps/api/package.json`
  - `package-lock.json`
  - `odd/tasks/ordenes-gastos.md`
- 2026-10-07: Reporte legacy `Expense/Report` migrado como
  `Reportes > Órdenes de gasto > General` (OG-013). Backend agrega
  `GET /reports/expense-orders/options` y `GET /reports/expense-orders/export`
  con validación de menú `reports.expense-orders.general` / `reports.expense-orders`;
  root mantiene acceso implícito por `PermissionsService`. El CSV usa BOM y `;`,
  nombre `reporte-ordenes-gasto-{fechaIni}_a_{fechaFin}.csv`, filtros fecha
  obligatoria + proveedor opcional, sin filtro cliente, y columnas legacy exactas;
  `Descuento` e `IVA` se exportan con sufijo ` %`, como el XLS legacy.
  Diferencia deliberada frente al SQL legacy: `sys_tipo_servicio` se une con
  `LEFT JOIN` para no perder OG migradas sin servicio. El seed `016` agrega
  `reports.expense-orders` y `reports.expense-orders.general` con visibilidad
  rol 33; el runner `npm run db:apply-media-seeds` lo incluye junto a los seeds
  de medios/módulos ya existentes y ahora reporta conteos de menús `reports.*`,
  pero el seed `016` no se ejecutó automáticamente durante esta implementación.
  - `apps/api/src/reports/`
  - `apps/web/src/pages/ExpenseOrdersReport.tsx`
  - `apps/web/src/services/api.ts`
  - `apps/web/src/routes/AppRoutes.tsx`
  - `database/sql/016_seed_reports_expense_orders_menu.sql`
  - `scripts/apply-media-budget-seeds.js`
  - `odd/tasks/ordenes-gastos.md`
- 2026-10-07: Seed de reportes de Órdenes de gasto aplicado localmente con
  `npm run db:apply-media-seeds`. La salida confirmó `reports.expense-orders: 1`
  y `reports.expense-orders.general: 1`, además de mantener
  `reports.cost-orders.general` y `reports.cost-orders.compensation`. Root sigue
  con acceso implícito; para roles no-root se usa la visibilidad creada por el
  seed y la administración normal de permisos.
  - `database/sql/016_seed_reports_expense_orders_menu.sql`
  - `scripts/apply-media-budget-seeds.js`

## Auditoría previa al commit

Se hizo una revisión fresca antes del commit inicial de handoff.

Resultado:

- No se detectaron secretos en los cambios pendientes.
- `git diff --check` estaba limpio.
- Se detectó que `.env` local contiene una API key real, pero `.env` NO estaba
  pendiente para commit.
- La auditoría marcó como riesgo que `docs/manual-administracion-vm.md` y
  `docs/manual-administracion-vm.pdf` parecen un work unit distinto del módulo de
  presupuestos. El usuario pidió subir todo igualmente para preparar Windows.

## Convenciones de trabajo para agentes

Antes de empezar:

1. Ejecutar `git status`.
2. Ejecutar `git pull --rebase` si no hay cambios locales.
3. Leer este archivo completo.
4. Revisar últimos commits con `git log --oneline -10`.

Durante el trabajo:

- Mantener commits por unidad funcional, no por tipo de archivo.
- Incluir tests/docs con el cambio que verifican o explican.
- Si se toca un módulo diferente desde Windows, documentar acá qué módulo quedó
  reservado para Windows para evitar pisadas.

Antes de cerrar o cambiar de máquina:

1. Actualizar este archivo si hubo cambios importantes.
2. Ejecutar verificaciones disponibles razonables.
3. `git add` + `git commit` + `git push`.
4. Dejar una nota breve en este archivo si queda trabajo incompleto.


Primer prompt recomendado al agente de Windows:

> Leé `docs/ai-context.md`, revisá `git status` y `git log --oneline -10`, y antes
> de tocar código explicame qué entendiste del estado actual del proyecto.

## Validación final de Producción Interna y Externa — 2026-10-28

La auditoría previa y la revisión de correcciones dejan ambos módulos en estado
**En verificación**, no como *Migrado funcional*: existe cobertura amplia de
backend, frontend, impresión, soportes, duplicar, reemplazar, anular, asociación
con órdenes de costo y permisos, pero no existe todavía evidencia de smoke/E2E
contra una base real ni una matriz completa de paridad ejecutada.

### Decisión funcional aprobada: incentivos en Producción Interna

Producción Interna **no maneja incentivos** en el flujo nuevo. La agencia presta
internamente el servicio y no existe proveedor externo. Es una exclusión funcional
aprobada, no una afirmación de paridad literal con todos los consumidores legacy:
`M_Incentives::GetPpto('7')` y la lógica genérica de `C_Ppto::AddDetail` todavía
contemplan el tipo 7 en legacy, aunque la vista interna no muestra controles.
La migración fuerza incentivo a cero, no expone controles ni imprime esa columna,
y no debe prometer paridad con liquidaciones/reportes legacy de incentivos hasta
revisar esos consumidores.

### Correcciones aplicadas sin tocar `Erp/`

- Los catálogos, defaults, estados e incentivos de ambos módulos ahora validan
  acceso al menú en backend.
- El endpoint interno de incentivos permanece únicamente como respuesta vacía
  compatible con la pantalla compartida y valida permiso; no representa soporte
  funcional de incentivos.
- Reemplazar un presupuesto interno conserva `sys_oc_ppto` con los nuevos
  detalles, como el consumidor legacy `updateRelation`; duplicar ya no copia
  valores/asociaciones de órdenes de costo que no se transfieren.

### Pendientes que requieren API/DB real

- Aplicar de forma aprobada los seeds `012`, `013` y `014` en cada entorno y
  comprobar permisos con un rol no-root; el dry-run no confirma la base.
- Ejecutar smoke funcional de alta/edición, estados e impresión. `Add Orden`
  externo debe crear/consultar `ordenes`; Interna solo actualiza
  `presup_prodi.psin_numorden` y no crea `ordenes`.
- Probar asociación, borrado, anulación y reemplazo de OC, incluyendo reversa de
  `total_cobrado`, `sys_oc_ppto`, `valor_asignado_oc`, `ordcos_id` y estados.
- Confirmar duplicar/reemplazar, soportes y contenido de impresión contra legacy.
  No se inventa resultado sin esa ejecución.

## Migración de Presupuesto Clasificados tipo 2 — 2026-11-18

Se auditó y se implementó el submódulo legacy `Clasificado` sobre las tablas
`presup_clasificados`, `det_clasi`, `pre_orden_clasificado`, `ordenes`,
`sys_oc_ppto`, `sys_historial_orden` y `sys_adjunto_ppto`. La API nueva valida
menú y acciones mediante `app_actions`, conserva `sys_oc_ppto.modulo = 2`,
remapea relaciones al reemplazar detalles, persiste `pscf_numorden` y crea la
fila de `ordenes` al imprimir una orden cuando no existe. La UI agrega listado,
formulario, impresión, orden y soportes siguiendo la línea visual de Avisos y
Producción. El seed `020_seed_clasificado_budget_actions.sql` registra las diez
acciones administrables sin asignarlas automáticamente a roles; el runner las
incluye para aplicación manual.

La verificación estática y los typechecks API/Web pasan. La evaluación nativa
clasificó el candidato como high risk, pero su revisión no avanzó porque el
runtime rechazó la selección JSON de archivos no rastreados; no se creó autoridad
ni aprobación de review. Queda pendiente smoke mutante aislado con datos reales y aplicación aprobada del seed para comprobar
roles no-root, cálculos, impresión, soportes y reversas OC en una base operativa.
No se modificó `Erp/`.
- `apps/api/src/budgets/clasificados/`
- `apps/web/src/pages/ClassifiedBudget*.tsx`
- `apps/web/src/routes/AppRoutes.tsx`
- `apps/web/src/services/api.ts`
- `database/sql/020_seed_clasificado_budget_actions.sql`
- `scripts/apply-media-budget-seeds.js`
- `odd/tasks/presupuesto-clasificados.md`

### 2026-11-30 — Modal de detalle de Clasificados

El formulario de Clasificados ahora sigue el flujo visible de Avisos: el detalle
completo se captura en un modal reutilizable para agregar o actualizar, mientras la
vista principal conserva únicamente el resumen. Cabecera, detalle, eliminación y
asociación de OC muestran estados de operación y mensajes visibles; la validación
del valor asignado a OC ya no falla en silencio. Se conservaron contratos,
payloads, cálculos, permisos y backend.

El 2026-11-19 se aplicó únicamente el seed `020` en `bd_medios`: las diez
acciones `clasificados-budgets.*` y los menús singulares de Clasificados quedaron
activos. Se corrigió la constante de menús del backend y se agregó la etiqueta
`Presupuesto Clasificados` en `RolePermissions`. El formulario ahora sigue la
estructura de Avisos, incluye los campos legacy del detalle, selector multidía,
publicaciones derivadas y valores calculados readonly. Los permisos de ejecución
no se asignan automáticamente a roles; deben otorgarse desde Roles/Permisos.

El 2026-11-30 se corrigió la creación de Clasificados: el `INSERT` de
`presup_clasificados` tenía un valor parametrizado faltante frente a sus 24
columnas y producía `ER_WRONG_VALUE_COUNT_ON_ROW`. El SQL quedó balanceado con
24 columnas y 24 valores; `npm run typecheck` de API pasa.

La creación también transporta el mensaje de éxito mediante `location.state` al
redirigir a edición y lo muestra en la pantalla destino, replicando el patrón de
Avisos y evitando perder el feedback después de guardar.

El detalle de Clasificados usa el mismo selector multidía de Avisos para días
de publicación: conserva fechas ISO separadas por comas, deriva `publica` de
la cantidad seleccionada y mantiene `numAvisos` independiente. El modal
conserva su estructura visual y ordena los campos según legacy.

La tabla de detalles muestra `Detalle` (`row.detalle`) en lugar de `Título`,
evitando desplegar títulos largos en el listado y siguiendo la presentación
legacy.

También se retiró del formulario la tarjeta lateral redundante `Estado`; el
estado continúa disponible donde corresponde sin duplicar información visual.

La consulta de detalles desde una orden de costo ahora devuelve mensajes de
validación legibles en lugar de códigos internos como `not-found`. Valida
existencia, estado disponible, cliente, proveedor, tipo externo, tipo de
presupuesto e IVA, siguiendo `C_Ppto::searchOrdCosto` del legacy.

La OC `43050` fue verificada como externa con `tipo_ppto = NULL`; coincide con
el presupuesto Clasificados `373981` en cliente, proveedor e IVA y debe pasar
la validación legacy. La consulta nueva de Clasificados también fue alineada
con Avisos para retornar únicamente las filas de detalles, no el tuple completo
de MySQL.

El wrapper HTTP del frontend usa `cache: 'no-store'` por defecto. Esto evita
que Vite/navegador reutilice respuestas `304 Not Modified` antiguas en consultas
de API, especialmente al consultar detalles de órdenes de costo.

El flujo real de asociación de OC de Clasificados fue validado con presupuesto
`373981` y OC `43050`. `costDetails` usa transacción MySQL igual que Avisos para
recibir correctamente `[rows, fields]`; `addCost` informa el campo obligatorio
`dclasi_negrilla=0`. La asociación quedó persistida en `sys_oc_ppto` con módulo
`2`, detalle OC `21110`, detalle Clasificados `207834` y valor `199026`.

Al eliminar un detalle de una orden de costo que ya tiene asociaciones en
`sys_oc_ppto`, la asociación se elimina pero el detalle del presupuesto no se
borra. El repositorio de órdenes recalcula `valor_asignado_oc` y `ordcos_id`
desde las asociaciones restantes; si no queda ninguna, ambos quedan en cero o
`NULL`, por lo que el detalle vuelve a comportarse como propio y editable.
Esta limpieza es genérica para los módulos definidos en `BUDGET_STRUCTURES`.

La duplicación de Clasificados corregida en diciembre de 2026 debe mantener 19
parámetros dinámicos en el `INSERT` de la cabecera y únicamente `-1, 0` para
`num_impresiones` y `cargado`; un placeholder faltante producía
`ER_WRONG_ARGUMENTS` antes de copiar los detalles.
La duplicación de Revista mantiene la misma correspondencia: 19 parámetros
dinámicos en la cabecera (`nid` más 18 valores copiados) y únicamente `-1, 0`
para `num_impresiones` y `cargado`. La creación normal usa 17 parámetros
dinámicos (`id` más 16 valores) y conserva `0, 0, -1, 0` como valores fijos.
La copia de cada detalle relacionado requiere 30 valores; también se corrigió
el placeholder faltante en ese `INSERT`, que producía `ER_WRONG_VALUE_COUNT_ON_ROW`.

El imprimible de Clasificados usa ahora la misma estructura visual de Avisos y
Producción Externa: empresa, cabecera de documento, datos compactos, observaciones,
totales, nota y firmas. La única variación funcional es su tabla propia de items
con sección, título, palabras, publicaciones, fechas, tarifa, valor y total.

## Fundación de Presupuestos de Avisos tipo 1 — 2026-10-28

La primera unidad autónoma de la migración de Avisos quedó en la rama
`feature/avisos-presupuestos`. Agrega el módulo base y contratos de cabecera/detalle
en `apps/api/src/budgets/avisos/`, además de resolución estricta de IVA, SPA, IVA
SPA y SPA especial desde `sys_parameter` con scope `avisos`. No agrega endpoints,
menús, acciones, seeds ni columnas; por lo tanto no requiere SQL de esquema en
esta unidad. Cada ambiente debe tener una única fila numérica por parámetro (se
recomiendan `presup_avisos_iva`, `presup_avisos_spa`, `presup_avisos_iva_spa` y
`presup_avisos_special_spa`). La API rechaza configuración ausente o ambigua y no
usa valores de fallback. El contrato conserva solo el indicador de cabecera
`incentivo_x_servicio`; no expone campos de incentivo no confirmados de
`det_avisos` ni habilita su alta o edición. Las fechas legacy
`psav_fechafactprov` y `psav_fechfact` permanecen como campos separados hasta
confirmar su semántica completa.

La resolución financiera conserva dos comportamientos: el flujo unscoped usado
por Producción Externa/Interna mantiene el primer valor numérico válido cuando
varias filas coinciden por alias; únicamente la resolución scoped de Avisos
rechaza alias duplicados como configuración ambigua. No se agregaron endpoints,
UI ni seeds.

### API transaccional de Avisos tipo 1 — 2026-10-28

Se agregó el slice API en `apps/api/src/budgets/avisos/`: repositorio SQL
transaccional, servicio, controlador y soporte seguro. Incluye CRUD de
`presup_avisos`/`det_avisos`, catálogos, cálculo, estados, asociación y reversa de
OC (`modulo=1`), `Add Orden`, impresión/orden, duplicar, reemplazar, anular y
validación backend de menú/acciones. No hay endpoint para agregar o editar
incentivos. El seed idempotente es `database/sql/017_seed_avisos_budget_menu_actions.sql`
y el runner lo ejecuta como último archivo. Falta UI, impresión visual final y
smoke contra una base real; no se creó columna.

### Correcciones BLOCK del API de Avisos — 2026-10-28

La revisión del API se corrigió antes de continuar con UI. `Imprimir Orden` ahora
crea o actualiza `ordenes` con `doc_id`, `tpo_doc='aviso'`, proveedor, observación,
fecha de impresión y contador. Los soportes escriben el contenido en
`uploads/presupuestos/1/<id>` además de registrar `sys_adjunto_ppto`, con límite de
10 MB y rechazo de traversal. Duplicar limpia asociaciones OC y reemplazar
transfiere `sys_oc_ppto` a los detalles nuevos dentro de una transacción.

Editar detalles con OC asociada se rechaza para evitar perder cobros o saldos;
eliminar/anular conserva la reversa transaccional de `total_cobrado` y recalcula la
OC. Las consultas/listados de anulados exigen `view-anule`. Avisos resuelve IVA,
SPA, IVA SPA y SPA especial desde parámetros scoped en `sys_parameter`, incluyendo
`avisos_special_spa_client_id` y `avisos_special_spa_service_ids`, sin usar los
defaults hardcodeados de Externa. Las fechas recibidas en
`psav_fechafactprov`/`psav_fechfact` se validan y preservan al crear. No se modifica
`Erp/`, no se ejecutan seeds reales ni mutaciones DB, y la UI continúa pendiente.

### Correcciones BLOCK del review 6265f1d — 2026-10-28

La revisión posterior confirmó y corrigió cuatro riesgos del slice API. `Add Orden`
solo actualiza `presup_avisos.psav_numorden`; la tabla legacy se crea/actualiza al
crear o editar la cabecera para conservar `ordenes.ord_observacion`, y la impresión
actualiza sus contadores/fecha. Reemplazar ahora copia cabecera/detalles, transfiere los
vínculos `sys_oc_ppto` y recalcula saldos dentro de una sola transacción, sin
consultar vínculos después de moverlos. Los accesos a listados de historial,
órdenes, soportes e impresión de documentos anulados aplican `view-anule`, pero
los listados activos excluyen anulados para no bloquear casos legítimos.

La revisión de `C_Ppto.php` y `M_Manager.php` confirmó que duplicar y reemplazar
reinician `psav_fecha`, `psav_fechafactprov` y `psav_fechfact` a la fecha actual;
la implementación conserva esa regla legacy. No se modificó `Erp/`, no se
ejecutaron seeds reales ni mutaciones DB, y la UI continúa pendiente.

### Correcciones adicionales del review de Avisos — 2026-10-28

La anulación de Avisos exige un motivo no vacío siempre, incluso cuando el
presupuesto no tiene vínculos con órdenes de costo. Esto conserva la regla
legacy del flujo de anulación: `C_Ppto::AnulePpto` rechaza un `motivo` vacío
antes de liberar detalles OC y delegar el cambio de estado a `UpdateStatusPpto`.

El permiso `view-anule` es únicamente de consulta. Un presupuesto anulado puede
consultarse, listar su soporte y descargar archivos con ese permiso, pero
`POST /support` rechaza la carga aunque el rol también tenga `view-anule`.
En Clasificados y Revista, la descarga directa de soporte de presupuestos anulados
también exige `view-anule` antes de consultar la lista de adjuntos o resolver el
archivo en disco; tener `support` por sí solo no habilita esa descarga.

La impresión visual aún no se implementa. `GET /print-data?orden=1` puede
devolver datos de consulta para un anulado autorizado, pero `POST /print?orden=1`
rechaza la operación antes de tocar `ordenes`. El repositorio mantiene además
una segunda barrera transaccional. La decisión se basa en `C_Ppto::Anule`, que
desvincula la orden existente (`ordenes.doc_id = NULL`) y registra historial al
anular; permitir una nueva impresión de orden podría crear o actualizar una
orden que el legacy acaba de desvincular. No se modifica `Erp/`.

### UI inicial de Presupuestos de Avisos tipo 1 — 2026-10-28

Se agregó el slice UI de Avisos en `apps/web`: listado con búsqueda, filtros,
paginación y acciones filtradas por `moduleActions`; formulario de cabecera y
detalles con los campos históricos de prensa; asociación de órdenes de costo;
soporte de carga/descarga; rutas de edición, soporte e impresión de datos. No se
agregan controles para crear o editar incentivos: el indicador histórico de
cabecera se muestra solo lectura. La impresión visual final queda separada, pero
`GET /print-data` y la ruta `/imprimir` ya están conectados.

- `apps/web/src/pages/AvisosBudgets.tsx`
- `apps/web/src/pages/AvisosBudgetForm.tsx`
- `apps/web/src/pages/AvisosBudgetSupport.tsx`

### Corrección final de accesibilidad en SearchSelect de Avisos — 2026-10-29

Los inputs internos de búsqueda de todos los `SearchSelect` de
`AvisosBudgetForm` ahora tienen un `id` estable y un `<label htmlFor>`
visually-hidden. Se conserva la etiqueta visible del control emergente sin
duplicarla visualmente, y no cambian payloads ni comportamiento.

- `apps/web/src/pages/AvisosBudgetForm.tsx`
- `apps/web/src/pages/AvisosBudgetPrint.tsx`
- `apps/web/src/services/api.ts`

### Correcciones BLOCK del review UI de Avisos — 2026-10-28

La UI de Avisos usa una única convención de navegación: menú `media.budgets.avisos`,
rutas `/medios/presupuestos/avisos/*` y acciones del módulo `avisos-budgets`.
El seed 017 migra filas antiguas `prensa-aviso` sin tocar los menús de Producción
Interna/Externa. El detalle directo consulta `moduleActions` y deshabilita todos
los controles de edición si el rol no tiene `edit`.

El formulario muestra Observación Orden, todos los campos de prensa confirmados,
tipo/unidad, tamaño condicionado frente a columnas × centímetros y el desglose
legacy Valor, Total Descuento, base posterior al descuento, Total IVA, Total SPA,
Total IVA SPA y Total. Los totales cargados provienen del backend; el cálculo
previo a guardar usa la misma base después del descuento y no fija tasas.
- `apps/web/src/routes/AppRoutes.tsx`

### Correcciones del review 6f6b335 antes de impresión — 2026-10-28

La cabecera de `/nuevo` se mantiene editable con permiso `create`; la acción
`edit` queda reservada para presupuestos existentes. `Observación Orden` usa el
campo legacy `ordenes.ord_observacion`, se crea/carga/actualiza junto con el
presupuesto y se conserva `cargado` en el contrato. Tipo y unidad se consultan
desde catálogos JSON configurados en `sys_parameter`, sin valores de negocio
hardcodeados. Los días se capturan como selección múltiple y se persisten en el
CSV legacy de `detavi_fechinser`, manteniendo `detavi_numavisos` sincronizado.

- `apps/api/src/budgets/avisos/avisos-budgets.repository.ts`
- `apps/api/src/budgets/avisos/avisos-budgets.service.ts`
- `apps/web/src/pages/AvisosBudgetForm.tsx`
- `docs/avisos-budget-catalogs.md`
- `docs/apply-progress.md`

### Modal de detalles de Avisos — 2026-11-19

`AvisosBudgetForm` conserva el formulario completo de detalle y sus payloads,
pero lo presenta en un modal con scroll interno para no comprimir la pantalla.
`Agregar detalle` aparece junto a `Guardar cabecera`; `Editar detalle` abre el
modal precargado. También se agregó `Agregar desde orden de costo` en el
encabezado, que lleva al panel existente de consulta y asociación de OC sin
alterar sus endpoints ni validaciones backend.

- `apps/web/src/pages/AvisosBudgetForm.tsx`
- `docs/apply-progress.md`
- `docs/modules-status.md`

### Corrección de catálogos y campos de Avisos — 2026-11-19

Se verificó contra legacy que los servicios de Avisos se obtienen con
`M_Manager::CargarTipoServicio(1)`, cuyo filtro es `id_categoria=1`; no debe
usarse `tipo=1` ni cargar todos los servicios. Contrato de Consumo se carga al
seleccionar cliente desde `sys_contratos`, mostrando número, valor y vigencia,
y agrega `No Aplica` con valor `0`. Se retiraron del formulario y payload los
campos Fecha facturación proveedor, Fecha facturación y Cargado porque legacy no
los expone; las columnas internas no se modifican al actualizar.
Los catálogos Unidad y Tipo de detalle replican directamente los valores
hardcodeados de `V_Form_New.php`; no dependen de `sys_parameter`.
En `/nuevo`, `Guardar cabecera` se habilita solo con los campos obligatorios
completos; los botones de detalle y de orden de costo se habilitan únicamente
después de guardar la cabecera y obtener su id, manteniendo operaciones
separadas como en legacy.

El 2026-11-30 se corrigió el `INSERT` de creación de `presup_avisos`: faltaba
el placeholder correspondiente a `psav_ivaspa`, causando
`ER_WRONG_VALUE_COUNT_ON_ROW`. El SQL quedó con 27 columnas, 27 valores y 20
parámetros.

También se corrigió el feedback de creación: Avisos ahora transporta el mensaje
de éxito mediante `location.state` al navegar a edición, siguiendo el patrón de
`CostOrderForm`. Actualización de cabecera, detalles, eliminación y asociación
desde orden de costo muestran mensajes de éxito o error.

El selector de días de publicación usa un popover compacto multi-fecha, oculto
inicialmente, que permanece abierto después de cada selección y se cierra con
botón o clic externo. El imprimible no muestra `Incentivo
histórico`: ese dato provenía de `presup_avisos.incentivo_x_servicio`, pero no
está expuesto en las vistas legacy de Avisos. La separación visual entre items
del imprimible se reforzó con una línea inferior de 2px y mayor contraste.

El 2026-11-30 se corrigieron las dos sentencias de duplicación de
`presup_avisos`: omitían valores antes de los defaults internos y provocaban
`ER_WRONG_VALUE_COUNT_ON_ROW`. Ambas rutas ahora tienen 27 columnas y 27
valores; `psav_valor`, `psav_total` e `incentivo_x_servicio` usan parámetros,
con `num_impresiones=-1` y `cargado=0` conservados.

- `apps/api/src/budgets/avisos/avisos-budgets.repository.ts`
- `apps/web/src/pages/AvisosBudgetForm.tsx`
- `Erp/application/controllers/Managerbudget/C_Ppto.php`
- `Erp/application/models/Managerbudget/M_Manager.php`

### Slice de impresión visual de Avisos tipo 1 — 2026-10-28

El imprimible de Avisos quedó implementado en `AvisosBudgetPrint.tsx` siguiendo la
línea visual de OC/Producción Externa. Replica los campos legacy de prensa y los
datos de empresa, observaciones, desglose Valor/Descuento/IVA/SPA/IVA SPA/Total,
firmas y nota. `?orden=1` muestra observación e historial de `ordenes`, firmas de
orden y total sin SPA/IVA SPA. El botón y `autoprint=1` llaman `POST /print`, que
mantiene la validación de `print`/`print-order`, `view-anule` y protección de
anulados antes de tocar `ordenes`. Los incentivos históricos se renderizan solo si
el contrato de impresión los trae; no existen controles de incentivo.

- `apps/web/src/pages/AvisosBudgetPrint.tsx`
- `apps/api/src/budgets/avisos/avisos-budgets.repository.ts`
- `apps/api/src/budgets/avisos/avisos-budgets.service.ts`
- `docs/apply-progress.md`

### Correcciones adicionales del review 661567e — 2026-10-28

La UI de Avisos separa la autorización de creación (`canCreate`) de la edición
de presupuestos existentes (`canEditExisting`); `/nuevo` habilita la cabecera y
muestra `Guardar cabecera` solo con `create`, sin requerir `edit`. Al eliminar
todas las fechas del selector multidate se persiste `detavi_numavisos = 0` y la
cadena vacía, sin que el frontend ni el backend fuercen `1`; esto conserva el
caso vacío permitido por la vista legacy. `GET /budgets/avisos/:id/orders`
valida la acción administrable `print-order` y mantiene `view-anule` para
presupuestos anulados. No se implementó impresión visual.

- `apps/web/src/pages/AvisosBudgetForm.tsx`
- `apps/api/src/budgets/avisos/avisos-budgets.service.ts`
- `docs/apply-progress.md`

### Corrección final del flujo de impresión de Avisos — 2026-10-28

`printData()` ahora expone el consecutivo de factura obtenido desde la relación
legacy `factura_presup`/`facturacion`, y `AvisosBudgetPrint.tsx` muestra `FACTURA`
cuando existe. Después de `POST /print`, la pantalla vuelve a consultar
`print-data` antes de abrir el diálogo para no imprimir contadores, estado u orden
obsoletos; la recarga es de lectura y no duplica el efecto secundario. La
cobertura runtime/smoke sigue pendiente y no se declara ejecutada.

- `apps/api/src/budgets/avisos/avisos-budgets.service.ts`
- `apps/web/src/pages/AvisosBudgetPrint.tsx`
- `docs/apply-progress.md`
- `docs/modules-status.md`

### Defaults de creación de Avisos — 2026-10-29

El formulario `AvisosBudgetForm` consulta `GET /budgets/avisos/defaults` al abrir
`Nuevo`, sin depender de cliente o servicio para mostrar IVA, SPA e IVA SPA. El
endpoint devuelve la configuración general desde `sys_parameter`/
`sys_parameter_scoped`; solo sustituye SPA por el valor especial cuando la
condición parametrizada de cliente/servicio se cumple. Edición no consulta
defaults y conserva los valores persistidos. Los errores de configuración se
exponen como alerta visible y no se convierten valores vacíos en cero.

- `apps/web/src/pages/AvisosBudgetForm.tsx`
- `apps/api/src/budgets/avisos/avisos-budgets.service.ts`
- `apps/api/src/budgets/avisos/avisos-budget-configuration.service.ts`

### Corrección responsive final de Soporte de Avisos — 2026-10-29

El grid asimétrico de `AvisosBudgetSupport` conserva la proporción visual de
Producción Externa en escritorio y apila las cards desde `720px` para evitar
overflow horizontal en viewport móvil. No cambian carga/descarga, labels ni
permisos.

- `apps/web/src/pages/AvisosBudgetSupport.tsx`
- `apps/web/src/index.css`

### Aislamiento del selector responsive de Soporte de Avisos — 2026-10-29

El breakpoint de `720px` ahora usa la clase explícita
`.avisos-budget-support-grid`, declarada únicamente en `AvisosBudgetSupport`.
Se eliminó el selector por atributo de estilo que también coincidía con el grid
equivalente de Soporte de Producción Externa. Se conserva el layout asimétrico de
escritorio y el apilado móvil, sin cambios de carga, descarga, labels ni permisos.

- `apps/web/src/pages/AvisosBudgetSupport.tsx`
- `apps/web/src/index.css`

### Corrección de controles sin etiqueta en Avisos — 2026-10-29

Se agregaron IDs estables y labels semánticos a la búsqueda del listado, al
motivo de anulación y al input file de soporte. La revisión de las tres pantallas
no encontró otros controles de formulario sin etiqueta. No cambian payloads,
permisos, comportamiento ni backend.

- `apps/web/src/pages/AvisosBudgets.tsx`
- `apps/web/src/pages/AvisosBudgetSupport.tsx`

### BLOCK finales de revisión de Avisos — 2026-10-29

Se corrigieron los cuatro bloqueos solicitados en `feature/avisos-presupuestos`
sin modificar `Erp/`: el seed 017 ahora actualiza idempotentemente la etiqueta
visible existente `media.budgets.avisos` a `Presupuesto Avisos` sin alterar sus
códigos técnicos; el detalle muestra Habilitar página/Tamaño antes de Columnas y
Centímetros; Medio y Contrato se validan como campos obligatorios de cabecera en
UI y backend, conservando catálogos desde DB y el sentinel legacy `0`; y la tabla
resumen muestra encabezados Título, Tarifa, Tamaño y Total manteniendo la línea
visual de Externa/OC.

- `database/sql/017_seed_avisos_budget_menu_actions.sql`
- `apps/api/src/budgets/avisos/avisos-budgets.service.ts`
- `apps/web/src/pages/AvisosBudgetForm.tsx`
- `docs/apply-progress.md`

### Auditoría de paridad legacy y acciones de Avisos — 2026-11-18

La auditoría comparó las fuentes legacy y la implementación nueva para alta,
edición, detalles, fechas/cálculos, duplicar, reemplazar, anular, impresión,
soportes, órdenes de costo, observaciones, permisos y payloads. Se corrigió la
regla de edición: un presupuesto activo solo es editable mientras
`num_impresiones = -1`; la condición se aplica en listado, respuesta de detalle
y transacción backend. También se restauraron las acciones `Imprimir` e
`Imprimir Orden` para presupuestos anulados, protegidas por `view-anule`, con
contadores de impresión conservados. El smoke mutante con datos reales y roles
no-root sigue pendiente de credenciales o fixtures autorizados.

- `apps/api/src/budgets/avisos/avisos-budgets.repository.ts`
- `apps/api/src/budgets/avisos/avisos-budgets.service.ts`
- `docs/apply-progress.md`
- `docs/modules-status.md`

### Corrección BLOCK del layout DOM de detalles de Avisos — 2026-10-29

El resumen y el formulario de detalles ahora son dos secciones/cards hermanas
reales. El resumen usa una tabla semántica con Título, Tarifa, Tamaño, Total y
acciones; el formulario tiene título de alta/edición, todos los campos legacy y
Guardar detalle/Cancelar detalle. Se eliminó el workaround CSS con `:has`,
pseudo-elementos y ocultamiento frágil. Se conservan payloads, permisos,
validaciones, readonly OC, Habilitar página, cálculo y acciones, con overflow
horizontal para la tabla y grilla responsive para el formulario.

- `apps/web/src/pages/AvisosBudgetForm.tsx`

### Bloqueos de validación runtime local de Avisos — 2026-10-28

La API ahora inicia con `AvisosBudgetsModule` porque importa `AuthModule`, que ya
exporta `AuthGuard` y `AuthTokenService`; no se duplican providers. El seed 017 fue
auditado contra `INFORMATION_SCHEMA` real de `bd_medios`: `app_actions` sí usa
`module_code`, `action_code`, `code`, `label`, `description`, `is_active`, pero la
consulta derivada con alias `s.code` fallaba en MariaDB; se reemplazó por `INSERT
IGNORE` con columnas explícitas. `app_menus` usa `code`, `parent_id`, `label`,
`route`, `icon`, `sort_order`, `is_active`, y los permisos usan `role_id`,
`menu_id`, `can_view`.

La base local tiene `sys_parameter` con solo `iva`, `spa` e `ivaspa`; no es posible
representar múltiples claves scoped sin deformar ni alterar esa fila legacy. Se creó
`database/sql/018_create_scoped_parameters.sql`, que agrega de forma idempotente la
tabla normalizada `sys_parameter_scoped` con `module_code`, `parameter_name` y
`parameter_value`, sin insertar tasas, clientes, servicios ni catálogos. El runner
aplica 017 y después 018. `FinancialTaxParametersRepository` consulta esta tabla
cuando existe y mantiene fallback de alias legacy para ambientes anteriores; la
configuración de Avisos sigue rechazando valores faltantes/ambiguos. El rollback
lógico recomendado es dejar de consumir la tabla, sin borrar parámetros.

La ejecución local aplicó 017 y 018 dos veces en `bd_medios` sin error, confirmó 2
menús y 10 acciones de Avisos, y el startup real en `PORT=3011` inicializó todos los
módulos; `GET /api/health/db` respondió conexión exitosa. No se ejecutaron mutaciones
de presupuestos ni se modificó `Erp/`. La decisión funcional permanece: Avisos no
permite agregar/editar incentivos y conserva históricos.

### Defaults scoped de Avisos versionados — 2026-10-28

El seed `database/sql/019_seed_avisos_scoped_defaults.sql`, después de 018, copia las
columnas existentes `sys_parameter.iva`, `sys_parameter.spa` y `sys_parameter.ivaspa`
a `sys_parameter_scoped` con `INSERT IGNORE`. También registra como configuración
versionada la regla confirmada en legacy (`V_Form_New.php`): cliente `1339` usa SPA
especial `5%`. No se inventa una lista de servicios; la regla de Avisos se aplica por
cliente. Si falta una fuente, el endpoint reporta la configuración financiera faltante.
El seed fue aplicado dos veces en `bd_medios` y resultó idempotente.

### Corrección visual completa de Avisos — 2026-10-28

El listado, formulario y soporte de Presupuestos de Avisos fueron alineados con la
línea visual vigente de Producción Externa y Órdenes de costo. El listado ahora usa
filtros/chips, tabla con fecha y usuario, badges, menú de tres puntos, diálogos
compartidos, skeleton, estado vacío y footer estándar. El formulario conserva los
campos legacy de cabecera y prensa, OC, observaciones, cálculo, fechas, `cargado` y
modo solo lectura, sin agregar incentivos editables; los `SearchSelect` soportan
teclado. Soporte usa cards, límite de 10 MB e iconos de carga/descarga, permitiendo
consulta de anulados pero bloqueando cargas.

- `apps/web/src/pages/AvisosBudgets.tsx`
- `apps/web/src/pages/AvisosBudgetForm.tsx`
- `apps/web/src/pages/AvisosBudgetSupport.tsx`

### Corrección de accesibilidad semántica en Avisos — 2026-10-29

`AvisosBudgetForm.tsx` ya no modifica el DOM después del render para asociar
labels. Todos los controles del formulario tienen IDs declarados en JSX y sus
labels usan `htmlFor`; Habilitar página y Tamaño tienen asociaciones separadas,
y los controles dinámicos de OC usan el identificador del detalle. Se conservaron
payloads, validaciones, comportamiento legacy, cards y responsive.

- `apps/web/src/pages/AvisosBudgetForm.tsx`

### Correcciones concretas de review UI de Avisos — 2026-10-29

El layout principal del formulario ahora apila la columna de valores debajo del
contenido cuando el viewport es menor a 900px, evitando que el aside mínimo de
280px comprima o desborde la columna principal. También se asociaron los labels
del formulario con sus controles mediante `htmlFor`/`id`, incluidos selects,
inputs, textareas y el checkbox de Habilitar página, sin alterar payloads ni
nombres funcionales.

- `apps/web/src/pages/AvisosBudgetForm.tsx`

No se modificaron API, Erp, rutas, permisos, seeds ni impresión landscape.

### Correcciones finales del review visual de Avisos — 2026-10-28

El predicado del listado incluye ahora el usuario creador (`usuarios.usr_nombre` +
`usr_apellido`) manteniendo el placeholder de búsqueda. El total usa explícitamente
Inter con `tabular-nums`, el botón de tres puntos replica exactamente el hover y la
transición de Producción Externa/Órdenes de costo, y Soporte usa el layout asimétrico
responsive del componente hermano (`minmax(280px, .85fr)` / `minmax(360px, 1.15fr)`).
No se tocaron `Erp/`, payloads, permisos ni reglas legacy.

- `apps/api/src/budgets/avisos/avisos-budgets.repository.ts`
- `apps/web/src/pages/AvisosBudgets.tsx`
- `apps/web/src/pages/AvisosBudgetSupport.tsx`

### Correcciones finales del listado de Avisos — 2026-10-28

El listado conserva el footer estándar de Producción Externa/Órdenes de costo,
con rango, contador de página, iconos, estados `disabled` y navegación anterior/
siguiente. Cuando no hay resultados, muestra el mensaje contextual y permite
limpiar los filtros activos con el botón alineado al patrón hermano. No se
modificaron backend, payloads, permisos, campos ni reglas legacy.

### Correcciones BLOCK finales de revisión visual — 2026-10-28

Los detalles de Avisos asociados a una orden de costo ahora se presentan como
solo lectura en la UI: no muestran Editar ni Eliminar y exhiben el indicador de
OC asociado, en espejo del bloqueo transaccional del backend. El formulario usa
el layout `1.85fr 1fr` con mínimos seguros y grids/flex que se adaptan a
pantallas angostas sin omitir campos. La auditoría legacy confirmó que
`det_avisos` solo tiene `detavi_detalle`; se eliminó la segunda etiqueta/control
de Observación del detalle que escribía el mismo payload. Monetarios usan Inter
con `tabular-nums` y el menú de tres puntos tiene hover/transición.

- `apps/web/src/pages/AvisosBudgetForm.tsx`
- `apps/web/src/pages/AvisosBudgets.tsx`
- `docs/apply-progress.md`

### Correcciones confirmadas por auditoría de Avisos — 2026-10-29

Se aplicaron las correcciones finales en `feature/avisos-presupuestos` sin tocar
`Erp/`: los seeds conservan `module_code = avisos-budgets`, códigos, rutas y
permisos, pero muestran `Presupuesto Avisos`; el listado devuelve `psav_fecha` como
`YYYY-MM-DD`; los defaults financieros permanecen administrados por endpoint/DB y
los errores se muestran en pantalla. El formulario replica el orden legacy de
detalles y el cálculo de Habilitar página, y la tabla resume solo Título, Tarifa,
Tamaño y Total. Los incentivos no son editables y los históricos se conservan.

- `database/sql/012_seed_media_budgets_menu.sql`
- `database/sql/017_seed_avisos_budget_menu_actions.sql`
- `apps/api/src/budgets/avisos/avisos-budgets.repository.ts`
- `apps/web/src/pages/AvisosBudgetForm.tsx`
- `docs/apply-progress.md`
- `docs/modules-status.md`

### Corrección de etiqueta en permisos de acciones de Avisos — 2026-10-29

La pantalla `RolePermissions` ahora presenta `Presupuesto Avisos` para el módulo
técnico `avisos-budgets`. Se mantiene separado el código técnico de la etiqueta
visible; no cambian API, tipos, rutas, permisos ni seeds.

- `apps/web/src/pages/RolePermissions.tsx`
- `docs/apply-progress.md`

### Separación visual de resumen y formulario de Avisos — 2026-10-29

`AvisosBudgetForm.tsx` separa visualmente la tabla resumen de `Detalle de prensa`
del formulario de alta/edición, agrega acciones explícitas `Guardar detalle` y
`Cancelar detalle`, y conserva campos, payloads, validaciones, permisos y readonly
de detalles asociados a OC.

- `apps/web/src/pages/AvisosBudgetForm.tsx`
- `docs/apply-progress.md`
