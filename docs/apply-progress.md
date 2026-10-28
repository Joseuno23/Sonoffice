# Apply progress — avisos-presupuestos

## Estado

Review `6f6b335` corregido antes de implementar impresión. No se modifica
`Erp/`, no se ejecutan seeds reales ni mutaciones de base de datos.

## Completado

- [x] `/nuevo` conserva la acción `create`, permite editar la cabecera y muestra
      `Guardar cabecera`; las rutas existentes requieren `edit`.
- [x] `Observación Orden` se carga desde `ordenes.ord_observacion`, se persiste al
      crear/editar y se actualiza en el registro legacy relacionado.
- [x] Tipo y unidad ya no tienen opciones hardcodeadas: se consultan como JSON
      desde `sys_parameter` mediante endpoints de catálogos.
- [x] Días de publicación usan selección múltiple de fechas, con eliminación de
      fechas y sincronización de `detavi_numavisos`.
- [x] `cargado` continúa en contrato, lectura y persistencia de cabecera; se
      mantiene visible en el backend aunque el formulario no lo omita del payload.

## Verificación

- `npm run typecheck`
- `npm run build`
- `git diff --check`

## Pendiente

- Impresión visual final y smoke funcional contra una base autorizada.
- Configurar en cada ambiente los parámetros JSON de catálogos si todavía no
  existen.
