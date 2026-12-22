# Presupuesto de Impresos
feature/impresos-presupuestos desde 329373f · ask-on-risk → feature-branch-chain, local, estimación inicial 3000 líneas, acumulado 3132.
PHP de XAMPP, pruebas unitarias de aplicación y npm run typecheck.
## Specs
S1 «procedamos a migrar el ppto de impresos.» Módulo 9, permisos por acción, SQL manual, mensajes y documentación según sonoffice-legacy-migration.
S2 «ya sabes,no inventes nada, test unitarios a cada accion etc.» Ejecutar legacy aislado antes de migrar y comparar cada acción.
S3 «debes respetar la linea grafica y funcional de los modulos ya migrados, no debes cambiar la linea grafica y funcional de los modulos ya migrados, si el modulo que se esta migrando tiene una linea grafica y funcional diferente a los modulos ya migrados debes preguntar al usuario si desea mantener la linea grafica y funcional del modulo legacy o si desea cambiarla para que sea consistente con los modulos ya migrados . fijate en los pptos ya migrados, el listado, filtros, acciones, etc»
S4 «Migrado, IVA protegido (Recommended)». Patrón de Avisos, Clasificados y Revista solo para Impresos. IVA sobre SPA de solo lectura.
S5 «fijate como funciona los demas pptos migrados, las ordenes que se pueden asociar son solo de la tabla sys_ordenes_costo». «Las ordenes de sys_ordenes_costo son las unicas que asignamos, la otra tabla de ordenes pertences a una version de legacy que solo usamos para consuktar ordenes viejas». Opción «2»: solo consulta histórica; asignar y revertir exclusivamente órdenes actuales.
S6 «1. Permiso adicional administrable (recomendado)». Para anular con órdenes de costo asociadas, exigir al usuario autenticado `anule` y `anule-with-cost`, además del motivo obligatorio.
S7 «1. Lista de Helpdesk (recomendada)». Nuevas cargas de Impresos: PDF, JPEG, PNG, WebP, GIF, DOC, DOCX, XLS y XLSX; un archivo por selección y límite de 10 MB.
## Tasks
- [x] T1 S2 Caracterización de acciones PHP y vistas (delegada por contexto legacy, db220b7).
- [x] T2 S1-S4 Listado, permisos y cabecera (delegada por contexto acumulado, 71d60e0).
- [x] T3 S1-S5 Detalles, costos y cálculos (delegada por contexto acumulado, b180a18).
- [x] T4 S1-S6 Órdenes, anulación, duplicación y reemplazo (delegada por contexto acumulado, b162291).
- [x] T5 S1-S7 Impresión, soportes y verificación integral (delegada por contexto acumulado; commits 7663a35, 1bbadab; SQL 025 pendiente de ejecución manual).
## Log
L1 @sonoffice-legacy-migration procedamos a migrar el ppto de impresos. ya sabes,no inventes nada, test unitarios a cada accion etc.
L2 Rama de Impresos (Recommended). Entregas locales T1 → T2 → T3 → T4 → T5. No publicar.
L3 db220b7: 26 PHP y 4 JS aprobadas, typecheck correcto. Datos y cargas simulados. Evaluación alta, consentimiento pendiente. T2 sigue sin implementar.
L4 «Revisar este cambio». db220b7: consentimiento concedido, revisión aprobada y cerrada con cinco observaciones no bloqueantes. Al imprimir orden aumentan ambos contadores.
L5 2026-12-14: «debes respetar la linea grafica y funcional de los modulos ya migrados, no debes cambiar la linea grafica y funcional de los modulos ya migrados, si el modulo que se esta migrando tiene una linea grafica y funcional diferente a los modulos ya migrados debes preguntar al usuario si desea mantener la linea grafica y funcional del modulo legacy o si desea cambiarla para que sea consistente con los modulos ya migrados . fijate en los pptos ya migrados, el listado, filtros, acciones, etc»
L6 2026-12-14: «Migrado, IVA protegido (Recommended)». T2: corregida elegibilidad de Editar por equipo; pendiente alinear interfaz y verificar protección fiscal.
L7 71d60e0: 18 pruebas de aplicación y typecheck correctos, comparación estática de registros y 24 rechazos fiscales sin escrituras simuladas. Evaluación media under_budget desde db220b7. SQL 022 manual, navegador y BD real pendientes.
L8 2026-12-14: «fijate como funciona los demas pptos migrados, las ordenes que se pueden asociar son solo de la tabla sys_ordenes_costo». Pausa «3» aclarada: «Las ordenes de sys_ordenes_costo son las unicas que asignamos, la otra tabla de ordenes pertences a una version de legacy que solo usamos para consuktar ordenes viejas». Confirmación final «2».
L9 2026-12-18: «Continuar sin reportar». Revisión de 71d60e0 omitida tras bloqueo al seleccionar archivos; no aprobada. Sin operaciones en GitHub.
L10 b180a18: 27 PHP, 4 JS, 40 de aplicación y typecheck correctos. Confirmación y reversión tras cambio de IVA corregidas y verificadas de forma independiente. SQL 023 manual. Riesgo alto por saldos, permisos y concurrencia. Revisión pendiente.
L11 «Reportar y continuar», luego «No usar mi sesión». Sin acceso a GitHub. Revisión de b180a18 omitida, no aprobada. Las revisiones de cabecera y costos solicitaron corrección sin que se recuperara el detalle de los hallazgos.
L12 2026-12-14: «1. Permiso adicional administrable (recomendado)». Sustituir la comprobación de existencia de usuarios fijos del legacy por ambos permisos del actor al anular con costos. Validar rechazos sin escrituras.
L13 b162291: 12 pruebas fallaron antes de implementar; 52 de aplicación, 27 PHP y 4 JS aprobadas. Typecheck correcto. Trece comparaciones sin cambios y rechazos sin escrituras simuladas. SQL 024 manual. Riesgo alto por permisos, saldos y concurrencia; revisión pendiente.
L14 «Reportar y continuar», luego «No usar mi sesión». No se accedió a GitHub. Revisión de b162291 omitida tras solicitud de corrección sin detalle recuperable. No equivale a aprobación.
L15 2026-12-14: «1. Lista de Helpdesk (recomendada)». Para las nuevas cargas, sustituir la libertad de extensiones del legacy por la lista elegida, sin modificar los otros presupuestos.
L16 2026-12-22: T5 imprime presupuesto y orden; la orden excluye SPA e IVA SPA, ambas cuentas incrementan una vez, se conservan estados protegidos. Soportes con auth y `EXTERNAL_PRODUCTION_SUPPORT_DIR`, lista Helpdesk solo en altas, histórico descargable. PHP legacy 27, JS legacy 4, aplicación 62, `npm run typecheck`, `git diff --check` aprobados. Verificación independiente no encontró blocker reproducible, pero BD, roles, almacenamiento reales y navegador no se ejecutaron. Revisiones locales T5: passive under_budget; risk base b162291. Commits 7663a35 y 1bbadab. SQL 025 pendiente de aplicación manual.
