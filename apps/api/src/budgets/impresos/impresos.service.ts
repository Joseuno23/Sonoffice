import { Injectable } from '@nestjs/common';
import { RequestUser } from '../../auth/auth-user.decorator';
import { PermissionsService } from '../../permissions/permissions.service';
import { FinancialTaxParametersService } from '../../financial-parameters/financial-tax-parameters.service';
import { BudgetError, editable, Header, ImpresosRepository } from './impresos.repository';
import { detailMessages, processDetails } from './details';
import { available, messages, operate } from './operations';
import { printDocument } from './print';
import { SupportRequest, Upload } from './support';

const menus = ['media.budgets.impreso.list','media.budgets.impreso'];
type Input = Record<string,unknown>;
const text = (value: unknown) => typeof value === 'string' ? value : '';

function id(value: unknown, zero = false) {
  if (!['string','number'].includes(typeof value) || !/^\d+$/.test(String(value)) || !Number.isSafeInteger(Number(value)) || (!zero && !Number(value))) {
    throw new BudgetError('Completa los campos obligatorios.');
  }
  return Number(value);
}

function rate(value: unknown) {
  if (!['string','number'].includes(typeof value) || !Number.isFinite(Number(value))) throw new BudgetError('Porcentaje inválido.');
  return Number(value);
}

function clientAllowed(scope: number, client: number) {
  return Number.isSafeInteger(client) && client > 0 && (scope > 0 ? client === scope : client !== -scope);
}

function checkClient(scope: number, client: number) {
  if (!clientAllowed(scope, client)) throw new BudgetError('Cliente no disponible.');
}

function checkSpaTax(submitted: unknown, expected: number) {
  if (submitted === undefined) return;
  const numeric = typeof submitted === 'number' || (typeof submitted === 'string' && submitted.trim() !== '');
  if (!numeric || !Number.isFinite(expected) || Number(submitted) !== expected) {
    throw new BudgetError('El IVA sobre SPA es de solo lectura.');
  }
}

@Injectable()
export class ImpresosService {
  constructor(private readonly repo: ImpresosRepository, private readonly permissions: PermissionsService,
    private readonly financial: FinancialTaxParametersService) {}

  private async run(user: RequestUser, action: string | null, work: (actions: Set<string>) => Promise<unknown>, message: string = null) {
    const denied = { success:false, data:null, message:'Acceso denegado.', errorCode:'IMPRESOS_FORBIDDEN' };
    try {
      if (!await this.permissions.hasMenuAccess(user.roleId,menus)) return denied;
      const actions = await this.permissions.getRoleModuleActions(user.roleId,'impresos-budgets');
      if (action !== null && !actions.has(action)) return denied;
      return { success:true, data:await work(actions), message };
    } catch (error) {
      const validation = error instanceof BudgetError;
      return { success:false, data:null, message:validation ? error.message : 'No se pudo procesar el presupuesto.',
        errorCode:validation ? 'IMPRESOS_VALIDATION' : 'IMPRESOS_ERROR' };
    }
  }

  list(user: RequestUser, query: Input) {
    return this.run(user,null,async actions => {
      const start = text(query.start), end = text(query.end);
      if ((start || end) && (start > end || ![start,end].every(date => /^\d{4}-\d{2}-\d{2}$/.test(date)
        && Number.isFinite(Date.parse(date)) && new Date(date).toISOString().startsWith(date)))) {
        throw new BudgetError('Rango de fechas inválido.');
      }
      const result = await this.repo.list({start,end,search:text(query.search).trim(),page:id(query.page ?? 1),
        status:query.status ? id(query.status, true) : undefined,
        id:query.id ? id(query.id) : undefined, provider:query.provider ? id(query.provider) : undefined},actions.has('anule'));
      const scope = ['edit','print','print-order','support',...Object.keys(messages)].some(key=>actions.has(key)) ? await this.repo.scope(user.roleId) : null;
      const rows = result.rows.map(row => {
        const {pvcl_id_clie,linked,...fields} = row;
        const allowed = scope !== null && clientAllowed(scope,Number(pvcl_id_clie))
          ? available(row,actions,!!Number(linked)) : [];
        return {...fields,actions:allowed,...(allowed.includes('anule')?{linked:!!Number(linked)}:{})};
      });
      return {...result, rows, moduleActions:[...actions]};
    });
  }

  document(user:RequestUser,budget:string,action:'print'|'print-order'|'support'|'support-upload'|'support-download',input?:Upload|string) {
    const permission = action.startsWith('support-') ? 'support' : action;
    return this.run(user,permission,async actions=>{
      const key = id(budget);
      const scope = await this.repo.scope(user.roleId);
      const support = new SupportRequest();
      try {
        return await this.repo.withBudget<unknown>(key,async (connection,row)=>{
          checkClient(scope,Number(row.pvcl_id_clie));
          const cancelled = Number(row.est_id)===9999;
          if (cancelled && !actions.has('view-anule')) throw new BudgetError('Acceso denegado.');
          if (action==='print' || action==='print-order') return printDocument(connection,row,id(user.userId),action==='print-order');
          return support.process(connection,key,action,input,actions,cancelled);
        });
      } catch (error) {
        await support.rollback();
        throw error;
      }
    },action==='support-upload'?'Soporte registrado.':action.startsWith('print')?'Impresión registrada.':'Soporte consultado.');
  }

