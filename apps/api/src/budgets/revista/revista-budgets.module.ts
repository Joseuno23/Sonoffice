import { Module } from '@nestjs/common';
import { AuthModule } from '../../auth/auth.module';
import { DbModule } from '../../db/db.module';
import { PermissionsModule } from '../../permissions/permissions.module';
import { FinancialTaxParametersModule } from '../../financial-parameters/financial-tax-parameters.module';
import { RevistaBudgetsController } from './revista-budgets.controller';
import { RevistaBudgetsService } from './revista-budgets.service';
import { RevistaBudgetsRepository } from './revista-budgets.repository';
@Module({ imports:[AuthModule,DbModule,PermissionsModule,FinancialTaxParametersModule], controllers:[RevistaBudgetsController], providers:[RevistaBudgetsService,RevistaBudgetsRepository] })
export class RevistaBudgetsModule {}
