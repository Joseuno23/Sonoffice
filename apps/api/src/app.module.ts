import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { OrdersModule } from './orders/orders.module';
import { UsersModule } from './users/users.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { AuthModule } from './auth/auth.module';
import { MenusModule } from './menus/menus.module';
import { RolesModule } from './roles/roles.module';
import { SystemUsersModule } from './system-users/system-users.module';
import { HelpdeskModule } from './helpdesk/helpdesk.module';
import { CostOrdersModule } from './cost-orders/cost-orders.module';
import { PermissionsModule } from './permissions/permissions.module';
import { ReportsModule } from './reports/reports.module';
import { HealthController } from './health.controller';
import databaseConfig from './config/database.config';
import emailConfig from './config/email.config';
import externalProductionBudgetConfig from './config/external-production-budget.config';
import internalProductionBudgetConfig from './config/internal-production-budget.config';
import { DbModule } from './db/db.module';
import { ExternalProductionBudgetsModule } from './budgets/external-production/external-production-budgets.module';
import { InternalProductionBudgetsModule } from './budgets/internal-production/internal-production-budgets.module';
import { ExpenseOrdersModule } from './expense-orders/expense-orders.module';
import { AvisosBudgetsModule } from './budgets/avisos/avisos-budgets.module';
import { ClasificadosBudgetsModule } from './budgets/clasificados/clasificados-budgets.module';
import { ImpresosModule } from './budgets/impresos/impresos.module';
import { RevistaBudgetsModule } from './budgets/revista/revista-budgets.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env'],
      load: [databaseConfig, emailConfig, externalProductionBudgetConfig, internalProductionBudgetConfig],
    }),
    DbModule,
    OrdersModule,
    UsersModule,
    DashboardModule,
    AuthModule,
    MenusModule,
    RolesModule,
    SystemUsersModule,
    HelpdeskModule,
    CostOrdersModule,
    PermissionsModule,
    ReportsModule,
    ExternalProductionBudgetsModule,
    InternalProductionBudgetsModule,
    ExpenseOrdersModule,
    AvisosBudgetsModule,
    ClasificadosBudgetsModule,
    ImpresosModule,
    RevistaBudgetsModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
