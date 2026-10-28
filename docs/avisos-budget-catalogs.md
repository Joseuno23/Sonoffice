# Catálogos de detalle de Avisos

El formulario consulta `GET /api/budgets/avisos/options/detail-types` y
`GET /api/budgets/avisos/options/units`. Los valores se leen desde `sys_parameter`
como JSON, sin duplicar en frontend ni backend el catálogo de negocio legacy.

Las claves esperadas son `presup_avisos_detail_types` y `presup_avisos_units`, con
un valor como `[ { "id": 0, "label": "..." } ]`. Si una clave no existe, el
endpoint devuelve un catálogo vacío y el ambiente debe completar la configuración
aprobada; no se agrega un fallback inventado ni se ejecuta SQL mutante.

Los días de publicación se capturan como selección múltiple de fechas y se
persisten en `det_avisos.detavi_fechinser` separados por coma, igual que el
datepicker multidate legacy. `detavi_numavisos` se mantiene sincronizado con la
cantidad de fechas seleccionadas.
