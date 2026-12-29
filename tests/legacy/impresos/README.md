# Caracterización de Impresos (módulo 9)

Desde la raíz del repositorio, sin servidor, instalación ni conexión a una base de datos:

```sh
/Applications/XAMPP/xamppfiles/bin/php tests/legacy/impresos/run.php
node --test tests/legacy/impresos/*.test.mjs
```

Resultado observado: 26 casos PHP y 4 JavaScript correctos. Una expectativa incorrecta en `DeleteDetailOc` hizo fallar la ejecución PHP con `expected {"imp_total":0}, got {"imp_valor":0}`. La prueba corregida verifica las dos últimas actualizaciones en orden. No se cambió el código productivo.

## Evidencia para comparar la migración

Use `fixtures.json` como datos sintéticos compartidos, no como configuración. `header` y `detail` son entradas; `listing` representa una fila proyectada; `cost` y `link` describen la OC y su relación. Compare los resultados de la implementación nueva con `totals` y `special` sin importar el entorno de pruebas PHP.

| Fuente en `Erp/application` | Comportamiento observado |
| --- | --- |
| `controllers/Managerbudget/C_Ppto.php`, `models/Managerbudget/M_Manager.php`, `core/VS_Model.php` | Listado con filtros y acciones por estado, catálogos, cabecera y orden separadas, consecutivo tras alta correcta, detalle y reversa por crédito, copias, impresión y adjuntos. |
| `core/VS_Controller.php` y acciones de OC | El cobro completo cambia a estado 8; liberar saldo reabre en 27. Reemplazar transfiere la relación, duplicar no. |
| `Anule` y `AnulePpto` | Sin OC se usa consecutivo y solo se desvincula la orden si existe preorden. Con OC se exige motivo, se libera el cobro sin borrar el detalle y se pasa `false` como consecutivo. La consulta de autorización cuenta usuarios, no valida al solicitante. No es un control de seguridad para reutilizar. |
| `views/Managerbudget/Ppto/Impreso/V_Form_New.php` y `V_Form_Update.php` | Para 10 000 de valor, 10 % de descuento e IVA de 19 %, el total es 11 781 con SPA de 10 %. El cliente 1339 usa 6 % y el total es 11 352,60. Al cambiar SPA solo edición recalcula inmediatamente. |
| `Impreso/V_Print.php` e `Interna/V_Panel.php` | La orden muestra 10 710 sin SPA, observación e historial propios. Se prueba la apertura desde el panel y la actualización independiente de contadores. |

## Límites

`harness.php` ejecuta el controlador en memoria sin la inclusión del cargador externo. Registra llamadas del constructor de consultas, vistas y escrituras solicitadas. Simula sesión, crédito, carga de archivos, resultados SQL, agregados y consecutivos. El límite entre OC antiguas y nuevas es sintético. No comprueba el motor SQL, concurrencia, permisos reales, almacenamiento ni transacciones efectivas. Las fechas generadas no se comparan con el reloj.

Se renderiza la impresión PHP. Para formularios y panel, `views.test.mjs` ejecuta funciones originales aisladas con controles y solicitudes simulados, sin navegador ni complementos. No se comprueba la composición visual ni el envío de un formulario completo. La última prueba PHP comprueba el HTTP 411 al finalizar el proceso porque el controlador llama a `exit()`.
