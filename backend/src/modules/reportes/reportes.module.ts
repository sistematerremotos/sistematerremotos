import { Module } from '@nestjs/common';
import { ReportesController } from './reportes.controller';
import { ReportesService } from './reportes.service';
import { PublicReportesController } from './public-reportes.controller';

@Module({ controllers: [ReportesController, PublicReportesController], providers: [ReportesService] })
export class ReportesModule {}
