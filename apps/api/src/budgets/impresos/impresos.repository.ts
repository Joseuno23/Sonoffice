import { Injectable } from '@nestjs/common';
import { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { DbService } from '../../db/db.service';

export const MODULE_ID = 9;
export const DOCUMENT = 'impresos';
const ACTIVE = 1;
const UNPRINTED = -1;
export class BudgetError extends Error {}

export function editable(row: RowDataPacket) {
  return Number(row.est_id) === ACTIVE && Number(row.num_impresiones) === UNPRINTED;
}

export interface Filters {
  status?: number;
  id?: number;
  provider?: number;
  start?: string;
  end?: string;
  search?: string;
  page: number;
}

export interface Header {
  client: number;
  provider: number;
  campaign: number;
  product: number;
  service: number;
  contract: number;
  order: string;
  quote: string;
  note: string;
  orderNote: string;
  discount: number;
  iva: number;
  spa: number;
  ivaSpa: number;
}

function fields(h: Header) {
  return [h.client, h.provider, h.campaign, h.product, h.service, h.contract,
    h.order, h.quote, h.note, h.discount, h.iva, h.spa, h.ivaSpa];
}

export async function totals(c: PoolConnection, id: number, discount: number, iva: number, spaRate: number, ivaSpa: number) {
  const [[sum]] = await c.execute<RowDataPacket[]>(`SELECT COALESCE(SUM(dimp_total),0) value FROM det_impresos WHERE imp_id=?`, [id]);
  const value = Number(sum.value);
  const net = value - value*discount/100;
  const spa = net*spaRate/100;
  return {value,total:net + net*iva/100 + spa + spa*ivaSpa/100};
}

export async function numbered(c:PoolConnection, type:'presupuesto'|'anulacion_ppto', write:(id:number)=>Promise<void>) {
  const [sequence] = await c.execute<RowDataPacket[]>(`SELECT consecutivo FROM sys_consecutivos WHERE tipo='${type}' FOR UPDATE`);
  const id = Number(sequence[0]?.consecutivo) + 1;
  if (sequence.length !== 1 || sequence[0].consecutivo == null || !Number.isSafeInteger(id) || id <= 0) {
    throw new BudgetError('Consecutivo de presupuesto inválido.');
  }
  await write(id);
  await c.execute(`UPDATE sys_consecutivos SET consecutivo=? WHERE tipo='${type}'`, [id]);
  return id;
}

@Injectable()
export class ImpresosRepository {
  constructor(private readonly db: DbService) {}

  withBudget<T>(id:number, work:(c:PoolConnection,row:RowDataPacket)=>Promise<T>) {
    return this.db.transaction(async c => {
      const [[row]] = await c.execute<RowDataPacket[]>('SELECT * FROM impresos WHERE imp_id=? FOR UPDATE',[id]);
      if (!row || Number(row.imp_id)!==id) throw new BudgetError('Presupuesto no encontrado.');
      return work(c,row);
    });
  }

  withDetails<T>(id: number, work: (c: PoolConnection,row: RowDataPacket) => Promise<T>, readOnly=false) {
    return this.db.transaction(async c => {
      const [[row]] = await c.execute<RowDataPacket[]>(`SELECT imp_id,est_id,num_impresiones,pvcl_id_clie,pvcl_id_prov,
        imp_iva,imp_desc,imp_spa,imp_ivaspa FROM impresos WHERE imp_id=?${readOnly?'':' FOR UPDATE'}`,[id]);
      if (!row || Number(row.imp_id)!==id || (!readOnly && !editable(row))) throw new BudgetError('Presupuesto no disponible para edición.');
      return work(c,row);
    });
  }

  async list(f: Filters, checkLinks=false) {
    const pageSize = 10;
    const conditions: string[] = [];
    const params: (number | string)[] = [];
    if (f.status !== undefined) {
      conditions.push('im.est_id=?');
      params.push(f.status);
    }
    if (f.id) {
      conditions.push('im.imp_id=?');
      params.push(f.id);
    }
    if (f.provider) {
      conditions.push('im.pvcl_id_prov=?');
      params.push(f.provider);
    }
    if (f.start) {
      conditions.push('im.imp_fecha BETWEEN ? AND DATE_ADD(?, INTERVAL 1 DAY)');
      params.push(f.start, f.end);
    }
    if (f.search) {
      const columns = ['im.imp_id', 'e.est_nombre', 'im.imp_total', 'c.nombre', 'ca.camp_nombre',
        "CONCAT_WS(' ',u.usr_nombre,u.usr_apellido)", 'p.nombre', 'im.imp_numorden'];
      conditions.push(`(${columns.map(column => `${column} LIKE ? ESCAPE '!'`).join(' OR ')})`);
      params.push(...columns.map(() => `%${f.search.replace(/[!%_]/g, '!$&')}%`));
    }
    const from = `FROM impresos im JOIN cat_estados e ON im.est_id=e.est_id
      JOIN sys_clients c ON im.pvcl_id_clie=c.id_client
      LEFT JOIN sys_clients p ON im.pvcl_id_prov=p.id_client
      JOIN cat_campanas ca ON im.camp_id=ca.camp_id
      LEFT JOIN usuarios u ON im.usr_id=u.usr_id
      ${conditions.length ? 'WHERE ' + conditions.join(' AND ') : ''}`;
    const rows = await this.db.execute<RowDataPacket[]>(`SELECT im.imp_id id, im.imp_fecha fecha,
      im.pvcl_id_clie, im.est_id, im.num_impresiones, e.est_nombre estado, c.nombre cliente, p.nombre proveedor,
      ca.camp_nombre campana, CONCAT(u.usr_nombre,' ',u.usr_apellido) usuario,
      ${checkLinks?`EXISTS(SELECT 1 FROM sys_oc_ppto oc WHERE oc.id_ppto=im.imp_id AND oc.modulo=${MODULE_ID}) linked,`:''}
      im.imp_numorden orden, im.imp_total total ${from}
      ORDER BY im.imp_id DESC LIMIT ${pageSize} OFFSET ${(f.page-1)*pageSize}`, params);
    const [count] = await this.db.execute<RowDataPacket[]>(`SELECT COUNT(*) total ${from}`, params);
    const statuses = await this.db.execute<RowDataPacket[]>(`SELECT DISTINCT e.est_id id, e.est_nombre label
      FROM cat_estados e JOIN impresos im ON im.est_id=e.est_id ORDER BY e.est_id`);
    return { rows, statuses, total: Number(count.total), pageSize, page: f.page };
  }

  async scope(role: number) {
    const rows = await this.db.execute<RowDataPacket[]>(`SELECT parameter_name name, parameter_value value
      FROM sys_parameter_scoped WHERE module_code=? AND parameter_name IN ('only_roles','exclude_roles','team_client')`, [DOCUMENT]);
    const rules = Object.fromEntries(rows.map(row => [row.name,row.value]));
    const client = Number(rules.team_client);
    if (!Number.isSafeInteger(client) || client <= 0 || !rules.only_roles || !rules.exclude_roles) {
      throw new BudgetError('Falta configurar el alcance de clientes.');
    }
    if (rules.only_roles.split(',').map(Number).includes(role)) return client;
    if (rules.exclude_roles.split(',').map(Number).includes(role)) return -client;
    return 0;
  }

  providers() {
    return this.db.execute<RowDataPacket[]>(`SELECT id_client id,nombre label FROM sys_clients
      WHERE proveedor=1 AND id_status=1 ORDER BY nombre`);
  }

  async catalogs(scope: number, creating: boolean) {
    const restriction = scope ? `AND id_client ${scope > 0 ? '=' : '<>'} ?` : '';
    const clients = await this.db.execute<RowDataPacket[]>(`SELECT id_client id,nombre label FROM sys_clients
      WHERE cliente=1 ${creating ? 'AND id_status=1' : ''} ${restriction} ORDER BY nombre`, scope ? [Math.abs(scope)] : []);
    const services = await this.db.execute<RowDataPacket[]>(`SELECT id_tipo_servicio id,UPPER(nombre) label
      FROM sys_tipo_servicio WHERE id_categoria=? ORDER BY nombre`, [MODULE_ID]);
    return { clients, services, providers: await this.providers() };
  }

  async options(client: number) {
    const campaigns = await this.db.execute<RowDataPacket[]>(`SELECT camp_id id,camp_nombre label FROM cat_campanas
      WHERE pvcl_id=? AND est_id=1 ORDER BY camp_nombre`, [client]);
    const products = await this.db.execute<RowDataPacket[]>(`SELECT pdcl_id id,pdcl_nombre label FROM cat_prodsclies
      WHERE pvcl_id=? AND est_id=1 ORDER BY pdcl_nombre`, [client]);
    const contracts = await this.db.execute<RowDataPacket[]>(`SELECT id,
      CONCAT_WS(' ',numero,'- valor -',valor,'vigencia',fecha_inicio,'-',fecha_vencimiento) label FROM sys_contratos
      WHERE contra_parte=? AND parte='CLIENTE' AND old=0 AND id_estado=1`, [client]);
    return { campaigns, products, contracts };
  }

  async get(id: number) {
    const [row] = await this.db.execute<RowDataPacket[]>(`SELECT i.imp_id,i.est_id,i.num_impresiones,
      i.pvcl_id_clie,i.pvcl_id_prov,i.camp_id,i.pdcl_id,i.tpsv_id,i.contrato,i.imp_numorden,
      i.imp_numcotizacion,i.imp_observacion,i.imp_desc,i.imp_iva,i.imp_spa,i.imp_ivaspa,
      i.imp_valor,i.imp_total,cl.nombre cliente,pr.nombre proveedor,ca.camp_nombre campana,
      pd.pdcl_nombre producto,s.nombre servicio,CASE WHEN i.contrato=0 THEN 'No aplica'
        ELSE CONCAT_WS(' ',co.numero,'- valor -',co.valor,'vigencia',co.fecha_inicio,'-',co.fecha_vencimiento) END contrato_label,
      o.ord_id,o.ord_observacion FROM impresos i
      LEFT JOIN sys_clients cl ON cl.id_client=i.pvcl_id_clie
      LEFT JOIN sys_clients pr ON pr.id_client=i.pvcl_id_prov
      LEFT JOIN cat_campanas ca ON ca.camp_id=i.camp_id
      LEFT JOIN cat_prodsclies pd ON pd.pdcl_id=i.pdcl_id
      LEFT JOIN sys_tipo_servicio s ON s.id_tipo_servicio=i.tpsv_id
      LEFT JOIN sys_contratos co ON co.id=i.contrato
      LEFT JOIN ordenes o ON o.doc_id=i.imp_id AND o.tpo_doc=? WHERE i.imp_id=? LIMIT 1`, [DOCUMENT,id]);
    return row;
  }

  private async validate(c: PoolConnection, h: Header, creating: boolean) {
    const [matches] = await c.execute<RowDataPacket[]>(`SELECT cl.id_client FROM sys_clients cl
      JOIN sys_clients p ON p.id_client=? AND p.proveedor=1 AND p.id_status=1
      JOIN sys_tipo_servicio s ON s.id_tipo_servicio=? AND s.id_categoria=?
      JOIN cat_campanas ca ON ca.pvcl_id=cl.id_client AND ca.camp_id=? AND ca.est_id=1
      JOIN cat_prodsclies pr ON pr.pvcl_id=cl.id_client AND pr.pdcl_id=? AND pr.est_id=1
      WHERE cl.id_client=? AND cl.cliente=1 ${creating ? 'AND cl.id_status=1' : ''}
      AND (?=0 OR EXISTS (SELECT 1 FROM sys_contratos WHERE id=? AND contra_parte=cl.id_client
        AND parte='CLIENTE' AND old=0 AND id_estado=1))`,
      [h.provider,h.service,MODULE_ID,h.campaign,h.product,h.client,h.contract,h.contract]);
    if (!matches.length) throw new BudgetError('Selección de catálogo inválida.');
  }

  create(user: number, h: Header) {
    return this.db.transaction(async c => {
      await this.validate(c,h,true);
      return numbered(c,'presupuesto',async id => {
        await c.execute(`INSERT INTO impresos (imp_id,imp_fecha,est_id,usr_id,usr_mod,pvcl_id_clie,pvcl_id_prov,
        camp_id,pdcl_id,tpsv_id,contrato,imp_numorden,imp_numcotizacion,imp_observacion,
        imp_desc,imp_iva,imp_spa,imp_ivaspa,imp_valor,imp_total,num_impresiones)
        VALUES (?,CURDATE(),${ACTIVE},?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0,0,${UNPRINTED})`, [id,user,user,...fields(h)]);
        await c.execute(`INSERT INTO ordenes (doc_id,ord_fecha,usr_id,num_impresiones,ord_fechaimp,tpo_doc,pvcl_id_prov,ord_observacion)
        VALUES (?,CURDATE(),?,${UNPRINTED},CURDATE(),?,?,?)`, [id,user,DOCUMENT,h.provider,h.orderNote]);
      });
    });
  }

  update(id: number, user: number, h: Header, checkLocked: (client: number, ivaSpa: number) => void) {
    return this.db.transaction(async c => {
      const [[row]] = await c.execute<RowDataPacket[]>(`SELECT est_id,num_impresiones,pvcl_id_clie,pvcl_id_prov,imp_ivaspa
        FROM impresos WHERE imp_id=? FOR UPDATE`, [id]);
      if (!row || !editable(row)) throw new BudgetError('Presupuesto no disponible para edición.');
      const ivaSpa = Number(row.imp_ivaspa);
      checkLocked(Number(row.pvcl_id_clie), ivaSpa);
      if (Number(row.pvcl_id_prov) !== h.provider) {
        const [links] = await c.execute<RowDataPacket[]>(`SELECT id_orden FROM sys_oc_ppto WHERE id_ppto=? AND modulo=? FOR UPDATE`, [id,MODULE_ID]);
        if (links.length) throw new BudgetError('No es posible cambiar el proveedor porque el presupuesto tiene un detalle asociado a una orden de costo.');
      }
      await this.validate(c,h,false);
      const [[order]] = await c.execute<RowDataPacket[]>(`SELECT ord_id FROM ordenes WHERE doc_id=? AND tpo_doc=? LIMIT 1 FOR UPDATE`, [id,DOCUMENT]);
      if (!order) throw new BudgetError('Orden no encontrada.');
      const {value,total} = await totals(c,id,h.discount,h.iva,h.spa,ivaSpa);
      await c.execute(`UPDATE impresos SET usr_mod=?,pvcl_id_clie=?,pvcl_id_prov=?,camp_id=?,pdcl_id=?,tpsv_id=?,
        contrato=?,imp_numorden=?,imp_numcotizacion=?,imp_observacion=?,imp_desc=?,imp_iva=?,imp_spa=?,imp_ivaspa=?,
        imp_valor=?,imp_total=? WHERE imp_id=?`, [user,...fields({...h,ivaSpa}),value,total,id]);
      if (h.orderNote && h.orderNote !== '0') {
        await c.execute('UPDATE ordenes SET pvcl_id_prov=?,ord_observacion=? WHERE ord_id=?', [h.provider,h.orderNote,order.ord_id]);
      } else {
        await c.execute('UPDATE ordenes SET pvcl_id_prov=? WHERE ord_id=?', [h.provider,order.ord_id]);
      }
      return id;
    });
  }
}
