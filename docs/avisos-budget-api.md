# API de Presupuestos de Avisos tipo 1

La API usa `presup_avisos`/`det_avisos`, `modulo=1` y `tpo_doc='aviso'`. Cada
endpoint valida menú y acción. Los impuestos se resuelven exclusivamente desde
`sys_parameter` scoped `avisos`; configuración ausente o ambigua produce error.

Aplicar el menú y las acciones en cada ambiente con:

```bash
npm run db:apply-media-seeds
```

El seed `database/sql/017_seed_avisos_budget_menu_actions.sql` es idempotente y no
modifica tablas legacy. La aplicación no ejecuta SQL automáticamente. Validar antes
del despliegue que cada ambiente tenga una fila numérica única por parámetro scoped
documentado en `docs/avisos-budget-foundation.md`.

Los snapshots históricos de incentivos se conservan, pero no existe endpoint para
agregarlos o editarlos.
