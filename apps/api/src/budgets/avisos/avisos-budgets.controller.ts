import { Body, Controller, Delete, Get, NotFoundException, Param, Post, Put, Query, Res, StreamableFile, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { Response } from 'express';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthGuard } from '../../auth/auth.guard';
import { AuthUser, RequestUser } from '../../auth/auth-user.decorator';
import { AvisosBudgetsService } from './avisos-budgets.service';
@Controller('budgets/avisos') @UseGuards(AuthGuard)
export class AvisosBudgetsController {
 constructor(private readonly service:AvisosBudgetsService){}
 @Get() list(@AuthUser() u:RequestUser,@Query() q:any){return this.service.list(q,u.roleId);}
 @Get('statuses') statuses(@AuthUser() u:RequestUser){return this.service.statuses(u.roleId);}
  @Get('defaults') defaults(@AuthUser() u:RequestUser,@Query('idCliente') client?:string,@Query('idServicio') service?:string){return this.service.defaults(u.roleId,client,service);}
  @Get('options/:type') options(@AuthUser() u:RequestUser,@Param('type') type:string,@Query('value') value?:string,@Query('search') search?:string,@Query('clientId') clientId?:string){return this.service.options(type,clientId??search??value,u.roleId);}
 @Post() create(@AuthUser() u:RequestUser,@Body() b:any){return this.service.create(u.userId,u.roleId,b);}
 @Get(':id/print-data') printData(@AuthUser() u:RequestUser,@Param('id') id:string,@Query('orden') order?:string){return this.service.printData(id,u.roleId,order==='1');}
 @Get(':id/support') support(@AuthUser() u:RequestUser,@Param('id') id:string){return this.service.support(id,u.roleId);}
  @Post(':id/support') @UseInterceptors(FileInterceptor('files', { limits: { fileSize: 10 * 1024 * 1024 } })) upload(@AuthUser() u:RequestUser,@Param('id') id:string,@UploadedFile() file:any){return this.service.upload(id,u.roleId,file);}
 @Get(':id/support/:filename') async download(@AuthUser() u:RequestUser,@Param('id') id:string,@Param('filename') filename:string,@Res({passthrough:true}) res:Response){const f=await this.service.download(id,filename,u.roleId);if(!f.ok)throw new NotFoundException(f.message);res.setHeader('Content-Disposition',`attachment; filename="${encodeURIComponent(f.filename)}"`);return new StreamableFile(this.service.readStream(f.path));}
 @Get(':id') get(@AuthUser() u:RequestUser,@Param('id') id:string){return this.service.get(id,u.roleId);}
 @Put(':id') update(@AuthUser() u:RequestUser,@Param('id') id:string,@Body() b:any){return this.service.update(id,u.userId,u.roleId,b);}
 @Post(':id/details') addDetail(@AuthUser() u:RequestUser,@Param('id') id:string,@Body() b:any){return this.service.saveDetail(id,null,u.roleId,b);}
 @Put(':id/details/:detailId') updateDetail(@AuthUser() u:RequestUser,@Param('id') id:string,@Param('detailId') detailId:string,@Body() b:any){return this.service.saveDetail(id,detailId,u.roleId,b);}
 @Delete(':id/details/:detailId') deleteDetail(@AuthUser() u:RequestUser,@Param('id') id:string,@Param('detailId') detailId:string){return this.service.deleteDetail(id,detailId,u.userId,u.roleId);}
 @Get(':id/cost-order-details') costDetails(@AuthUser() u:RequestUser,@Param('id') id:string,@Query('orderId') orderId:string){return this.service.costDetails(id,orderId,u.roleId);}
 @Post(':id/cost-order-details') addCost(@AuthUser() u:RequestUser,@Param('id') id:string,@Body() b:any){return this.service.addCost(id,u.userId,u.roleId,b);}
 @Post(':id/print') print(@AuthUser() u:RequestUser,@Param('id') id:string,@Query('orden') order?:string){return this.service.print(id,u.roleId,order==='1');}
 @Post(':id/anule') anule(@AuthUser() u:RequestUser,@Param('id') id:string,@Body() b:any){return this.service.anule(id,u.userId,u.roleId,b);}
 @Post(':id/duplicate') duplicate(@AuthUser() u:RequestUser,@Param('id') id:string){return this.service.duplicate(id,u.userId,u.roleId);}
 @Post(':id/replace') replace(@AuthUser() u:RequestUser,@Param('id') id:string){return this.service.duplicate(id,u.userId,u.roleId,true);}
 @Post(':id/order') addOrder(@AuthUser() u:RequestUser,@Param('id') id:string,@Body() b:any){return this.service.addOrder(id,u.roleId,b);}
 @Get(':id/orders') orders(@AuthUser() u:RequestUser,@Param('id') id:string){return this.service.orders(id,u.roleId);}
}
