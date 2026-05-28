import {
  Controller, Get, Param, Query, UseGuards,
  HttpException, HttpStatus,
} from '@nestjs/common';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { JwtGuard } from '../auth/jwt.guard';
import { EmpresasService } from './empresas.service';

class ResumenQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(2000)
  @Max(2100)
  ejercicio?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  mes?: number;
}

@Controller('empresas')
@UseGuards(JwtGuard)
export class EmpresasController {
  constructor(private empresasService: EmpresasService) {}

  @Get()
  async findAll() {
    try {
      return await this.empresasService.findAll();
    } catch (error: unknown) {
      console.error('[empresas.findAll] error:', error);
      throw new HttpException(
        'Error al obtener empresas',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Get(':id/resumen')
  async getResumen(
    @Param('id') id: string,
    @Query() query: ResumenQueryDto,
  ) {
    const now = new Date();
    const ejercicio = query.ejercicio ?? now.getFullYear();
    const mes = query.mes ?? now.getMonth() + 1;

    try {
      return await this.empresasService.getResumen(id, ejercicio, mes);
    } catch (error: unknown) {
      if (error instanceof HttpException) throw error;
      throw new HttpException(
        'Error interno',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
