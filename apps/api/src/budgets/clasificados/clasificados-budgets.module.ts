import { Module } from '@nestjs/common';
import { AuthModule } from '../../auth/auth.module';
import { FinancialTaxParametersModule } from '../../financial-parameters/financial-tax-parameters.module';
import { DbModule } from '../../db/db.module';
import { PermissionsModule } from '../../permissions/permissions.module';
import { ClasificadosBudgetsController } from './clasificados-budgets.controller';
import { ClasificadosBudgetsService } from './clasificados-budgets.service';
import { ClasificadosBudgetsRepository } from './clasificados-budgets.repository';
@Module({ imports:[AuthModule,FinancialTaxParametersModule,DbModule,PermissionsModule], controllers:[ClasificadosBudgetsController], providers:[ClasificadosBudgetsService,ClasificadosBudgetsRepository] })
export class ClasificadosBudgetsModule {}
