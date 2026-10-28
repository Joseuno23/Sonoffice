import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { FinancialTaxDefaults, FinancialTaxParameterFallbacks, FinancialTaxParameterValues } from './financial-tax-parameters.types';
import { FinancialTaxParametersRepository } from './financial-tax-parameters.repository';

@Injectable()
export class FinancialTaxParametersService {
  constructor(private readonly repository: FinancialTaxParametersRepository) {}

  async defaults(fallbacks: FinancialTaxParameterFallbacks): Promise<FinancialTaxDefaults> {
    const values = await this.repository.values();
    return {
      iva: values.iva ?? fallbacks.iva,
      spa: values.spa ?? fallbacks.spa,
      ivaSpa: values.ivaSpa ?? fallbacks.ivaSpa,
      specialSpa: values.specialSpa ?? fallbacks.specialSpa,
    };
  }

  async requiredForScope(scope: string): Promise<FinancialTaxDefaults> {
    let values: FinancialTaxParameterValues;
    try {
      values = await this.repository.valuesForScope(scope);
    } catch (error) {
      throw new ServiceUnavailableException(
        error instanceof Error ? error.message : `Configuración financiera ambigua para ${scope}`,
      );
    }
    const missing = (['iva', 'spa', 'ivaSpa', 'specialSpa'] as const).filter((name) => values[name] === undefined);

    if (missing.length > 0) {
      throw new ServiceUnavailableException(
        `Falta configuración financiera para ${scope}: ${missing.join(', ')}`,
      );
    }

    return {
      iva: values.iva as number,
      spa: values.spa as number,
      ivaSpa: values.ivaSpa as number,
      specialSpa: values.specialSpa as number,
    };
  }

  async rulesForScope(scope: string) { return this.repository.rulesForScope(scope); }
}
