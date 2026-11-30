import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomBytes } from 'crypto';
import { PrismaService } from '../common/prisma.service';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const ACCESS_CODE_LENGTH = 16;

export function makeAccessCode(): string {
  const bytes = randomBytes(ACCESS_CODE_LENGTH);
  let out = '';
  for (let i = 0; i < ACCESS_CODE_LENGTH; i++) out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  // Grupos de 4 para lectura/tipeo: XXXX-XXXX-XXXX-XXXX
  return `${out.slice(0, 4)}-${out.slice(4, 8)}-${out.slice(8, 12)}-${out.slice(12, 16)}`;
}

export function normalizeAccessCode(input: string): string {
  return (input ?? '').trim().toUpperCase().replace(/\s+/g, '');
}

@Injectable()
export class EntradasAccesoService {
  constructor(private readonly prisma: PrismaService) {}

  private async findUnit(rawCode: string) {
    const code = normalizeAccessCode(rawCode);
    if (!code) throw new BadRequestException('Código requerido');
    const flat = code.replace(/-/g, '');
    const candidates = [code];
    // Aceptar con/sin guiones
    if (code.includes('-')) candidates.push(flat);
    else if (flat.length === 16) candidates.push(`${flat.slice(0, 4)}-${flat.slice(4, 8)}-${flat.slice(8, 12)}-${flat.slice(12, 16)}`);
    // QR puede traer prefijo ING:
    const bare = code.startsWith('ING:') ? code.slice(4) : code;
    if (bare !== code) candidates.push(bare);

    const include = {
      fixture: { include: { torneo: true, rival: true } },
      evento: true,
      sale: {
        select: {
          id: true, status: true, cantidad: true,
          compradorNombre: true, compradorTelefono: true, compradorDni: true,
          mpPaymentId: true, mpMerchantOrderId: true, paidAt: true,
        },
      },
      accesoConsumo: true,
    } as const;

    const byAccess = await this.prisma.ticketUnit.findFirst({
      where: { accessCode: { in: candidates } },
      include,
    });
    if (byAccess) return byAccess;
    return this.prisma.ticketUnit.findFirst({
      where: { codigo: code },
      include,
    });
  }

  async validate(rawCode: string, canal: string, userId?: string) {
    const unit = await this.findUnit(rawCode);
    if (!unit) {
      throw new NotFoundException({ code: 'ACCESO_NO_ENCONTRADO', message: 'Entrada no válida' });
    }
    const consumido = !!unit.accesoConsumo || !!unit.usadoAt;
    const aprobada = unit.sale.status === 'APPROVED';
    const disponible = aprobada && !consumido;
    this.prisma.entradaAccesoValidacion
      .create({ data: { ticketUnitId: unit.id, canal, resultado: disponible ? 'OK' : consumido ? 'YA_USADO' : 'NO_APROBADA', userId: userId ?? null } })
      .catch(() => undefined);
    // Quién marcó el ingreso (para el lateral de duplicados)
    let consumidoPor: string | null = null;
    const consumoUserId = unit.accesoConsumo?.usadoPorUserId ?? unit.usadoPorUserId ?? null;
    if (consumido && consumoUserId) {
      const u = await this.prisma.user.findUnique({ where: { id: consumoUserId }, select: { username: true } }).catch(() => null);
      consumidoPor = u?.username ?? null;
    }
    return {
      code: unit.accessCode ?? unit.codigo,
      codigo: unit.codigo,
      titularNombre: unit.titularNombre ?? null,
      titularDni: unit.titularDni ?? null,
      fixture: unit.fixtureId
        ? { id: unit.fixtureId, torneo: unit.fixture?.torneo.nombre ?? '', rival: unit.fixture?.rival.nombre ?? '', fecha: unit.fixture?.fecha ?? null }
        : null,
      evento: unit.eventoId ? { id: unit.eventoId, titulo: unit.evento?.titulo ?? '', fecha: unit.evento?.fecha ?? null } : null,
      venta: {
        id: unit.sale.id,
        status: unit.sale.status,
        cantidad: unit.sale.cantidad,
        compradorNombre: unit.sale.compradorNombre ?? null,
        compradorTelefono: unit.sale.compradorTelefono ?? null,
        compradorDni: unit.sale.compradorDni ?? null,
        mpPaymentId: unit.sale.mpPaymentId ?? null,
        paidAt: unit.sale.paidAt ?? null,
      },
      consumido,
      consumo: consumido
        ? {
            at: unit.accesoConsumo?.createdAt ?? unit.usadoAt ?? null,
            canal: unit.accesoConsumo?.canal ?? 'PUERTA',
            por: consumidoPor,
          }
        : null,
      consumidoAt: unit.accesoConsumo?.createdAt ?? unit.usadoAt ?? null,
      disponible,
      motivoNoDisponible: !aprobada ? 'Venta no aprobada' : consumido ? 'Ya ingresó' : null,
    };
  }

