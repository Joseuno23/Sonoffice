import {PoolConnection, ResultSetHeader, RowDataPacket as Row} from 'mysql2/promise';
import {BudgetError, DOCUMENT, editable, MODULE_ID, numbered} from './impresos.repository';
import {changeCost, checkCredit, costRules, loadOrder, lockCost} from './details';

export const messages = {
  'add-order':'Orden actualizada.',
  'view-anule':'Anulación consultada.',
  anule:'Presupuesto anulado.',
  duplicate:'Presupuesto duplicado.',
  replace:'Presupuesto reemplazado.',
};

export function available(row:Row, permissions:Set<string>, linked:boolean) {
  const state = Number(row.est_id);
  const actions = ['duplicate'];
  if (editable(row)) actions.unshift('edit');
  if (state===9999) actions.push('view-anule');
  if (state===47) actions.push('replace');
  if (state===1 || state===5) actions.push('add-order');
  if ((editable(row) || state===5) && (!linked || permissions.has('anule-with-cost'))) actions.push('anule');
  if (state!==9999 || permissions.has('view-anule')) actions.push('print','print-order');
  if (state!==9999) actions.push('support');
  return actions.filter(action=>permissions.has(action));
}

const inconsistent = 'La asociación de costos no coincide. Actualiza la consulta.';

export async function writeOne(c:PoolConnection, sql:string, values:(string|number)[]) {
  const [result] = await c.execute<ResultSetHeader>(sql,values);
  if (result.affectedRows!==1) throw new BudgetError('El registro cambió. Actualiza la consulta.');
  return result.insertId;
}

async function actorName(c:PoolConnection,user:number) {
  const [[actor]] = await c.execute<Row[]>('SELECT name FROM sys_users WHERE id_users=?',[user]);
  if (!actor?.name) throw new BudgetError('No se encontró el usuario de la sesión.');
  return actor.name;
}

async function ordinaryCancellation(c:PoolConnection,id:number,user:number) {
  const [orders] = await c.execute<Row[]>('SELECT ord_id,id_preorden FROM ordenes WHERE doc_id=? AND tpo_doc=? FOR UPDATE',[id,DOCUMENT]);
  for (const order of orders) {
    if (!(Number(order.id_preorden)>0)) continue;
    await writeOne(c,'UPDATE ordenes SET doc_id=NULL WHERE ord_id=? AND doc_id=? AND tpo_doc=?',[order.ord_id,id,DOCUMENT]);
    // C_Ppto::Anule uses ord_id as the pre-order key, not id_preorden.
    await writeOne(c,'UPDATE pre_orden_impreso SET ppto=NULL,est_id=5,anulado=1 WHERE imp_id=? AND ppto=?',[order.ord_id,id]);
    const text = `${await actorName(c,user)}. Anulo el presupuesto N°${id} asociado a esta orden `;
    await writeOne(c,`INSERT INTO sys_historial_orden (texto,id_usuario,fecha,id_orden)
      VALUES (CONCAT(NOW(),' ',?),?,NOW(),?)`,[text,user,order.ord_id]);
  }
  await numbered(c,'anulacion_ppto',async number=>{
    await writeOne(c,`UPDATE impresos SET est_id=9999,usr_mod=?,fecha_anulacion=CURDATE(),consecutivo_anulacion=?
      WHERE imp_id=?`,[user,number,id]);
  });
}

function ownedLinks(details:Row[],links:Row[],id:number,cutoff:number,replacing:boolean) {
  const byDetail = new Map<number,Row>();
  for (const link of links) {
    const key = Number(link.id_detalle_ppto);
    if (Number(link.id_orden)<=cutoff) throw new BudgetError('Las órdenes históricas son de solo consulta.');
    if (Number(link.id_ppto)!==id || Number(link.modulo)!==MODULE_ID || byDetail.has(key) ||
        !(Number(link.cobrado_item)>0) || (!replacing && Number(link.nota_credito || 0)!==0)) throw new BudgetError(inconsistent);
    byDetail.set(key,link);
  }
  let matched = 0;
  for (const detail of details) {
    const link = byDetail.get(Number(detail.dimp_id));
    if (Number(detail.imp_id)!==id || Number(detail.ordcos_id || 0)!==Number(link?.id_orden || 0) ||
        Number(detail.valor_asignado_oc || 0)!==Number(link?.cobrado_item || 0)) throw new BudgetError(inconsistent);
    if (link) matched++;
  }
  if (matched!==links.length) throw new BudgetError(inconsistent);
  return byDetail;
}

async function cancelCharges(c:PoolConnection,b:Row,user:number,links:Row[],cutoff:number,reason:string) {
  if (!reason || reason==='0') throw new BudgetError('Indica el motivo de anulación.');
  const orders = new Set<number>();
  for (const link of links) {
    const order = Number(link.id_orden);
    await changeCost(c,b,{ordcos_id:order},cutoff,link);
    orders.add(order);
  }
  const note = `Presupuesto anulado por ${await actorName(c,user)}. Cobraba las ordenes ${[...orders].join(',')}. Motivo: ${reason}`;
  await writeOne(c,`UPDATE impresos SET est_id=9999,usr_mod=?,fecha_anulacion=CURDATE(),consecutivo_anulacion=?,
    imp_observacion=? WHERE imp_id=?`,[user,0,note,b.imp_id]);
}

