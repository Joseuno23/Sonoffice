# Apply progress — avisos-presupuestos

## Regla de proveedor asociado a orden de costo — 2026-12-14

- [x] Avisos (módulo 1), Clasificados (módulo 2), Revista (módulo 3) y
      Producción Externa validan dentro de la transacción que no exista ninguna
      asociación en `sys_oc_ppto` antes de cambiar el proveedor del presupuesto.
- [x] La respuesta de rechazo es exactamente: `No es posible cambiar el proveedor
      porque el presupuesto tiene un detalle asociado a una orden de costo.`
- [x] Sin asociación se mantienen las validaciones y actualizaciones actuales de
      presupuesto y orden; Producción Interna queda fuera por no tener proveedor
      editable.

## Línea gráfica de impresión Revista — 2026-12-14

- [x] La vista de presupuesto y orden Revista adopta el shell visual de los
      imprimibles migrados, manteniendo encabezado, metadatos, observaciones,
      totales, nota y firmas.
- [x] Los items conservan el orden legacy y muestran `DETALLE` en una fila
      independiente; el API agrega los nombres de medio y tinta desde catálogo.
- [x] La orden mantiene el total sin SPA ni IVA SPA, como en legacy.
- [x] Optimizado el espacio vertical de impresión: items compactos, bordes
      finos y el bloque inferior puede permanecer en la misma hoja cuando el
      contenido cabe, sin modificar la cabecera.
- [x] La página Revista usa A4 vertical, como legacy, y las firmas ya no se
      fuerzan a una segunda hoja cuando el contenido restante permite incluirlas.
- [x] Avisos y Clasificados también usan A4 vertical y reciben compactación de
      items y totales para evitar desperdicio de espacio en impresiones cortas.

## Presupuesto Revista tipo 3 — 2026-11-18

### Corrección 2026-12-10

- [x] El listado `RevistaBudgets` normaliza fechas SQL/ISO y muestra `Sin registro`
      ante valores inválidos, replicando el comportamiento ya corregido en
      `ClassifiedBudgets`.
- [x] El formulario Revista requiere cabecera antes de habilitar detalles, usa
      modal para agregar/editar y expone asociación desde órdenes de costo con
      validación y feedback visual.
- [x] La creación de Revista carga IVA, SPA e IVA SPA desde su endpoint de
      defaults al abrir el formulario, usando configuración financiera de DB.
- [x] Servicios Revista corregidos a categoría legacy 3 y Contrato De Consumo
      ahora muestra `0 = No Aplica` además de contratos activos del cliente.
- [x] Retirados del formulario y payload Revista `fechaFacturacionProveedor`,
      `fechaFacturacion` y `cargado`, porque no forman parte de la cabecera
      editable en los formularios legacy de Revista.
- [x] Corregido el `INSERT` de creación de Revista: faltaba un placeholder para
      los 16 valores variables de la cabecera y MySQL producía error de conteo.
- [x] Agregado feedback visible después de crear la cabecera Revista, igual que
      Avisos y Clasificados; las actualizaciones también muestran confirmación.
- [x] El detalle Revista quedó alineado con legacy: selectores para Unidad,
      Tinta y Tipo, campos en orden equivalente, Fecha Inserción multidía y
      cierre explícito después de terminar la selección.
- [x] Corregido el cálculo del detalle Revista: `Valor` y `Total` ahora son
      tarifa multiplicada por número de avisos, igual que legacy.
- [x] Corregido el resumen financiero Revista: ahora calcula y muestra IVA,
      SPA, IVA SPA, descuento, base y total con la fórmula legacy.
- [x] Consulta de detalles desde OC Revista alineada con Clasificados: valida
      IDs numéricos, existencia/estado de presupuesto y OC, compatibilidad de
      cliente/proveedor, tipo, módulo e IVA, con mensajes diferenciados.
- [x] El rechazo por OC asignada a otro tipo de presupuesto ahora informa el
      tipo registrado, en vez de mostrar un `not-found` genérico.