  async consume(rawCode: string, input: { canal: string; userId?: string }) {
    const code = normalizeAccessCode(rawCode);
    const unit = await this.findUnit(code);
    if (!unit) {
      throw new NotFoundException({ code: 'ACCESO_NO_ENCONTRADO', message: 'Entrada no válida' });
    }
    if (unit.sale.status !== 'APPROVED') {
      throw new BadRequestException({ code: 'VENTA_NO_APROBADA', message: 'La venta aún no está aprobada' });
    }
    if (unit.accesoConsumo || unit.usadoAt) {
      throw new ConflictException({ code: 'YA_USADO', message: 'Esta entrada ya ingresó' });
    }
    try {
      await this.prisma.$transaction([
        this.prisma.entradaAccesoConsumo.create({
          data: { ticketUnitId: unit.id, usadoPorUserId: input.userId ?? null, canal: input.canal },
        }),
        this.prisma.ticketUnit.update({
          where: { id: unit.id },
          data: { usadoAt: new Date(), usadoPorUserId: input.userId ?? null },
        }),
        this.prisma.entradaAccesoValidacion.create({
          data: { ticketUnitId: unit.id, canal: input.canal, resultado: 'OK', userId: input.userId ?? null },
        }),
      ]);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException({ code: 'YA_USADO', message: 'Esta entrada ya ingresó' });
      }
      throw error;
    }
    return { code: unit.accessCode ?? unit.codigo, codigo: unit.codigo, consumido: true };
  }

  async buscar(q: string) {
    const query = (q ?? '').trim();
    if (query.length < 2) throw new BadRequestException('Búsqueda muy corta');
    const upper = query.toUpperCase();
    const units = await this.prisma.ticketUnit.findMany({
      where: {
        OR: [
          { accessCode: upper },
          { codigo: upper },
          { titularDni: query },
          { titularNombre: { contains: query, mode: 'insensitive' } },
          { sale: { compradorTelefono: { contains: query } } },
          { sale: { compradorDni: query } },
          { sale: { compradorNombre: { contains: query, mode: 'insensitive' } } },
          { sale: { mpPaymentId: query } },
        ],
      },
      include: {
        fixture: { include: { torneo: true, rival: true } },
        evento: true,
        sale: { select: { id: true, status: true, compradorNombre: true, compradorTelefono: true, mpPaymentId: true, paidAt: true } },
        accesoConsumo: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
    return units.map((u) => ({
      code: u.accessCode ?? u.codigo,
      codigo: u.codigo,
      titularNombre: u.titularNombre ?? null,
      titularDni: u.titularDni ?? null,
      evento: u.eventoId ? { id: u.eventoId, titulo: u.evento?.titulo ?? '' } : null,
      fixture: u.fixtureId ? { id: u.fixtureId, torneo: u.fixture?.torneo.nombre ?? '', rival: u.fixture?.rival.nombre ?? '' } : null,
      venta: u.sale,
      consumido: !!u.accesoConsumo || !!u.usadoAt,
      consumidoAt: u.accesoConsumo?.createdAt ?? u.usadoAt ?? null,
    }));
  }
}
