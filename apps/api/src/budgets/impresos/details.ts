import {PoolConnection, ResultSetHeader, RowDataPacket} from 'mysql2/promise';
import {BudgetError, MODULE_ID, totals} from './impresos.repository';

export const detailMessages = {
  'detail-list':'Detalles consultados.', 'detail-add':'Detalle agregado.',
  'detail-edit':'Detalle actualizado.', 'detail-delete':'Detalle eliminado.',
  'cost-search':'Orden consultada.', 'cost-assign':'Costo asignado.', 'cost-reverse':'Asignación revertida.',
};

// V_Form_Update uses numbered units, not the free-form units in old records.
const units = ['BTL','MEDIOS','PRODUCCIÓN','DIGITAL','DISEÑO','SISTEMAS'].map((label,i)=>({id:i+1,label}));
const columns = ['elemento_id','concp_id','unidad','dimp_cantidad','dimp_tintas','dimp_area_impresion',
  'dimp_area_visual','dimp_distribucion','dimp_acabados','dimp_material','dimp_tamano','dimp_pagina',
  'dimp_observacion','dimp_valor','dimp_total'];
type Input = Record<string,unknown>;
type Row = RowDataPacket;
const unavailable = 'El detalle no está disponible. Actualiza la consulta.';
const readOnly = 'Las órdenes históricas son de solo consulta.';

function numeric(value:unknown, integer=false) {
  if (!['number','string'].includes(typeof value) || !/^\d+(\.\d+)?$/.test(String(value)) ||
      !Number.isFinite(Number(value)) || (integer && (!Number.isSafeInteger(Number(value)) || !Number(value)))) {
    throw new BudgetError('Revisa los valores numéricos del detalle.');
  }
  return Number(value);
}

async function values(c:PoolConnection,input:Input,assigned?:number) {
  const element = numeric(input.elemento_id,true), concept = numeric(input.concp_id,true);
  const unit = numeric(input.unidad,true), quantity = numeric(input.dimp_cantidad,true);
  const price = numeric(input.dimp_valor);
  const texts = columns.slice(4,-2).map(key => ['string','number'].includes(typeof input[key]) ? String(input[key]) : '');
  if (!texts[0].trim()) throw new BudgetError('Indica las tintas.');
  const [[match]] = await c.execute<Row[]>(`SELECT elem_id FROM cat_elementos JOIN cat_concepto ON concp_id=?
    WHERE elem_id=? FOR UPDATE`,[concept,element]);
  if (!match || !units.some(item=>item.id===unit)) throw new BudgetError('Selección de catálogo inválida.');
  return [element,concept,unit,quantity,...texts,price,assigned ?? quantity*price];
}

async function insert(c:PoolConnection,budget:number,input:Input,order?:number,assigned?:number) {
  const data = await values(c,input,assigned);
  const names = order ? [...columns,'ordcos_id','valor_asignado_oc'] : columns;
  const [result] = await c.execute<ResultSetHeader>(`INSERT INTO det_impresos (imp_id,dimp_fecha,${names.join(',')})
    VALUES (?,CURDATE(),${names.map(()=>'?').join(',')})`,[budget,...data,...(order?[order,assigned]:[])]);
  return numeric(result.insertId,true);
}