- [x] Corregido un falso `not-found` en la consulta de OC Revista: los métodos
      que usan `DbService.execute()` deben consumir directamente el arreglo de
      filas; la desestructuración `[rows]` solo aplica a `PoolConnection.execute()`.
- [x] El alta de detalles Revista desde OC ahora persiste `tinta_id` y
      `unidad` con la combinación legacy Policromía/unidad 2; antes fallaba
      con `ER_NO_DEFAULT_FOR_FIELD` porque `tinta_id` es obligatorio.
- [x] Los detalles Revista vinculados a OC ahora muestran eliminar aunque no
      permitan editar; al confirmar, el backend elimina el detalle, libera la
      asociación `sys_oc_ppto`, recalcula el saldo de la OC y reabre una OC
      finalizada cuando vuelve a tener saldo; los errores devuelven feedback
      fallido en lugar de éxito falso.
- [x] Normalizados los campos opcionales del detalle Revista antes de guardar
      para evitar parámetros `undefined` incompatibles con mysql2.
- [x] Corregido el `INSERT` de duplicación de Revista: la cabecera usa 19
      parámetros dinámicos alineados con sus placeholders y conserva los
      valores fijos de impresión y carga.

- [x] Auditoría read-only de legacy, downstream y schema: `presup_revis`,
      `det_revis`, `ordenes.tpo_doc='revista'`, `sys_oc_ppto.modulo=3`, sin
      triggers en las tablas auditadas.
- [x] API NestJS en `apps/api/src/budgets/revista/` con CRUD, cálculo, estados,
      impresión/orden, soporte, OC, duplicar/reemplazar/anular y permisos.
- [x] UI React, rutas y cliente API en `RevistaBudget*`.
- [x] Seed idempotente `database/sql/021_seed_revista_budget_actions.sql`, copia
      operativa en `docs/sql/021_seed_revista_budget_actions.sql` y runner.
- [x] Seed 021 aplicado en `bd_medios` local y reejecutado con `COMMIT` para
      confirmar idempotencia: 10 acciones Revista, menús sin duplicados.
- [x] `npm run typecheck -w @sonoffice/api`, `npm run typecheck -w @sonoffice/web`
      y `git diff --check` reportados exitosos por los workers.
- [ ] Aplicar/verificar seed en cada ambiente y ejecutar smoke mutante con rol
      no-root y datos de prueba autorizados.
- [ ] Ejecutar revisión nativa de high risk cuando la selección explícita de
      archivos no rastreados esté resuelta; no se afirma aprobación.
- [x] Revisión independiente: cerró remapeo OC de reemplazo, total de orden con
      IVA sin SPA/IVA SPA y defaults financieros propios de Revista.
- [ ] Revisión nativa: pendiente; `gentle-ai review status` solicitó selección
      explícita de untracked y el runtime rechazó el JSON negociado, sin crear
      autoridad ni recibo.

## Estado

Correcciones de validación runtime local aplicadas en `feature/avisos-presupuestos`.
No se modifica `Erp/` ni se ejecutan pruebas mutantes de datos de negocio.

## Completado

- [x] `/nuevo` conserva la acción `create`, permite editar la cabecera y muestra
      `Guardar cabecera`; las rutas existentes requieren `edit`.
- [x] `Observación Orden` se carga desde `ordenes.ord_observacion`, se persiste al
      crear/editar y se actualiza en el registro legacy relacionado.
- [x] Tipo y unidad replican los valores hardcodeados por `V_Form_New.php` del
      legacy mediante endpoints de catálogos; no dependen de `sys_parameter`.
- [x] Días de publicación usan selección múltiple de fechas, con eliminación de
      fechas y sincronización de `detavi_numavisos`; al vaciar la selección se
      conserva `0` y el backend no lo reemplaza por `1`, siguiendo el caso vacío
      que permite la vista legacy.
- [x] `/nuevo` separa `canCreate` de `canEditExisting`; crear habilita la cabecera
      y muestra `Guardar cabecera` sin exigir la acción `edit`.