  operation(user:RequestUser,budget:string,action:string,input:Input) {
    const valid = Object.prototype.hasOwnProperty.call(messages,action);
    return this.run(user,valid?action:'',async actions=>{
      if (!valid) throw new BudgetError('Acción no disponible.');
      const scope = await this.repo.scope(user.roleId);
      const key = id(budget);
      return this.repo.withBudget(key,async (connection,row)=>{
        checkClient(scope,Number(row.pvcl_id_clie));
        checkSpaTax(input.imp_ivaspa,Number(row.imp_ivaspa));
        if (input.imp_id!==undefined && id(input.imp_id)!==key) throw new BudgetError('Presupuesto incorrecto.');
        return operate(connection,row,id(user.userId),actions,action,input);
      });
    },valid?messages[action]:null);
  }

  details(user: RequestUser, budget: string, action: string, input: Input) {
    const valid = Object.prototype.hasOwnProperty.call(detailMessages,action);
    const readOnly = action==='detail-list';
    const permission = readOnly ? null : action.startsWith('detail-') ? 'edit' : action.startsWith('cost-') ? 'add-order' : valid ? action : '';
    return this.run(user,permission,async actions => {
      if (!valid || (!readOnly && action.startsWith('detail-') && !actions.has('edit'))) throw new BudgetError('Acceso denegado.');
      const scope = await this.repo.scope(user.roleId);
      const key = id(budget);
      return this.repo.withDetails(key,async (connection,row) => {
        checkClient(scope,Number(row.pvcl_id_clie));
        if (Number(row.est_id)===9999 && !actions.has('view-anule')) throw new BudgetError('Acceso denegado.');
        checkSpaTax(input.imp_ivaspa,Number(row.imp_ivaspa));
        if (input.imp_id !== undefined && id(input.imp_id) !== key) throw new BudgetError('Presupuesto incorrecto.');
        return processDetails(connection,row,action,input,readOnly && !editable(row) ? new Set<string>() : actions);
      },readOnly);
    },valid ? detailMessages[action] : null);
  }

  private async defaults() {
    const rates = await this.financial.requiredForScope('impresos');
    const {specialSpaClientId} = await this.financial.rulesForScope('impresos');
    if (!specialSpaClientId) throw new BudgetError('Falta configurar el cliente con SPA especial.');
    return {...rates,specialSpaClientId};
  }

  form(user: RequestUser, budget?: string) {
    const creating = budget === undefined;
    return this.run(user,creating ? 'create' : null,async actions => {
      const scope = await this.repo.scope(user.roleId);
      const header = creating ? null : await this.repo.get(id(budget));
      if (!creating) {
        if (!header) throw new BudgetError('Presupuesto no encontrado.');
        checkClient(scope,Number(header.pvcl_id_clie));
        if (Number(header.est_id)===9999 && !actions.has('view-anule')) throw new BudgetError('Acceso denegado.');
      }
      const canEdit = creating || (editable(header) && actions.has('edit'));
      const defaults = creating || canEdit ? await this.defaults() : {
        iva:Number(header.imp_iva),spa:Number(header.imp_spa),ivaSpa:Number(header.imp_ivaspa),
        specialSpa:Number(header.imp_spa),specialSpaClientId:0,
      };
      return { header, editable:canEdit, moduleActions:[...actions],
        defaults, ...await this.repo.catalogs(scope,creating) };
    });
  }

  options(user: RequestUser, value: string, action: string) {
    return this.run(user,null,async () => {
      if (action !== 'create' && action !== 'edit') throw new BudgetError('Acción no disponible.');
      const client = id(value);
      checkClient(await this.repo.scope(user.roleId),client);
      return this.repo.options(client);
    });
  }

  save(user: RequestUser, input: Input, budget?: string) {
    const creating = budget === undefined;
    return this.run(user,creating ? 'create' : 'edit',async () => {
      const scope = await this.repo.scope(user.roleId);
      const client = id(input.pvcl_id_clie);
      checkClient(scope,client);
      const defaults = creating ? await this.defaults() : null;
      if (creating) checkSpaTax(input.imp_ivaspa, defaults.ivaSpa);
      const h: Header = {
        client, provider:id(input.pvcl_id_prov), campaign:id(input.camp_id), product:id(input.pdcl_id),
        service:id(input.tpsv_id), contract:id(input.contrato,true), order:text(input.imp_numorden),
        quote:text(input.imp_numcotizacion), note:text(input.imp_observacion), orderNote:text(input.ord_observacion),
        discount:rate(input.imp_desc ?? 0), iva:rate(input.imp_iva ?? defaults?.iva),
        spa:rate(input.imp_spa ?? (client === defaults?.specialSpaClientId ? defaults?.specialSpa : defaults?.spa)),
        ivaSpa:defaults?.ivaSpa ?? 0,
      };
      const saved = creating ? await this.repo.create(user.userId,h)
        : await this.repo.update(id(budget), user.userId, h, (previous, ivaSpa) => {
          checkClient(scope, previous);
          checkSpaTax(input.imp_ivaspa, ivaSpa);
        });
      return {id:saved};
    },creating ? 'Presupuesto creado.' : 'Presupuesto actualizado.');
  }
}
