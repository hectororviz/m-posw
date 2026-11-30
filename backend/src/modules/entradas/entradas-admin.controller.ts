import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, Res, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import type { Response } from 'express';
import { FileInterceptor } from '@nestjs/platform-express';
import { ModuleAccess, ModuleKey } from '@prisma/client';
import { memoryStorage } from 'multer';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { ModuleAccessGuard } from '../common/module-access.guard';
import { RequireModule } from '../common/module-access.decorator';
import { MAX_IMAGE_BYTES } from '../common/upload.constants';
import { EntradasAdminService } from './entradas-admin.service';
import { EntradasBeneficiosService } from './entradas-beneficios.service';
import { EntradasAccesoService } from './entradas-acceso.service';
import { CreateEventoDto, UpdateEventoDto } from './dto/create-evento.dto';
import { CreateFixtureDto, UpdateFixtureDto } from './dto/create-fixture.dto';
import { CreateRivalDto } from './dto/create-rival.dto';
import { CreateTorneoDto } from './dto/create-torneo.dto';
import { CreateEntradaBeneficioDto } from './dto/create-entrada-beneficio.dto';
import { UpdateEntradaBeneficioDto } from './dto/update-entrada-beneficio.dto';
import { SelectEntradasPosDto, SetupEntradasPosDto } from './dto/mp-pos.dto';
import { UpdateTemplateDto } from './dto/update-template.dto';

@Controller('entradas')
@UseGuards(JwtAuthGuard, ModuleAccessGuard)
@RequireModule(ModuleKey.ENTRADAS, ModuleAccess.READ)
export class EntradasAdminController {
  constructor(
    private readonly admin: EntradasAdminService,
    private readonly beneficios: EntradasBeneficiosService,
    private readonly acceso: EntradasAccesoService,
  ) {}

  // ── Torneos ──
  @Get('torneos')
  torneos() {
    return this.admin.listTorneos();
  }

  @Post('torneos')
  @RequireModule(ModuleKey.ENTRADAS, ModuleAccess.FULL)
  createTorneo(@Body() dto: CreateTorneoDto) {
    return this.admin.createTorneo(dto);
  }

  @Patch('torneos/:id')
  @RequireModule(ModuleKey.ENTRADAS, ModuleAccess.FULL)
  updateTorneo(@Param('id') id: string, @Body() dto: Partial<CreateTorneoDto>) {
    return this.admin.updateTorneo(id, dto);
  }

  // ── Rivales ──
  @Get('rivales')
  rivales() {
    return this.admin.listRivales();
  }

  @Post('rivales')
  @RequireModule(ModuleKey.ENTRADAS, ModuleAccess.FULL)
  createRival(@Body() dto: CreateRivalDto) {
    return this.admin.createRival(dto);
  }

  @Patch('rivales/:id')
  @RequireModule(ModuleKey.ENTRADAS, ModuleAccess.FULL)
  updateRival(@Param('id') id: string, @Body() dto: Partial<CreateRivalDto>) {
    return this.admin.updateRival(id, dto);
  }

  // ── Fixtures ──
  @Get('fixtures')
  fixtures(@Query('from') from?: string, @Query('to') to?: string) {
    return this.admin.listFixtures(from, to);
  }

  // Fixtures (calendario) operables con READ: el personal de puerta
  // programa partidos y ventanas sin tocar ABM/diseño/dispositivos.
  @Post('fixtures')
  @RequireModule(ModuleKey.ENTRADAS, ModuleAccess.READ)
  createFixture(@Body() dto: CreateFixtureDto) {
    return this.admin.createFixture(dto);
  }

  @Patch('fixtures/:id')
  @RequireModule(ModuleKey.ENTRADAS, ModuleAccess.READ)
  updateFixture(@Param('id') id: string, @Body() dto: UpdateFixtureDto) {
    return this.admin.updateFixture(id, dto);
  }

  @Delete('fixtures/:id')
  @RequireModule(ModuleKey.ENTRADAS, ModuleAccess.READ)
  deleteFixture(@Param('id') id: string) {
    return this.admin.deleteFixture(id);
  }

  // ── Eventos especiales (mismo permiso que fixtures: READ opera) ──
  @Get('eventos')
  eventos(@Query('from') from?: string, @Query('to') to?: string) {
    return this.admin.listEventos(from, to);
  }

  @Post('eventos')
  @RequireModule(ModuleKey.ENTRADAS, ModuleAccess.READ)
  createEvento(@Body() dto: CreateEventoDto) {
    return this.admin.createEvento(dto);
  }

  @Patch('eventos/:id')
  @RequireModule(ModuleKey.ENTRADAS, ModuleAccess.READ)
  updateEvento(@Param('id') id: string, @Body() dto: UpdateEventoDto) {
    return this.admin.updateEvento(id, dto);
  }

  @Delete('eventos/:id')
  @RequireModule(ModuleKey.ENTRADAS, ModuleAccess.READ)
  deleteEvento(@Param('id') id: string) {
    return this.admin.deleteEvento(id);
  }

  // ── Dispositivos: movidos a DispositivosController (/dispositivos,
  // bajo CONFIGURACION). Ver device-lookup/dispositivos controllers.

  // ── POS Mercado Pago dedicado (legacy: sin lectores activos) ──
  @Get('mp-pos')
  mpPosStatus() {
    return this.admin.mpPosStatus();
  }

  @Get('mp-pos/detect-stores')
  mpPosDetectStores() {
    return this.admin.mpPosDetectStores();
  }

