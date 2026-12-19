import { Body, Controller, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../../auth/auth.guard';
import { AuthUser, RequestUser } from '../../auth/auth-user.decorator';
import { ImpresosService } from './impresos.service';

@Controller('budgets/impresos')
@UseGuards(AuthGuard)
export class ImpresosController {
  constructor(private readonly service: ImpresosService) {}

  @Post(':id/operations/:action')
  operation(@AuthUser() user: RequestUser, @Param('id') id: string, @Param('action') action: string,
    @Body() input: Record<string,unknown>) {
    return this.service.operation(user,id,action,input ?? {});
  }

  @Post(':id/details/:action')
  details(@AuthUser() user: RequestUser, @Param('id') id: string, @Param('action') action: string,
    @Body() input: Record<string,unknown>) {
    return this.service.details(user,id,action,input);
  }

  @Get()
  list(@AuthUser() user: RequestUser, @Query() query: Record<string,string>) {
    return this.service.list(user,query);
  }

  @Get('new')
  form(@AuthUser() user: RequestUser) {
    return this.service.form(user);
  }

  @Get('options/:client')
  options(@AuthUser() user: RequestUser, @Param('client') client: string, @Query('action') action: string) {
    return this.service.options(user,client,action);
  }

  @Get(':id')
  get(@AuthUser() user: RequestUser, @Param('id') id: string) {
    return this.service.form(user,id);
  }

  @Post()
  create(@AuthUser() user: RequestUser, @Body() body: Record<string,unknown>) {
    return this.service.save(user,body);
  }

  @Put(':id')
  update(@AuthUser() user: RequestUser, @Param('id') id: string, @Body() body: Record<string,unknown>) {
    return this.service.save(user,body,id);
  }
}
