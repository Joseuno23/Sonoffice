import { Injectable } from '@nestjs/common';
import { FinancialTaxParametersService } from '../../financial-parameters/financial-tax-parameters.service';
import {
  AVISOS_BUDGET_DOCUMENT,
  AVISOS_BUDGET_MODULE,
  AVISOS_BUDGET_TYPE,
  AvisosBudgetConfiguration,
} from './avisos-budget.types';

@Injectable()
export class AvisosBudgetConfigurationService {
  constructor(private readonly taxParameters: FinancialTaxParametersService) {}

  async get(): Promise<AvisosBudgetConfiguration> {
    const taxes = await this.taxParameters.requiredForScope('avisos');
    const rules = await this.taxParameters.rulesForScope('avisos');
    if (!rules.specialSpaClientId || !rules.specialSpaServiceIds?.length) {
      throw new Error('Falta configuración scoped de SPA especial para avisos: cliente y servicios');
    }
    return {
      ...taxes,
      budgetType: AVISOS_BUDGET_TYPE,
      documentType: AVISOS_BUDGET_DOCUMENT,
      module: AVISOS_BUDGET_MODULE,
      specialSpaClientId: rules.specialSpaClientId ?? null,
      specialSpaServiceIds: rules.specialSpaServiceIds ?? [],
    };
  }
}