- [x] `GET /:id/orders` valida la acción administrable `print-order` y además
      exige `view-anule` para presupuestos anulados.
- [x] `cargado` y las fechas internas continúan disponibles en lectura/creación
      legacy, pero no se exponen ni se envían desde este formulario y UPDATE no
      las modifica.
- [x] Impresión visual de Avisos tipo 1 implementada siguiendo la línea de los
      imprimibles migrados: cabecera, datos de empresa/partes, detalle completo de
      prensa, observaciones, desglose financiero, nota y firmas.
- [x] La impresión de presupuesto y `?orden=1` usa el endpoint mutante que marca
      impresión y crea/actualiza `ordenes`; la orden muestra historial y observación,
      firmas de orden y total sin SPA/IVA SPA. Los endpoints conservan permisos
      `print`/`print-order`, `view-anule` y bloqueo mutante de anulados.
- [x] Los incentivos históricos se muestran únicamente cuando `print-data` los
      entrega; no se agregaron controles de incentivo.
- [x] `printData()` devuelve el consecutivo de factura desde `factura_presup` +
      `facturacion`, y el imprimible muestra `FACTURA` cuando existe, como legacy.
- [x] El POST `/print` recarga `print-data` antes de abrir el diálogo de impresión,
      para reflejar estado, contador y orden recién creados sin repetir efectos
      secundarios.
- [x] `AvisosBudgetsModule` importa `AuthModule` y reutiliza `AuthGuard`/`AuthTokenService`
      exportados, sin duplicar providers.
- [x] El seed 017 usa únicamente columnas verificadas de `app_menus`, `app_actions` y
      `app_role_menu_permissions`; se eliminó la consulta derivada que fallaba con
      `Unknown column 's.code'` en MariaDB.
- [x] Se creó `018_create_scoped_parameters.sql`, idempotente y sin valores de negocio,
      para `sys_parameter_scoped(module_code, parameter_name, parameter_value)`.
      El runner lo aplica después de 017 y la resolución financiera lo usa cuando existe,
      manteniendo fallback legacy para ambientes aún no actualizados.
- [x] Se creó el seed idempotente `019_seed_avisos_scoped_defaults.sql`, ejecutado después
      de 018: copia IVA, SPA e IVA SPA desde `sys_parameter` y versiona la regla legacy
      de cliente 1339 con SPA especial 5%, sin modificar `sys_parameter` ni datos de negocio.
- [x] La resolución scoped completa tasas faltantes desde `sys_parameter` existente y la
      regla de Avisos aplica SPA especial por cliente 1339 sin inventar una lista de servicios.

## Verificación

- `npm run typecheck`
- `npm run build`
- `git diff --check`
- Seed 017 + DDL 018 aplicados localmente en `bd_medios`; segunda ejecución confirmó
  idempotencia (`2` menús y `10` acciones de Avisos).
- Seed 019 aplicado localmente en `bd_medios`; segunda ejecución conserva los parámetros
  scoped existentes y confirma idempotencia. La configuración resultante usa IVA 19, SPA 10,
  IVA SPA 19 desde `sys_parameter`, y SPA especial 5 para cliente 1339.
- Startup real `PORT=3011 npm run start:prod -w @sonoffice/api` OK; Nest inicializó
  `AvisosBudgetsModule` y `GET /api/health/db` respondió conexión exitosa.

## Pendiente

- Smoke funcional de alta/edición contra datos de negocio (pendiente; no se ejecutó).
- Configurar en cada ambiente los parámetros JSON de catálogos si todavía no
  existen.

## Auditoría de paridad legacy — 2026-11-18

- [x] La edición de cabecera ahora se bloquea también en backend cuando el
      presupuesto activo ya fue impreso (`num_impresiones >= 0`); el frontend
      recibe `editable=false` y el listado no muestra Editar en ese caso.
- [x] Los presupuestos anulados vuelven a mostrar `Imprimir` e `Imprimir Orden`,
      igual que el menú legacy; ambos endpoints conservan `view-anule` y los
      contadores de impresión/orden.
