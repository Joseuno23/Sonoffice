# Fundación de Presupuestos de Avisos tipo 1

Esta unidad agrega únicamente contratos y configuración base. No crea endpoints,
menús, acciones, seeds ni cambios de esquema: esos entregables pertenecen a las
unidades posteriores de API y UI.

## Configuración financiera por ambiente

La API exige que `sys_parameter_scoped` tenga una sola fila válida por clave para el
scope `avisos`. El seed 019 copia IVA, SPA e IVA SPA desde las columnas existentes de
`sys_parameter`; si una fuente falta, el endpoint reporta la configuración faltante.

| Concepto | Clave canónica recomendada |
|---|---|
| IVA | `iva` |
| SPA | `spa` |
| IVA SPA | `iva_spa` |
| SPA especial | `special_spa` |

También se reconocen alias y variantes de separadores/caso que ya soporta el lector
compartido. Los valores se leen desde la base de datos; no hay fallback en código para
IVA, SPA, IVA SPA ni SPA especial. Si falta una clave, hay más de una coincidencia o el
valor no es numérico, la configuración se rechaza. `special_spa_client_id` identifica
el cliente de la regla especial; no se requiere una lista de servicios porque el legacy
aplica la excepción por cliente.

Cada ambiente debe ejecutar, después del DDL 018, `database/sql/019_seed_avisos_scoped_defaults.sql`
o su copia operativa en `docs/sql/019_seed_avisos_scoped_defaults.sql`. El valor especial 5%
y el cliente 1339 quedan versionados como configuración respaldada por `V_Form_New.php`.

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