async function copyBudget(c:PoolConnection,b:Row,user:number,details:Row[],links:Map<number,Row>,replace:boolean) {
  const source = Number(b.imp_id);
  const verb = replace?'Reemplazo':'Duplicado';
  const note = `${replace?'':b.imp_observacion ?? ''} ${verb} del Presupuesto ${source}`;
  // Preserve legacy header columns except those reset by Copy and replacePpto.
  const reset = new Set(['imp_id','imp_fecha','presup_fechacrea','usr_id','usr_mod','est_id','num_impresiones',
    'imp_observacion','cargado','fecha_anulacion','consecutivo_anulacion']);
  const fields = Object.keys(b).filter(key=>!reset.has(key)).map(key=>'`'+key.replace(/`/g,'``')+'`').join(',');
  return numbered(c,'presupuesto',async id=>{
    await writeOne(c,`INSERT INTO impresos (imp_id,imp_fecha,presup_fechacrea,usr_id,usr_mod,est_id,num_impresiones,
      imp_observacion,cargado,${fields}) SELECT ?,CURDATE(),NOW(),?,?,1,-1,?,0,${fields} FROM impresos WHERE imp_id=?`,
      [id,user,user,note,source]);
    const columns = `dimp_fecha,elemento_id,dimp_tamano,dimp_material,dimp_cantidad,dimp_pagina,dimp_acabados,
      dimp_area_impresion,dimp_area_visual,dimp_observacion,dimp_valor,dimp_desc,dimp_total,dimp_tintas,
      dimp_distribucion,dimp_gramaje,concp_id,unidad`;
    const orders = new Map<number,Row>();
    for (const detail of details) {
      const old = Number(detail.dimp_id);
      const next = await writeOne(c,`INSERT INTO det_impresos (imp_id,${columns}${replace?',id_copy,ordcos_id,valor_asignado_oc':''})
        SELECT ?,${columns}${replace?',dimp_id,ordcos_id,valor_asignado_oc':''} FROM det_impresos WHERE imp_id=? AND dimp_id=?`,[id,source,old]);
      const link = links.get(old);
      if (!link) continue;
      if (!Number.isSafeInteger(next) || next<=0 || next===old) throw new BudgetError(inconsistent);
      const order = Number(link.id_orden);
      const item = Number(link.id_detalle_orden);
      if (!orders.has(order)) orders.set(order,await loadOrder(c,b,order,false,true,true));
      await lockCost(c,order,item);
      await writeOne(c,`UPDATE sys_oc_ppto SET id_ppto=?,id_detalle_ppto=? WHERE id_ppto=? AND modulo=?
        AND id_detalle_ppto=? AND id_orden=? AND id_detalle_orden=?`,[id,next,source,MODULE_ID,old,order,item]);
    }
    for (const [order,row] of orders) {
      const notes = Math.max(0,Number(row.notas)-1);
      await c.execute('UPDATE sys_orden_costos SET notas=?,id_estado=? WHERE id_orden=?',[notes,notes?row.id_estado:27,order]);
    }
    await c.execute(`INSERT INTO ordenes (doc_id,ord_fecha,usr_id,ord_fechaimp,tpo_doc,ord_observacion,pvcl_id_prov)
      SELECT ?,CURDATE(),?,CURDATE(),tpo_doc,CONCAT(ord_observacion,?,ord_id),pvcl_id_prov FROM ordenes WHERE doc_id=? AND tpo_doc=?`,
      [id,user,` ${verb} de la orden `,source,DOCUMENT]);
  });
}

export async function operate(c:PoolConnection,b:Row,user:number,permissions:Set<string>,action:string,input:Record<string,unknown>) {
  const id = Number(b.imp_id);
  const replacing = action==='replace';
  const [links] = replacing || action==='anule' ? await c.execute<Row[]>(
    'SELECT * FROM sys_oc_ppto WHERE id_ppto=? AND modulo=? FOR UPDATE',[id,MODULE_ID]) : [[] as Row[]];
  if (!available(b,permissions,links.length>0).includes(action)) throw new BudgetError('Acción no disponible. Actualiza la consulta.');
  if (action==='view-anule') return {id,date:b.fecha_anulacion,number:b.consecutivo_anulacion,note:b.imp_observacion};
  if (action==='add-order') {
    if (typeof input.order!=='string' || !input.order.trim()) throw new BudgetError('Indica la orden del cliente.');
    await c.execute('UPDATE impresos SET imp_numorden=? WHERE imp_id=?',[input.order.trim(),id]);
    return {id};
  }
  const [details] = await c.execute<Row[]>('SELECT * FROM det_impresos WHERE imp_id=? ORDER BY dimp_id FOR UPDATE',[id]);
  if (action==='duplicate') {
    const {excluded} = await costRules(c);
    await checkCredit(c,b.pvcl_id_clie,excluded,Number(b.imp_total));
    return {id:await copyBudget(c,b,user,details,new Map(),false)};
  }
  const cutoff = links.length ? (await costRules(c)).cutoff : 0;
  const owned = ownedLinks(details,links,id,cutoff,replacing);
  if (replacing) return {id:await copyBudget(c,b,user,details,owned,true)};
  if (links.length) await cancelCharges(c,b,user,links,cutoff,typeof input.reason==='string'?input.reason.trim():'');
  else await ordinaryCancellation(c,id,user);
  return {id};
}
