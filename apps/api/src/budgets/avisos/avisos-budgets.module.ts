import { Module } from '@nestjs/common';
import { AuthModule } from '../../auth/auth.module';
import { FinancialTaxParametersModule } from '../../financial-parameters/financial-tax-parameters.module';
import { AvisosBudgetConfigurationService } from './avisos-budget-configuration.service';
import { DbModule } from '../../db/db.module';
import { PermissionsModule } from '../../permissions/permissions.module';
import { AvisosBudgetsController } from './avisos-budgets.controller';
import { AvisosBudgetsService } from './avisos-budgets.service';
import { AvisosBudgetsRepository } from './avisos-budgets.repository';

@Module({
  imports: [AuthModule, FinancialTaxParametersModule, DbModule, PermissionsModule],
  controllers: [AvisosBudgetsController],
  providers: [AvisosBudgetConfigurationService, AvisosBudgetsService, AvisosBudgetsRepository],
  exports: [AvisosBudgetConfigurationService],
})
export class AvisosBudgetsModule {}
