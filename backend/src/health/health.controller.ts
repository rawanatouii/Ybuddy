import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

/** Sonde utilisée par Docker et par le job de déploiement. Ne révèle ni version ni configuration. */
@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(@InjectDataSource() private dataSource: DataSource) {}

  @Get()
  @ApiOperation({ summary: "État de l'API et de la base de données" })
  async check() {
    await this.dataSource.query('SELECT 1');
    return { status: 'ok' };
  }
}