- [x] Se compararon contra legacy alta, edición, detalles, fechas/cálculos,
      duplicar, reemplazar, anular, impresión, soportes, órdenes de costo,
      observaciones, permisos y payloads principales.

### Verificación de esta auditoría

- `npm run typecheck` — OK.
- `npm run build` — OK; Vite conserva warning no bloqueante de chunk >500 kB.
- `git diff --check` — OK.

## Corrección de contratos y campos legacy — 2026-11-19

- [x] Servicios de Avisos filtrados por `id_categoria=1`, como
      `M_Manager::CargarTipoServicio(1)` del legacy.
- [x] Contrato de Consumo carga contratos del cliente con número, valor y
      vigencia; incluye `No Aplica` con valor `0`.
- [x] Se retiraron del formulario y payload `Fecha facturación proveedor`,
      `Fecha facturación` y `Cargado`, que no son campos expuestos por legacy.
- [x] La actualización backend deja intactas esas columnas internas al editar.

### Verificación de esta corrección

- `npm run typecheck` — OK.
- `npm run build` — OK; warning no bloqueante de Vite por chunk de 786.94 kB.
- `git diff --check` — OK.

## Flujo de alta de cabecera — 2026-11-19

- [x] En `/nuevo`, `Guardar cabecera` permanece deshabilitado hasta completar
      Cliente, Proveedor, Campaña, Producto, Servicio, Medio y Contrato.
- [x] `Agregar detalle` y `Agregar desde orden de costo` permanecen
      deshabilitados hasta que la cabecera haya sido guardada y exista su id.
- [x] El guardado de cabecera y el guardado de detalles continúan siendo
      operaciones separadas, igual que en el legacy.

## Corrección de creación de Avisos — 2026-11-30

- [x] Se corrigió el `INSERT INTO presup_avisos`: faltaba el placeholder de
      `psav_ivaspa`, provocando `ER_WRONG_VALUE_COUNT_ON_ROW` al crear.
- [x] Verificado: 27 columnas, 27 valores, 20 placeholders y 20 parámetros.

## Feedback de acciones de Avisos — 2026-11-30

- [x] La creación transporta el mensaje de éxito al formulario de edición,
      igual que Órdenes de costo.
- [x] La actualización de cabecera muestra feedback de éxito o error en la
      misma pantalla.
- [x] Detalles, eliminación de detalles y asociación desde orden de costo
      muestran feedback de éxito o error.

## Ajustes de impresión y días de publicación — 2026-11-30

- [x] Días de publicación usan un picker compacto oculto inicialmente; al abrirlo
      permite seleccionar varias fechas y se cierra con botón o clic externo.
- [x] Se retiró del imprimible `Incentivo histórico`, porque no está expuesto
      en las vistas legacy de Avisos.
- [x] La línea divisoria entre detalles del imprimible usa mayor contraste y
      grosor para distinguir cada item.

## Corrección de duplicación de Avisos — 2026-11-30

- [x] Se corrigieron las dos sentencias de duplicación de `presup_avisos` para
      incluir los valores de `psav_valor`, `psav_total` e
      `incentivo_x_servicio` antes de los defaults internos.
- [x] Ambas rutas quedan con 27 columnas y 27 valores; `num_impresiones=-1` y
      `cargado=0` se conservan.
- Smoke mutante con datos de negocio y roles no-root — pendiente de credenciales
  o fixtures autorizados.

## Modal de detalles y acceso a órdenes de costo — 2026-11-19

- [x] El formulario completo de agregar/editar detalle se muestra en un modal
      con scroll interno, cierre explícito y los mismos campos, cálculos,
      validaciones y payloads existentes.
- [x] El encabezado de Avisos expone `Agregar detalle` junto a `Guardar
      cabecera` y cada acción `Editar detalle` abre el mismo modal precargado.
- [x] El encabezado expone `Agregar desde orden de costo` y lleva al panel
      existente de consulta/asociación de OC, conservando sus endpoints,
      disponibilidad y validación backend.

