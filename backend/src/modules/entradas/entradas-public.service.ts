import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomBytes } from 'crypto';
import { MercadoPagoConfigService } from '../common/mp-config.service';
import { PrismaService } from '../common/prisma.service';
import { CreateFiestaCheckoutDto } from './dto/create-fiesta-checkout.dto';
import { EntradasSalesService } from './entradas-sales.service';

export type PublicFiestaReason =
  | 'AVAILABLE'
  | 'ENTRADAS_DISABLED'
  | 'MP_NOT_LINKED'
  | 'NO_FIESTA'
  | 'CORTE_ALCANZADO'
  | 'CUPO_COMPLETO';

interface MpPreferenceResponse {
  id?: string | number;
  init_point?: string;
  sandbox_init_point?: string;
}

const CHECKOUT_TIMEOUT_MS = 15000;
const SETTING_ID = '941abb3e-8bf2-4f08-b443-b3c98bd0b5ca';

@Injectable()
export class EntradasPublicService {
  private readonly logger = new Logger(EntradasPublicService.name);

  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
    private mpConfig: MercadoPagoConfigService,
    private sales: EntradasSalesService,
  ) {}

  async getFiesta() {
    const setting = await this.prisma.setting.findUnique({
      where: { id: SETTING_ID },
      select: { enableEntradasModule: true, storeName: true, clubName: true, logoUrl: true },
    });
    const base = {
      storeName: setting?.storeName ?? 'm-POSw',
      clubName: setting?.clubName ?? '',
      logoUrl: setting?.logoUrl ?? null,
    };
    if (!setting?.enableEntradasModule) {
      return { available: false as const, reason: 'ENTRADAS_DISABLED' as const, ...base };
    }
    const full = await this.prisma.setting.findFirst({
      select: { mpLinked: true, mpAccessToken: true },
    });
    const evento = await this.prisma.entradaEvento.findFirst({
      where: { ventaWebActiva: true, activo: true },
      orderBy: { fecha: 'asc' },
    });
    if (!evento) {
      return { available: false as const, reason: 'NO_FIESTA' as const, ...base };
    }
    const now = new Date();
    if (evento.corteAnticipadaAt && now > evento.corteAnticipadaAt) {
      return { available: false as const, reason: 'CORTE_ALCANZADO' as const, ...base, evento: this.toPublic(evento, 0, 0) };
    }
    // La preventa web vive antes de la ventana (la ventana rige terminal/puerta
    // el día del evento): publicada + activa vende hasta el corte o el fin del evento.
    if (now > evento.ventanaHasta) {
      return { available: false as const, reason: 'NO_FIESTA' as const, ...base };
    }
    if (!full?.mpLinked || !full?.mpAccessToken) {
      // Modo prueba: no exige MP vinculado
      if (!evento.ventaWebDebug) {
        return { available: false as const, reason: 'MP_NOT_LINKED' as const, ...base, evento: this.toPublic(evento, 0, 0) };
      }
    }
    const [vendidos, pendientes] = await Promise.all([
      this.prisma.ticketUnit.count({ where: { eventoId: evento.id } }),
      this.prisma.ticketSale.aggregate({
        where: { eventoId: evento.id, status: 'PENDING' },
        _sum: { cantidad: true },
      }),
    ]);
    const reservados = vendidos + (pendientes._sum.cantidad ?? 0);
    const quedan = evento.cupoMax != null ? Math.max(0, evento.cupoMax - reservados) : null;
    if (quedan !== null && quedan <= 0) {
      return { available: false as const, reason: 'CUPO_COMPLETO' as const, ...base, evento: this.toPublic(evento, vendidos, quedan) };
    }
    return { available: true as const, reason: 'AVAILABLE' as const, ...base, evento: this.toPublic(evento, vendidos, quedan) };
  }

  private toPublic(evento: {
    id: string; titulo: string; fecha: Date; precio: unknown; precioPuerta: unknown;
    corteAnticipadaAt: Date | null; cupoMax: number | null; descripcion: string | null; lugar: string | null;
    ventaWebDebug: boolean;
  }, vendidos: number, quedan: number | null) {
    return {
      id: evento.id,
      titulo: evento.titulo,
      fecha: evento.fecha,
      lugar: evento.lugar,
      descripcion: evento.descripcion,
      precio: evento.precio?.toString() ?? '0',
      precioPuerta: evento.precioPuerta?.toString() ?? null,
      corteAnticipadaAt: evento.corteAnticipadaAt,
      cupoMax: evento.cupoMax,
      vendidos,
      quedan,
      debug: evento.ventaWebDebug,
    };
  }

  async createCheckout(dto: CreateFiestaCheckoutDto) {
    const fiesta = await this.getFiesta();
    if (!fiesta.available || !('evento' in fiesta) || !fiesta.evento) {
      throw new ServiceUnavailableException({ code: 'NO_DISPONIBLE', message: 'La venta web no está disponible' });
    }
    const evento = fiesta.evento;
    if (dto.eventoId !== evento.id) {
      throw new BadRequestException({ code: 'EVENTO_INVALIDO', message: 'Evento no disponible' });
    }
    if (!Number.isInteger(dto.cantidad) || dto.cantidad < 1 || dto.cantidad > 10) {
      throw new BadRequestException({ code: 'CANTIDAD_INVALIDA', message: 'Cantidad entre 1 y 10' });
    }
    // Titulares opcionales por ahora (solo datos del comprador en la UI):
    // si no vienen o vienen incompletos, se usa el nombre del comprador.
    const comprador = dto.compradorNombre.trim().slice(0, 120);
    const rawTitulares = Array.isArray(dto.titulares) ? dto.titulares : [];
    const titulares = Array.from({ length: dto.cantidad }, (_, i) => ({
      nombre: ((rawTitulares[i]?.nombre ?? '').trim() || comprador).slice(0, 120),
      dni: ((rawTitulares[i]?.dni ?? '').trim()).slice(0, 20),
    }));
    if (titulares.some((t) => !t.nombre)) {
      throw new BadRequestException({ code: 'TITULARES_INVALIDOS', message: 'Completá tu nombre' });
    }
    if (evento.quedan !== null && dto.cantidad > evento.quedan) {
      throw new BadRequestException({ code: 'CUPO_INSUFICIENTE', message: `Quedan ${evento.quedan} entradas` });
    }

    const device = await this.ensureWebDevice();
    const precioUnit = Number(evento.precio);
    const total = Math.round(precioUnit * dto.cantidad * 100) / 100;

    const sale = await this.prisma.ticketSale.create({
      data: {
        fixtureId: null,
        eventoId: evento.id,
        sector: null,
        cantidad: dto.cantidad,
        precioUnit,
        descuento: 0,
        total,
        paymentMethod: 'MP_QR',
        status: 'PENDING',
        deviceId: device.id,
        compradorNombre: dto.compradorNombre.trim().slice(0, 120),
        compradorTelefono: dto.compradorTelefono.trim().slice(0, 40),
        titulares,
        requestId: `web-${randomBytes(8).toString('hex')}`,
      },
    });
    const externalReference = `ticket-${sale.id}`;
    await this.prisma.ticketSale.update({
      where: { id: sale.id },
      data: { mpExternalReference: externalReference },
    });

    const baseUrl = this.resolveReturnBase(dto.returnBaseUrl);
    const returnUrl = `${baseUrl}/entradas/retorno?orderId=${sale.id}`;
    // Modo prueba: sin MP — aprueba directo y vuelve a la orden
    if (evento.debug) {
      await this.sales.approveSale(sale.id, new Date());
      this.logger.log(`Checkout fiesta DEBUG aprobado sale=${sale.id} evento=${evento.id}`);
      return { orderId: sale.id, initPoint: returnUrl, debug: true };
    }
    const preference = await this.createPreference({
      title: `Entradas ${evento.titulo} x${dto.cantidad}`,
      unitPrice: total,
      externalReference,
      successUrl: returnUrl,
      failureUrl: returnUrl,
      pendingUrl: returnUrl,
    });
    await this.prisma.ticketSale.update({
      where: { id: sale.id },
      data: { mpOrderId: String(preference.id ?? '') },
    });
    this.logger.log(`Checkout fiesta creado sale=${sale.id} evento=${evento.id} cant=${dto.cantidad}`);
    return { orderId: sale.id, initPoint: preference.init_point };
  }

  async getOrder(orderId: string) {
    const sale = await this.prisma.ticketSale.findUnique({
      where: { id: orderId },
      include: {
        evento: true,
        units: { orderBy: { nro: 'asc' } },
      },
    });
    if (!sale || !sale.eventoId || !sale.evento) throw new NotFoundException('Orden no encontrada');
    const approved = sale.status === 'APPROVED';
    return {
      orderId: sale.id,
      status: sale.status,
      evento: { id: sale.evento.id, titulo: sale.evento.titulo, fecha: sale.evento.fecha, lugar: sale.evento.lugar },
      cantidad: sale.cantidad,
      total: sale.total.toString(),
      compradorNombre: sale.compradorNombre,
      paidAt: sale.paidAt,
      mpPaymentId: sale.mpPaymentId,
      entries: approved
        ? sale.units.map((u) => ({
            codigo: u.codigo,
            accessCode: u.accessCode,
            titularNombre: u.titularNombre,
            titularDni: u.titularDni,
          }))
        : [],
    };
  }

  async recuperarPorTelefono(telefono: string) {
    const tel = (telefono ?? '').trim();
    if (tel.length < 4) throw new BadRequestException('Teléfono muy corto');
    const sales = await this.prisma.ticketSale.findMany({
      where: { compradorTelefono: tel, status: 'APPROVED', eventoId: { not: null } },
      include: { evento: true, units: { orderBy: { nro: 'asc' } } },
      orderBy: { createdAt: 'desc' },
      take: 10,
    });
    return sales.map((s) => ({
      orderId: s.id,
      evento: s.evento ? { id: s.evento.id, titulo: s.evento.titulo, fecha: s.evento.fecha } : null,
      cantidad: s.cantidad,
      paidAt: s.paidAt,
      entries: s.units.map((u) => ({
        codigo: u.codigo,
        accessCode: u.accessCode,
        titularNombre: u.titularNombre,
        titularDni: u.titularDni,
      })),
    }));
  }

  private async ensureWebDevice() {
    const existing = await this.prisma.posDevice.findFirst({ where: { nombre: 'VENTA WEB' } });
    if (existing) return existing;
    return this.prisma.posDevice.create({
      data: {
        nombre: 'VENTA WEB',
        tipo: 'ENTRADAS',
        tokenHash: `web-${randomBytes(16).toString('hex')}`,
        activo: true,
      },
    });
  }

  private resolveReturnBase(input?: string): string {
    const fallback = this.defaultPublicBase();
    if (!input) return fallback;
    try {
      const url = new URL(input);
      const host = url.hostname.toLowerCase();
      const ok =
        host === 'localhost' ||
        host === '127.0.0.1' ||
        host.endsWith('.mposw.com.ar') ||
        host === 'mposw.com.ar' ||
        host.endsWith('.csdsoler.com.ar') ||
        host === 'csdsoler.com.ar';
      if ((url.protocol === 'https:' || url.protocol === 'http:') && ok) {
        return url.origin;
      }
    } catch {
      // ignorar y usar fallback
    }
    return fallback;
  }

  private defaultPublicBase(): string {
    const subdomain = this.config.get<string>('INSTANCE_SUBDOMAIN');
    if (subdomain) return `https://${subdomain}.mposw.com.ar`;
    const cors = this.config.get<string>('CORS_ORIGIN');
    if (cors) {
      try {
        return new URL(cors).origin;
      } catch {
        // ignorar
      }
    }
    return 'https://pos.csdsoler.com.ar';
  }

  private getNotificationUrl(): string {
    const explicit = this.config.get<string>('MP_WEBHOOK_URL');
    if (explicit) return explicit;
    const subdomain = this.config.get<string>('INSTANCE_SUBDOMAIN');
    if (subdomain) return `https://${subdomain}.mposw.com.ar/api/webhooks/mercadopago`;
    return 'https://pos.csdsoler.com.ar/api/webhooks/mercadopago';
  }

  private async createPreference(input: {
    title: string;
    unitPrice: number;
    externalReference: string;
    successUrl: string;
    failureUrl: string;
    pendingUrl: string;
  }): Promise<{ id: string; init_point: string }> {
    const token = await this.mpConfig.getAccessToken();
    if (!token) {
      throw new HttpException('Pago online no configurado', HttpStatus.SERVICE_UNAVAILABLE);
    }
    const setting = await this.prisma.setting.findFirst({ select: { storeName: true } });
    const descriptor = (setting?.storeName ?? 'MPOSW').slice(0, 18);
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    const body = {
      items: [
        {
          title: input.title.slice(0, 200),
          quantity: 1,
          unit_price: Math.round(input.unitPrice * 100) / 100,
          currency_id: this.config.get<string>('MP_CURRENCY_ID') || 'ARS',
        },
      ],
      external_reference: input.externalReference,
      back_urls: { success: input.successUrl, failure: input.failureUrl, pending: input.pendingUrl },
      auto_return: 'approved',
      notification_url: this.getNotificationUrl(),
      statement_descriptor: descriptor,
      expires: true,
      expiration_date_to: expiresAt,
    };
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), CHECKOUT_TIMEOUT_MS);
    try {
      const headers: Record<string, string> = {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      };
      const integrator = process.env.MP_INTEGRATOR_ID;
      if (integrator) headers['X-Integrator-Id'] = integrator;
      const res = await fetch('https://api.mercadopago.com/checkout/preferences', {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      const text = await res.text();
      let data: MpPreferenceResponse = {};
      try {
        data = text ? (JSON.parse(text) as MpPreferenceResponse) : {};
      } catch {
        throw new HttpException('Respuesta inválida de Mercado Pago', HttpStatus.BAD_GATEWAY);
      }
      if (!res.ok || !data.init_point) {
        this.logger.error(`MP preference fiesta failed HTTP ${res.status}: ${text.slice(0, 500)}`);
        throw new HttpException('No se pudo generar el link de pago', HttpStatus.BAD_GATEWAY);
      }
      return { id: String(data.id ?? ''), init_point: data.init_point };
    } catch (error) {
      if (error instanceof HttpException) throw error;
      this.logger.error(`MP preference fiesta network error: ${error}`);
      throw new HttpException('No se pudo comunicar con Mercado Pago', HttpStatus.BAD_GATEWAY);
    } finally {
      clearTimeout(timeout);
    }
  }
}
