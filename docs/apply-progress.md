# Apply progress — avisos-presupuestos

## Estado

Review `661567e` corregido antes de implementar impresión. No se modifica
`Erp/`, no se ejecutan seeds reales ni mutaciones de base de datos.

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

## Verificación

- `npm run typecheck`
- `npm run build`
- `git diff --check`

## Pendiente

- Cobertura runtime/smoke funcional contra una base autorizada (pendiente; no se
  presenta como ejecutada).
- Configurar en cada ambiente los parámetros JSON de catálogos si todavía no
  existen.
