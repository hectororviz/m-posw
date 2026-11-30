import { IsBoolean, IsDateString, IsInt, IsNotEmpty, IsNumber, IsOptional, IsPositive, IsString, MaxLength, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateEventoDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(32)
  titulo!: string;

  @IsDateString()
  @IsNotEmpty()
  fecha!: string;

  @IsNumber()
  @IsPositive()
  @Type(() => Number)
  precio!: number;

  @IsOptional()
  @IsDateString()
  ventanaDesde?: string;

  @IsOptional()
  @IsDateString()
  ventanaHasta?: string;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;

  // Fiesta / venta web
  @IsOptional()
  @IsNumber()
  @IsPositive()
  @Type(() => Number)
  precioPuerta?: number;

  @IsOptional()
  @IsDateString()
  corteAnticipadaAt?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  cupoMax?: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  descripcion?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  lugar?: string;

  @IsOptional()
  @IsBoolean()
  ventaWebActiva?: boolean;

  @IsOptional()
  @IsBoolean()
  ventaWebDebug?: boolean;
}

export class UpdateEventoDto {
  @IsOptional()
  @IsString()
  @MaxLength(32)
  titulo?: string;

  @IsOptional()
  @IsDateString()
  ventanaDesde?: string;

  @IsOptional()
  @IsDateString()
  ventanaHasta?: string;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  @Type(() => Number)
  precio?: number;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  @Type(() => Number)
  precioPuerta?: number;

  @IsOptional()
  @IsDateString()
  corteAnticipadaAt?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  cupoMax?: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  descripcion?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  lugar?: string;

  @IsOptional()
  @IsBoolean()
  ventaWebActiva?: boolean;

  @IsOptional()
  @IsBoolean()
  ventaWebDebug?: boolean;
}
