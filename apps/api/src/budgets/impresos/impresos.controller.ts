import { Body, Controller, Get, NotFoundException, Param, Post, Put, Query, Res, StreamableFile, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import { AuthGuard } from '../../auth/auth.guard';
import { AuthUser, RequestUser } from '../../auth/auth-user.decorator';
import { ImpresosService } from './impresos.service';

@Controller('budgets/impresos')
@UseGuards(AuthGuard)
export class ImpresosController {
  constructor(private readonly service: ImpresosService) {}

  @Get(':id/document/:action')
  document(@AuthUser() user: RequestUser, @Param('id') id: string, @Param('action') action: 'print'|'print-order'|'support') {
    return this.service.document(user,id,action);
  }

  @Post(':id/document/:action')
  @UseInterceptors(FileInterceptor('files', { limits: { fileSize: 10 * 1024 * 1024, files: 1 } }))
  async upload(@AuthUser() user: RequestUser, @Param('id') id: string,
    @Param('action') action: 'support-upload', @UploadedFile() file?: {originalname:string;mimetype:string;buffer:Buffer}) {
    return this.service.document(user,id,action,file && {originalname:file.originalname,mimetype:file.mimetype,buffer:file.buffer});
  }

  @Get(':id/document/:action/:filename')
  async download(@AuthUser() user: RequestUser, @Param('id') id: string, @Param('action') action: 'support-download',
    @Param('filename') filename: string, @Res({passthrough:true}) response: Response) {
    const result = await this.service.document(user,id,action,filename);
    if (!result.success || !Buffer.isBuffer(result.data)) throw new NotFoundException(result.message);
    response.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(filename)}"`);
    return new StreamableFile(result.data);
  }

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
