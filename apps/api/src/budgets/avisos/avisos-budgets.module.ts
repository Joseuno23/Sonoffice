import { Module } from '@nestjs/common';
import { FinancialTaxParametersModule } from '../../financial-parameters/financial-tax-parameters.module';
import { AvisosBudgetConfigurationService } from './avisos-budget-configuration.service';

@Module({
  imports: [FinancialTaxParametersModule],
  providers: [AvisosBudgetConfigurationService],
  exports: [AvisosBudgetConfigurationService],
})
export class AvisosBudgetsModule {}
