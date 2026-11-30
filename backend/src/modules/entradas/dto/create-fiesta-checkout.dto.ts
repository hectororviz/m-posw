import { IsArray, IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, Max, MaxLength, Min, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

class TitularInput {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  nombre!: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  dni?: string;
}

export class CreateFiestaCheckoutDto {
  @IsUUID()
  eventoId!: string;

  @IsInt()
  @Min(1)
  @Max(10)
  cantidad!: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  compradorNombre!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  compradorTelefono!: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TitularInput)
  titulares?: TitularInput[];

  @IsOptional()
  @IsString()
  @MaxLength(300)
  returnBaseUrl?: string;
}