### Verificación de esta unidad

- `npm run typecheck` — OK.
- `npm run build` — OK; warning no bloqueante de Vite por chunk de 786.66 kB.
- `git diff --check` — OK.

## Corrección visual

- [x] Listado alineado con Externa/OC: filtros abiertos, chips dinámicos, tabla,
      badges, fecha bajo número, usuario, menú de tres puntos, skeleton, empty
      state, limpieza de filtros y footer/paginación estándar.
- [x] `window.prompt`/`window.confirm` reemplazados por `ConfirmDialog`, con
      `ToastMessage` para resultados y permisos/acciones existentes intactos.

## Aislamiento responsive de Soporte de Avisos — 2026-10-29

- [x] `AvisosBudgetSupport` declara la clase `avisos-budget-support-grid` en su
      grid de carga/listado.
- [x] El breakpoint `max-width: 720px` aplica únicamente a esa clase; Soporte de
      Producción Externa conserva su layout sin selector global por estilo inline.
- [x] Typecheck, build y `git diff --check` ejecutados correctamente.
- [x] El resumen y el formulario de detalles son cards/secciones DOM hermanas,
      con tabla semántica, botones Guardar/Cancelar y sin workaround CSS `:has`,
      pseudo-elementos ni ocultamiento frágil.
- [x] Formulario visualmente alineado con cards, breadcrumb/header, estados
      readonly, SearchSelect con teclado, detalle de prensa, OC, observaciones y
      totales; se conservan payload, reglas, fechas, contrato, medio, `cargado` y
      campos legacy, sin incentivos editables.
- [x] Soporte alineado con el patrón de Externa: cards, loading, límite visible,
      iconos de carga/descarga, empty state y consulta de anulados con carga
      bloqueada.
- [x] Corrección final de revisión visual: detalles asociados a OC quedan sin
      Editar/Eliminar y muestran readonly; el formulario de detalles usa grids/flex
      responsivos sin perder campos; `detavi_detalle` queda como único control de
      detalle porque legacy no tiene una columna de observación separada.
- [x] Layout principal usa `1.85fr 1fr` con mínimos seguros, monetarios usan Inter
      y `tabular-nums`, y el menú de tres puntos tiene hover/transición consistente.
- [x] Correcciones finales del review: la búsqueda del listado incluye nombre y
      apellido del usuario creador con el placeholder existente, el total del listado
      usa explícitamente Inter/tabular-nums, el menú de tres puntos replica el hover
      de Externa/OC y Soporte usa el layout asimétrico responsive del componente hermano.
- [x] El listado de Avisos mantiene el footer estándar de Externa/OC: rango de
      resultados, contador de página, botones Anterior/Siguiente con iconos y estados
      disabled; los chips de filtro conservan la transición visual del patrón hermano.
- [x] Cuando la consulta no devuelve resultados se muestra el mensaje contextual y,
      si hay filtros activos, el botón `Limpiar filtros` con el estilo de Externa/OC.
- [x] Auditoría final aplicada: los seeds solo cambian la etiqueta visible a
      `Presupuesto Avisos`; `module_code`, códigos técnicos, rutas y permisos se
      conservan.
- [x] El listado normaliza `psav_fecha` con `DATE_FORMAT(..., '%Y-%m-%d')` sin
      modificar el campo legacy.
- [x] IVA, SPA e IVA SPA permanecen vacíos hasta que el endpoint/DB entregue sus
      defaults; los errores de defaults son visibles y el payload deja `null` para
      que el backend resuelva. La excepción configurable del cliente 1339 se conserva.
- [x] En creación, el formulario consulta defaults al abrir `Nuevo`, sin esperar
      cliente/servicio. IVA e IVA SPA no sobrescriben valores válidos; SPA se
      actualiza con la respuesta parametrizada para reflejar SPA especial solo
      cuando corresponde. Edición conserva los valores persistidos.