async function list(c:PoolConnection,budget:number,cutoff:number,input:Input,actions:Set<string>) {
  const one = input.dimp_id !== undefined;
  const [details] = await c.execute<Row[]>(`SELECT d.*,e.elem_nombre elemento,c.concp_nmb concepto,
    (SELECT MIN(o.id_orden) FROM sys_oc_ppto o WHERE o.id_ppto=d.imp_id AND o.modulo=? AND o.id_detalle_ppto=d.dimp_id) linked
    FROM det_impresos d LEFT JOIN cat_elementos e ON e.elem_id=d.elemento_id
    LEFT JOIN cat_concepto c ON c.concp_id=d.concp_id WHERE d.imp_id=? ${one?'AND d.dimp_id=?':''} ORDER BY d.dimp_id`,
    [MODULE_ID,budget,...(one?[numeric(input.dimp_id,true)]:[])]);
  if (one && !details.length) throw new BudgetError(unavailable);
  const rows = details.map(row=>{
    const order = Number(row.ordcos_id) || Number(row.linked);
    return order ? {...row,ordcos_id:order,historical:order<=cutoff || (!!row.linked && Number(row.linked)<=cutoff)} : row;
  });
  const [elements] = await c.execute<Row[]>('SELECT elem_id id,elem_nombre label FROM cat_elementos ORDER BY elem_nombre');
  const [concepts] = await c.execute<Row[]>('SELECT concp_id id,concp_nmb label FROM cat_concepto ORDER BY concp_nmb');
  return {rows,elements,concepts,units,actions:[...actions]};
}

export async function checkCredit(c:PoolConnection,client:number,excluded:string,additional=0) {
  const [[row]] = await c.execute<Row[]>(`SELECT id_status,total_credito,total_recaudado,total_retencion FROM sys_clients
    WHERE id_client=? AND cliente=1 FOR UPDATE`,[client]);
  if (!row || [9999,4].includes(Number(row.id_status))) throw new BudgetError('El cliente está inactivo.');
  if (!(Number(row.total_credito)>0)) return;
  if (!excluded) throw new BudgetError('Falta configurar las exclusiones de crédito.');
  const ids = excluded.split(',').map(value=>numeric(value,true));
  const params = ids.map(()=>'?').join(',');
  const [[balance]] = await c.execute<Row[]>(`SELECT COALESCE((SELECT SUM(total) FROM all_presup
    WHERE id_cliente=? AND estado NOT IN (9999,47) AND id_servicio NOT IN (${params})),0) +
    COALESCE((SELECT SUM(total)-SUM(cobrado) FROM sys_orden_costos WHERE id_cliente=? AND id_estado NOT IN (4,8)
    AND id_servicio NOT IN (${params})),0) debt`,[client,...ids,client,...ids]);
  if (Number(balance.debt)+additional-Number(row.total_recaudado)-Number(row.total_retencion)>Number(row.total_credito)) {
    throw new BudgetError('El cliente supera el límite de crédito. Comunícate con contabilidad.');
  }
}

export async function loadOrder(c:PoolConnection,b:Row,id:number,historical:boolean,reverse=false,replacing=false) {
  const [[row]] = await c.execute<Row[]>(historical ? `SELECT ordcos_id id_orden,est_id id_estado,tpo_presup tipo_ppto,
    pvcl_id_clie id_cliente,pvcl_id_prov id_proveedor,ordcos_iva iva,tipo FROM ord_costos WHERE ordcos_id=?` :
    `SELECT id_orden,id_estado,tipo_ppto,id_cliente,id_proveedor,porc_iva iva,tipo,valor,notas FROM sys_orden_costos WHERE id_orden=? FOR UPDATE`,[id]);
  if (!row || Number(row.id_orden)!==id) throw new BudgetError('La orden no existe.');
  const [cancelled,closed,pending] = historical ? [9999,39,38] : [4,8,25];
  const state = Number(row.id_estado);
  if (state===cancelled) throw new BudgetError('La orden está anulada.');
  if (state===pending && !replacing) throw new BudgetError('La orden espera un reemplazo.');
  if (state===closed && !reverse) throw new BudgetError('La orden está finalizada.');
  if (Number(row.id_cliente)!==Number(b.pvcl_id_clie)) throw new BudgetError('La orden pertenece a otro cliente.');
  if (Number(row.id_proveedor)!==Number(b.pvcl_id_prov)) throw new BudgetError('La orden pertenece a otro proveedor.');
  if (row.tipo==='I' || (Number(row.tipo_ppto) && Number(row.tipo_ppto)!==MODULE_ID)) throw new BudgetError('Tipo de orden incompatible.');
  if (!reverse && Number(row.iva)!==Number(b.imp_iva)) throw new BudgetError('El IVA de la orden no coincide con el presupuesto.');
  return row;
}

