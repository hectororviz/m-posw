import { Body, Controller, Get, Header, HttpCode, Param, Post, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CreateFiestaCheckoutDto } from './dto/create-fiesta-checkout.dto';
import { EntradasPublicService } from './entradas-public.service';

@Controller('entradas/public')
export class EntradasPublicController {
  constructor(private readonly publicService: EntradasPublicService) {}

  @Get('fiesta')
  @Header('Cache-Control', 'no-store')
  getFiesta() {
    return this.publicService.getFiesta();
  }

  @Post('checkout')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @HttpCode(201)
  createCheckout(@Body() dto: CreateFiestaCheckoutDto) {
    return this.publicService.createCheckout(dto);
  }

  @Get('orders/:id')
  @Header('Cache-Control', 'no-store')
  getOrder(@Param('id') id: string) {
    return this.publicService.getOrder(id);
  }

  @Get('recuperar')
  @Header('Cache-Control', 'no-store')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  recuperar(@Query('telefono') telefono: string) {
    return this.publicService.recuperarPorTelefono(telefono);
  }
}
