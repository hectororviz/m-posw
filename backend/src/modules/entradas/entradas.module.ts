import { Module } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import { UsersModule } from '../users/users.module';
import { SalesModule } from '../sales/sales.module';
import { SociosModule } from '../socios/socios.module';
import { AcreedoresModule } from '../acreedores/acreedores.module';
import { MercadoPagoOauthModule } from '../mercadopago-oauth/mercadopago-oauth.module';
import { EntradasAdminController } from './entradas-admin.controller';
import { EntradasDeviceController } from './entradas-device.controller';
import { DeviceLookupController } from './device-lookup.controller';
import { DeviceMeController } from './device-me.controller';
import { DispositivosController } from './dispositivos.controller';
import { PosDeviceController } from './pos-device.controller';
import { EntradasPublicController } from './entradas-public.controller';
import { EntradasPublicService } from './entradas-public.service';
import { EntradasSharedController } from './entradas-shared.controller';
import { EntradasAdminService } from './entradas-admin.service';
import { EntradasBeneficiosService } from './entradas-beneficios.service';
import { EntradasSalesService } from './entradas-sales.service';
import { PosDeviceService } from './pos-device.service';
import { EntradasDeviceGuard } from './device.guard';
import { EntradasAccesoService } from './entradas-acceso.service';
import { EntradasFlexibleGuard } from './entradas-flexible.guard';
import { MercadoPagoConfigService } from '../common/mp-config.service';

@Module({
  controllers: [EntradasSharedController, EntradasAdminController, EntradasDeviceController, DeviceLookupController, DeviceMeController, DispositivosController, PosDeviceController, EntradasPublicController],
  imports: [UsersModule, SalesModule, SociosModule, AcreedoresModule, MercadoPagoOauthModule],
  providers: [EntradasAdminService, EntradasBeneficiosService, EntradasSalesService, EntradasAccesoService, EntradasPublicService, MercadoPagoConfigService, PosDeviceService, EntradasDeviceGuard, EntradasFlexibleGuard, PrismaService],
  exports: [EntradasAdminService, EntradasBeneficiosService, EntradasSalesService, EntradasAccesoService, EntradasPublicService],
})
export class EntradasModule {}
