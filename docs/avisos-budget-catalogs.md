# Catálogos de detalle de Avisos

El formulario consulta `GET /api/budgets/avisos/options/detail-types` y
`GET /api/budgets/avisos/options/units`. Estos catálogos replican directamente
los valores hardcodeados que expone el formulario legacy `V_Form_New.php` y no
dependen de filas opcionales de `sys_parameter`.

Tipos: `0` Publicación, `1` Preventa cuota fija y `2` Preventa consumo.

Unidades: `1` BTL, `2` MEDIOS, `3` PRODUCCIÓN, `4` DIGITAL, `5` DISEÑO y
`6` SISTEMAS.

Los días de publicación se capturan como selección múltiple de fechas y se
persisten en `det_avisos.detavi_fechinser` separados por coma, igual que el
datepicker multidate legacy. `detavi_numavisos` se mantiene sincronizado con la
cantidad de fechas seleccionadas.