  @Post('mp-pos/select')
  @RequireModule(ModuleKey.ENTRADAS, ModuleAccess.FULL)
  mpPosSelect(@Body() dto: SelectEntradasPosDto) {
    return this.admin.mpPosSelect(dto.storeId, dto.posId);
  }

  @Post('mp-pos/setup')
  @RequireModule(ModuleKey.ENTRADAS, ModuleAccess.FULL)
  mpPosSetup(@Body() dto: SetupEntradasPosDto) {
    return this.admin.mpPosSetup(dto);
  }

  @Post('mp-pos/disconnect')
  @RequireModule(ModuleKey.ENTRADAS, ModuleAccess.FULL)
  mpPosDisconnect() {
    return this.admin.mpPosDisconnect();
  }

  // ── Beneficios de bufet ──
  // ABM: FULL. Validar/consumir: READ (puerta/cantina operan sin FULL).
  @Get('beneficios')
  listBeneficios() {
    return this.beneficios.list();
  }

  @Post('beneficios')
  @RequireModule(ModuleKey.ENTRADAS, ModuleAccess.FULL)
  createBeneficio(@Body() dto: CreateEntradaBeneficioDto) {
    return this.beneficios.create(dto);
  }

  @Patch('beneficios/:id')
  @RequireModule(ModuleKey.ENTRADAS, ModuleAccess.FULL)
  updateBeneficio(@Param('id') id: string, @Body() dto: UpdateEntradaBeneficioDto) {
    return this.beneficios.update(id, dto);
  }

  @Delete('beneficios/:id')
  @RequireModule(ModuleKey.ENTRADAS, ModuleAccess.FULL)
  removeBeneficio(@Param('id') id: string) {
    return this.beneficios.remove(id);
  }

  @Get('beneficios/validar/:code')
  @RequireModule(ModuleKey.ENTRADAS, ModuleAccess.READ)
  validarBeneficio(@Param('code') code: string) {
    return this.beneficios.validate(code, 'WEB');
  }

  @Post('beneficios/validar/:code/consumir')
  @RequireModule(ModuleKey.ENTRADAS, ModuleAccess.READ)
  consumirBeneficio(@Param('code') code: string, @Req() req: any) {
    const usuarioId = req.user?.sub || req.user?.id || undefined;
    return this.beneficios.consume(code, { canal: 'WEB', usuarioId });
  }

  // ── Acceso puerta: validar/consumir QR de ingreso (hash) o E-xxx ──
  // READ para que colaboradores de puerta operen sin FULL.
  @Get('acceso/buscar')
  @RequireModule(ModuleKey.ENTRADAS, ModuleAccess.READ)
  buscarAcceso(@Query('q') q: string) {
    return this.acceso.buscar(q);
  }

  @Get('acceso/validar/:code')
  @RequireModule(ModuleKey.ENTRADAS, ModuleAccess.READ)
  validarAcceso(@Param('code') code: string) {
    return this.acceso.validate(code, 'PUERTA-WEB');
  }

  @Post('acceso/validar/:code/consumir')
  @RequireModule(ModuleKey.ENTRADAS, ModuleAccess.READ)
  consumirAcceso(@Param('code') code: string, @Req() req: any) {
    const usuarioId = req.user?.sub || req.user?.id || undefined;
    return this.acceso.consume(code, { canal: 'PUERTA-WEB', userId: usuarioId });
  }

  // ── Ventas ──
  @Get('sales')
  sales(
    @Query('fixtureId') fixtureId?: string,
    @Query('eventoId') eventoId?: string,
    @Query('status') status?: string,
  ) {
    return this.admin.listSales(fixtureId, eventoId, status);
  }

  @Get('sales/summary')
  salesSummary(@Query('fixtureId') fixtureId?: string, @Query('eventoId') eventoId?: string) {
    return this.admin.salesSummary(fixtureId, eventoId);
  }

  @Get('sales/jornada')
  jornadaResumen(@Query('fixtureId') fixtureId?: string, @Query('eventoId') eventoId?: string) {
    return this.admin.jornadaResumen(fixtureId, eventoId);
  }

  @Get('sales/jornada.pdf')
  async jornadaPdf(
    @Query('fixtureId') fixtureId: string | undefined,
    @Query('eventoId') eventoId: string | undefined,
    @Res() res: Response,
  ) {
    const { buffer, filename } = await this.admin.jornadaPdf(fixtureId, eventoId);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${filename}"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  // ── Template + escudo ──
  // (los GET viven en EntradasSharedController: misma ruta para JWT y device token)
  @Get('ticket-assets/escudo-info')
  escudoInfo() {
    return this.admin.getEscudo().then((row) => ({
      version: row.version,
      widthPx: row.widthPx,
      hasImage: !!row.pngBase64,
      updatedAt: row.updatedAt,
    }));
  }

  @Patch('ticket-template')
  @RequireModule(ModuleKey.ENTRADAS, ModuleAccess.FULL)
  updateTemplate(@Body() dto: UpdateTemplateDto) {
    return this.admin.updateTemplate(dto);
  }

  @Post('ticket-assets/escudo')
  @RequireModule(ModuleKey.ENTRADAS, ModuleAccess.FULL)
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage(), limits: { fileSize: MAX_IMAGE_BYTES } }))
  uploadEscudo(@UploadedFile() file: Express.Multer.File, @Body() body: { widthPx?: string }) {
    return this.admin.uploadEscudo(file, Number(body?.widthPx) || 256).then((row) => ({
      version: row.version,
      widthPx: row.widthPx,
      hasImage: !!row.pngBase64,
      updatedAt: row.updatedAt,
    }));
  }
}
