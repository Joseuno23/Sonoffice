import { Module } from '@nestjs/common';
import { AuthModule } from '../../auth/auth.module';
import { DbModule } from '../../db/db.module';
import { FinancialTaxParametersModule } from '../../financial-parameters/financial-tax-parameters.module';
import { PermissionsModule } from '../../permissions/permissions.module';
import { ImpresosController } from './impresos.controller';
import { ImpresosRepository } from './impresos.repository';
import { ImpresosService } from './impresos.service';

@Module({
  imports: [AuthModule, DbModule, FinancialTaxParametersModule, PermissionsModule],
  controllers: [ImpresosController],
  providers: [ImpresosRepository, ImpresosService],
})
export class ImpresosModule {}
