# Apply progress — avisos-presupuestos

## Estado

Correcciones de validación runtime local aplicadas en `feature/avisos-presupuestos`.
No se modifica `Erp/` ni se ejecutan pruebas mutantes de datos de negocio.

## Completado

- [x] `/nuevo` conserva la acción `create`, permite editar la cabecera y muestra
      `Guardar cabecera`; las rutas existentes requieren `edit`.
- [x] `Observación Orden` se carga desde `ordenes.ord_observacion`, se persiste al
      crear/editar y se actualiza en el registro legacy relacionado.
- [x] Tipo y unidad ya no tienen opciones hardcodeadas: se consultan como JSON
      desde `sys_parameter` mediante endpoints de catálogos.
- [x] Días de publicación usan selección múltiple de fechas, con eliminación de
      fechas y sincronización de `detavi_numavisos`; al vaciar la selección se
      conserva `0` y el backend no lo reemplaza por `1`, siguiendo el caso vacío
      que permite la vista legacy.
- [x] `/nuevo` separa `canCreate` de `canEditExisting`; crear habilita la cabecera
      y muestra `Guardar cabecera` sin exigir la acción `edit`.
- [x] `GET /:id/orders` valida la acción administrable `print-order` y además
      exige `view-anule` para presupuestos anulados.
- [x] `cargado` continúa en contrato, lectura y persistencia de cabecera; se
      mantiene visible en el backend aunque el formulario no lo omita del payload.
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
