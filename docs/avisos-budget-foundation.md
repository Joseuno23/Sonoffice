# Fundación de Presupuestos de Avisos tipo 1

Esta unidad agrega únicamente contratos y configuración base. No crea endpoints,
menús, acciones, seeds ni cambios de esquema: esos entregables pertenecen a las
unidades posteriores de API y UI.

## Configuración financiera por ambiente

La API exige que `sys_parameter` tenga una sola fila válida por clave para el
scope `avisos`. Se aceptan los nombres normalizados equivalentes siguientes:

| Concepto | Clave canónica recomendada |
|---|---|
| IVA | `presup_avisos_iva` |
| SPA | `presup_avisos_spa` |
| IVA SPA | `presup_avisos_iva_spa` |
| SPA especial | `presup_avisos_special_spa` |

También se reconocen los alias `avisos_*` y las variantes de separadores/caso que
ya soporta el lector compartido. Los valores se leen desde la base de datos; no
hay fallback en código para IVA, SPA, IVA SPA ni SPA especial. Si falta una clave,
hay más de una coincidencia o el valor no es numérico, la configuración se rechaza.

Cada ambiente debe replicar estas cuatro claves y sus valores aprobados mediante
el mecanismo operativo vigente para `sys_parameter`. No se agrega SQL en esta
unidad porque no se crea una columna ni se puede inventar el valor de negocio de
ningún parámetro. La aplicación posterior debe documentar el SQL idempotente de
los registros si el equipo decide versionarlos como configuración.

## Contrato congelado

El módulo usa tipo de presupuesto `1`, documento `aviso`, módulo de relaciones `1`
y conserva en sus tipos únicamente campos respaldados por las columnas/proyecciones
legacy confirmadas, incluidos `idCopy`, `ordenCosto`, `valorAsignadoOc` y el
indicador de cabecera `incentivoXServicio`. No se agregan snapshots ni campos de
incentivo de `det_avisos`, y no se habilita su creación.
Las fechas de facturación se mantienen separadas: `psav_fechafactprov` se expone
como `fechaFacturacionProveedor` y `psav_fechfact` como `fechaFacturacion`; no se
asume que ambas representen el mismo dato.
Los estados base quedan identificados como activo `1`, impreso `5`, nota crédito
`47` y anulado `9999`; `4`, `38` y `7` permanecen bloqueados hasta la matriz de
transiciones del slice API. No habilita alta, edición ni endpoint para agregar
incentivos.
