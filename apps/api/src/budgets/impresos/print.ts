import { PoolConnection, RowDataPacket as Row } from 'mysql2/promise';
import { BudgetError, DOCUMENT, MODULE_ID } from './impresos.repository';
import { writeOne } from './operations';

// M_Manager::UpdateStatusPpto, case 9.
const protectedStates = new Set([4,38,9999,47,7]);

function amounts(row:Row, order:boolean) {
  const value = Number(row.imp_valor);
  const discountRate = Number(row.imp_desc);
  const taxRate = Number(row.imp_iva);
  const discount = value * discountRate / 100;
  const net = value - discount;
  const tax = net * taxRate / 100;
  const common = {value,discountRate,discount,net,taxRate,tax};
  if (order) return common;
  const spaRate = Number(row.imp_spa);
  const spaTaxRate = Number(row.imp_ivaspa);
  const spa = net * spaRate / 100;
  return {...common,spaRate,spaTaxRate,spa,spaTax:spa * spaTaxRate / 100};
}

export async function printDocument(c:PoolConnection,row:Row,user:number,order:boolean) {
  const id = Number(row.imp_id);
  const [orders] = await c.execute<Row[]>(`SELECT ord_id,num_impresiones,ord_observacion FROM ordenes
    WHERE doc_id=? AND tpo_doc=? FOR UPDATE`,[id,DOCUMENT]);
  const linked = orders[0];
  if (order && (orders.length!==1 || !(Number(linked.ord_id)>0))) {
    throw new BudgetError('No se encontró una orden única para el presupuesto.');
  }
  const [[header]] = await c.execute<Row[]>(`SELECT im.imp_fecha fecha,im.imp_numorden orden,
    im.imp_numcotizacion cotizacion,c.nombre cliente,c.documento,p.nombre proveedor,p.documento nit_proveedor,
    ca.camp_nombre campana,pr.pdcl_nombre producto,s.nombre servicio,CONCAT_WS(' ',u.usr_nombre,u.usr_apellido) usuario
    FROM impresos im LEFT JOIN sys_clients c ON c.id_client=im.pvcl_id_clie
    LEFT JOIN sys_clients p ON p.id_client=im.pvcl_id_prov LEFT JOIN cat_campanas ca ON ca.camp_id=im.camp_id
    LEFT JOIN usuarios u ON u.usr_id=im.usr_id LEFT JOIN cat_prodsclies pr ON pr.pdcl_id=im.pdcl_id
    LEFT JOIN sys_tipo_servicio s ON s.id_tipo_servicio=im.tpsv_id WHERE im.imp_id=?`,[id]);
  if (!header) throw new BudgetError('Presupuesto no encontrado.');
  const [details] = await c.execute<Row[]>(`SELECT d.dimp_id,e.elem_nombre elemento,c.concp_nmb concepto,
    d.dimp_material,d.dimp_tamano,d.dimp_pagina,d.dimp_area_impresion,d.dimp_tintas,d.dimp_acabados,
    d.dimp_cantidad,d.dimp_valor,d.dimp_total,d.dimp_observacion FROM det_impresos d
    LEFT JOIN cat_elementos e ON e.elem_id=d.elemento_id LEFT JOIN cat_concepto c ON c.concp_id=d.concp_id
    WHERE d.imp_id=? ORDER BY d.dimp_id`,[id]);
  const [[billing]] = await c.execute<Row[]>(`SELECT nit,razon_social_emisor razonSocial,nombre_comercial_emisor nombreComercial,
    direccion_emisor direccion,ciudad_emisor ciudad,telefono_emisor telefono,digito_verificacion_emisor dv FROM sys_data_billing LIMIT 1`);
  let invoice = null;
  let note = row.imp_observacion;
  if (order) {
    const [history] = await c.execute<Row[]>('SELECT texto FROM sys_historial_orden WHERE id_orden=?',[linked.ord_id]);
    note = [linked.ord_observacion,...history.map(item=>item.texto)].filter(Boolean).join('\n');
  } else {
    const [[bill]] = await c.execute<Row[]>(`SELECT f.consecutivo FROM factura_presup fp JOIN facturacion f
      ON f.factura_id=fp.factura_id WHERE fp.id_doc=? AND fp.modulo_id=? LIMIT 1`,[id,MODULE_ID]);
    invoice = bill?.consecutivo ?? null;
  }
  const values = amounts(row,order);
  const total = order ? values.net + values.tax : Number(row.imp_total);
  const previous = Number(order ? linked.num_impresiones : row.num_impresiones);
  const state = Number(row.est_id);
  await writeOne(c,'UPDATE impresos SET usr_mod=?,num_impresiones=?,est_id=? WHERE imp_id=?',
    [user,Number(row.num_impresiones)+1,protectedStates.has(state)?state:5,id]);
  if (order) await writeOne(c,'UPDATE ordenes SET num_impresiones=? WHERE ord_id=? AND doc_id=? AND tpo_doc=?',
    [previous+1,linked.ord_id,id,DOCUMENT]);
  return {id,order,orderId:linked?.ord_id,duplicate:previous>=0,header,billing,details,note,invoice,amounts:values,total};
}