async function search(c:PoolConnection,b:Row,id:number,historical:boolean) {
  await loadOrder(c,b,id,historical);
  const [rows] = await c.execute<Row[]>(historical ? `SELECT ordcos_id id_orden,dordcos_id id_detalle,dordcos_detalle detalle,
    dordcos_total total,0 total_cobrado FROM det_ordcostos WHERE ordcos_id=?` :
    `SELECT id_orden,id_detalle,detalle,total,total_cobrado FROM sys_detalle_costo WHERE id_orden=?`,[id]);
  return {historical,items:rows.map(row=>({...row,available:Number(row.total)-Number(row.total_cobrado)}))};
}

export async function lockCost(c:PoolConnection,order:number,item:number) {
  const [[cost]] = await c.execute<Row[]>(`SELECT id_orden,id_detalle,total,total_cobrado FROM sys_detalle_costo
    WHERE id_orden=? AND id_detalle=? FOR UPDATE`,[order,item]);
  if (!cost || Number(cost.id_orden)!==order || Number(cost.id_detalle)!==item) throw new BudgetError(unavailable);
  return cost;
}

export async function changeCost(c:PoolConnection,b:Row,input:Input,cutoff:number,link?:Row) {
  const order = numeric(input.ordcos_id,true);
  if (order<=cutoff) throw new BudgetError(readOnly);
  const item = numeric(link ? link.id_detalle_orden : input.detalle_orden,true);
  const amount = numeric(link ? link.cobrado_item : input.valor_asignado_oc);
  if (!(amount>0) || !Number.isSafeInteger(Number((amount*100).toFixed(6)))) throw new BudgetError('Valor de asignación inválido.');
  const header = await loadOrder(c,b,order,false,!!link);
  const cost = await lockCost(c,order,item);
  const [charges] = await c.execute<Row[]>(`SELECT cobrado_item FROM sys_oc_ppto WHERE id_orden=? AND nota_credito=0 FOR UPDATE`,[order]);
  const delta = link ? -amount : amount;
  const charged = Number((charges.reduce((sum,r)=>sum+Number(r.cobrado_item),0)+delta).toFixed(2));
  const line = Number((Number(cost.total_cobrado)+delta).toFixed(2));
  const remaining = Number((Number(header.valor)-charged).toFixed(2));
  if (!(line>=0 && line<=Number(cost.total) && remaining>=0 && charged>=0)) throw new BudgetError('Saldo insuficiente. Actualiza la consulta.');
  const detail = link ? link.id_detalle_ppto : await insert(c,b.imp_id,input,order,amount);
  await c.execute('UPDATE sys_detalle_costo SET total_cobrado=? WHERE id_orden=? AND id_detalle=?',[line,order,item]);
  if (link) {
    const [deleted] = await c.execute<ResultSetHeader>(`DELETE FROM sys_oc_ppto WHERE id_ppto=? AND modulo=? AND id_detalle_ppto=?
      AND id_orden=? AND id_detalle_orden=?`,[b.imp_id,MODULE_ID,detail,order,item]);
    if (deleted.affectedRows!==1) throw new BudgetError(unavailable);
  } else {
    await c.execute(`INSERT INTO sys_oc_ppto (id_orden,id_ppto,id_detalle_ppto,id_detalle_orden,modulo,cobrado_item)
      VALUES (?,?,?,?,?,?)`,[order,b.imp_id,detail,item,MODULE_ID,amount]);
  }
  let state = Number(header.id_estado);
  if (!link && remaining===0) state=8;
  if (link && state===8 && remaining>0) state=27;
  await c.execute('UPDATE sys_orden_costos SET cobrado=?,faltante=?,id_estado=? WHERE id_orden=?',[charged,remaining,state,order]);
}

