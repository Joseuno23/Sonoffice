import { Injectable } from '@nestjs/common';
import { RequestUser } from '../../auth/auth-user.decorator';
import { PermissionsService } from '../../permissions/permissions.service';
import { FinancialTaxParametersService } from '../../financial-parameters/financial-tax-parameters.service';
import { BudgetError, editable, Header, ImpresosRepository } from './impresos.repository';
import { detailMessages, processDetails } from './details';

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
        id:query.id ? id(query.id) : undefined, provider:query.provider ? id(query.provider) : undefined});
      const scope = actions.has('edit') ? await this.repo.scope(user.roleId) : null;
      const rows = result.rows.map(({pvcl_id_clie, ...row}) => ({
        ...row,
        actions: scope !== null && editable(row) && clientAllowed(scope, Number(pvcl_id_clie)) ? ['edit'] : [],
      }));
      return {...result, rows, moduleActions:[...actions]};
    });
  }

  details(user: RequestUser, budget: string, action: string, input: Input) {
    const valid = Object.prototype.hasOwnProperty.call(detailMessages,action);
    return this.run(user,valid ? action : '',async actions => {
      if (!valid || !actions.has('edit') || !actions.has('detail-list') ||
          (action === 'cost-assign' && !actions.has('cost-search'))) throw new BudgetError('Acceso denegado.');
      const scope = await this.repo.scope(user.roleId);
      const key = id(budget);
      return this.repo.withDetails(key,async (connection,row) => {
        checkClient(scope,Number(row.pvcl_id_clie));
        checkSpaTax(input.imp_ivaspa,Number(row.imp_ivaspa));
        if (input.imp_id !== undefined && id(input.imp_id) !== key) throw new BudgetError('Presupuesto incorrecto.');
        return processDetails(connection,row,action,input,actions);
      });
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
    return this.run(user,creating ? 'create' : 'edit',async () => {
      const scope = await this.repo.scope(user.roleId);
      const header = creating ? null : await this.repo.get(id(budget));
      if (!creating) {
        if (!header || !editable(header)) throw new BudgetError('Presupuesto no disponible para edición.');
        checkClient(scope,Number(header.pvcl_id_clie));
      }
      return { header, defaults:await this.defaults(), ...await this.repo.catalogs(scope,creating) };
    });
  }

  options(user: RequestUser, value: string, action: string) {
    return this.run(user,action === 'create' || action === 'edit' ? action : '',async () => {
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