- [x] El endpoint de defaults permite entregar IVA/SPA/IVA SPA generales aunque
      aún no existan cliente/servicio, y expone el error de configuración scoped;
      la regla de SPA especial sigue siendo exclusivamente parametrizada.
- [x] El formulario de detalles replica el orden legacy de alta/edición y el
      comportamiento de Habilitar página, incluyendo bloqueo, ceros y cálculo tarifa.
- [x] La tabla de detalles muestra únicamente Título, Tarifa, Tamaño y Total como
      columnas principales, con acciones/indicador de OC cuando corresponde.

La impresión landscape y el backend no se modificaron en esta unidad.

## Aplicación de schema y rollback lógico

1. Ejecutar seeds en orden; el runner aplica `017_seed_avisos_budget_menu_actions.sql`,
   `018_create_scoped_parameters.sql` y luego `019_seed_avisos_scoped_defaults.sql`.
2. Aplicar 019 para copiar los valores existentes de `sys_parameter` y registrar la
   excepción legacy respaldada de cliente 1339. Si falta una columna/valor en origen,
   el seed no inventa una tasa y el endpoint reporta la configuración faltante.
   Los valores existentes de `sys_parameter` no se modifican.
3. El rollback lógico consiste en dejar de leer `sys_parameter_scoped` y conservar la
   tabla/valores para reactivación; no se recomienda `DROP TABLE` porque elimina la
   configuración administrada. Si se requiere retirar el esquema en un ambiente vacío,
   hacerlo como operación explícita fuera de este seed.

## BLOCK de revisión — 2026-10-29

- [x] Seed 017 actualiza de forma idempotente la etiqueta visible existente de
      `media.budgets.avisos` a `Presupuesto Avisos`, conservando códigos técnicos,
      rutas y permisos.
- [x] La pantalla de permisos de acciones muestra `Presupuesto Avisos` para el
      módulo técnico `avisos-budgets`, sin modificar el código recibido ni los
      permisos administrables.
- [x] El detalle visual replica el orden legacy: Habilitar página/Tamaño antes de
      Columnas y Centímetros, manteniendo el bloqueo y cálculo existentes.
- [x] Medio y Contrato se validan como campos obligatorios de cabecera en UI y
      backend; los catálogos continúan cargándose desde DB y el valor legacy `0`
      de Contrato se conserva como válido.
- [x] La tabla resumen muestra encabezados visibles Título, Tarifa, Tamaño y Total,
      conservando la indicación visual de Externa/OC.
- [x] La tabla resumen y el formulario de detalle de prensa se presentan en
      secciones visuales separadas, con acciones Guardar/Cancelar detalle y
      readonly de OC preservado.

### Verificación de esta unidad

- `npm run typecheck`
- `npm run build`
- `git diff --check`
- No se ejecutaron seeds reales, mutaciones de DB, deploy, push ni PR.

## Review final: responsive y accesibilidad — 2026-10-29

- [x] El layout principal apila el aside de Valores debajo de la columna
      principal antes de que el mínimo de 280px provoque compresión o desborde.
- [x] Los labels quedan asociados a controles mediante `htmlFor`/`id`, incluidos
      SearchSelect, selects, inputs, textareas y el checkbox Habilitar página;
      payloads y nombres funcionales permanecen sin cambios.
- [x] Los inputs internos de búsqueda de `SearchSelect` tienen label
      `htmlFor`/`id` estable visually-hidden, sin duplicar etiquetas visibles ni
      alterar payloads o comportamiento.

### Verificación de esta corrección

- `npm run typecheck`
- `npm run build`
- `git diff --check`

## Corrección responsive final de Soporte — 2026-10-29

- [x] El grid de carga/listado conserva `minmax(280px,.85fr) minmax(360px,1.15fr)`
      en escritorio y usa un breakpoint de `720px` para apilar ambas cards con
      una columna segura `minmax(0,1fr)`, sin overflow horizontal.
- [x] Se mantienen línea visual, labels, carga/descarga, permisos y payloads.

### Verificación de esta unidad

- `npm run typecheck`
- `npm run build`
- `git diff --check`