async function changeExisting(c:PoolConnection,b:Row,action:string,input:Input,cutoff:number) {
  const id = numeric(input.dimp_id,true);
  const [[row]] = await c.execute<Row[]>(`SELECT imp_id,dimp_id,ordcos_id,valor_asignado_oc FROM det_impresos
    WHERE imp_id=? AND dimp_id=? FOR UPDATE`,[b.imp_id,id]);
  if (!row || Number(row.imp_id)!==Number(b.imp_id) || Number(row.dimp_id)!==id) throw new BudgetError(unavailable);
  const [links] = await c.execute<Row[]>(`SELECT id_ppto,modulo,id_detalle_ppto,id_orden,id_detalle_orden,cobrado_item,nota_credito
    FROM sys_oc_ppto WHERE id_detalle_ppto=? AND modulo=? FOR UPDATE`,[id,MODULE_ID]);
  if (action==='cost-reverse') {
    const [link] = links;
    if (links.length!==1 || Number(link.id_ppto)!==Number(b.imp_id) || Number(link.modulo)!==MODULE_ID ||
        Number(link.id_detalle_ppto)!==id || Number(link.id_orden)!==Number(row.ordcos_id) ||
        Number(link.id_orden)!==Number(input.ordcos_id) || Number(link.cobrado_item)!==Number(row.valor_asignado_oc) ||
        Number(link.nota_credito || 0)!==0) throw new BudgetError(unavailable);
    await changeCost(c,b,input,cutoff,link);
  } else if (links.length || Number(row.ordcos_id) || Number(row.valor_asignado_oc)) {
    throw new BudgetError('El detalle está asociado a una orden de costo.');
  }
  if (action==='detail-edit') {
    const data = await values(c,input);
    await c.execute(`UPDATE det_impresos SET ${columns.map(name=>name+'=?').join(',')} WHERE imp_id=? AND dimp_id=?`,[...data,b.imp_id,id]);
  } else {
    await c.execute('DELETE FROM det_impresos WHERE imp_id=? AND dimp_id=?',[b.imp_id,id]);
  }
}

export async function costRules(c:PoolConnection) {
  const [rules] = await c.execute<Row[]>(`SELECT parameter_name name,parameter_value value FROM sys_parameter_scoped
    WHERE module_code='impresos' AND parameter_name IN ('oc_old','credit_exclusions') FOR UPDATE`);
  const config = Object.fromEntries(rules.map(r=>[r.name,r.value]));
  return {cutoff:numeric(config.oc_old,true),excluded:config.credit_exclusions};
}

export async function processDetails(c:PoolConnection,b:Row,action:string,input:Input,actions:Set<string>) {
  const {cutoff,excluded} = await costRules(c);
  if (action==='detail-list') return list(c,b.imp_id,cutoff,input,actions);
  if (action==='cost-search') {
    const order = numeric(input.ordcos_id,true);
    return search(c,b,order,order<=cutoff);
  }
  if (action.startsWith('detail-') && (Number(input.ordcos_id) || Number(input.valor_asignado_oc) || input.detalle_orden)) {
    throw new BudgetError('Utiliza la asignación de costos.');
  }
  if (action==='detail-add') await insert(c,b.imp_id,input);
  else if (action==='cost-assign') await changeCost(c,b,input,cutoff);
  else await changeExisting(c,b,action,input,cutoff);
  const result = await totals(c,b.imp_id,Number(b.imp_desc),Number(b.imp_iva),Number(b.imp_spa),Number(b.imp_ivaspa));
  await c.execute('UPDATE impresos SET imp_valor=?,imp_total=? WHERE imp_id=?',[result.value,result.total,b.imp_id]);
  if (action==='detail-add' || action==='detail-edit') await checkCredit(c,b.pvcl_id_clie,excluded);
  return result;
}
