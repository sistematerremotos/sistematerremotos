import { Controller, Get } from '@nestjs/common';
import { ReportesService } from './reportes.service';

@Controller('api/public/reportes')
export class PublicReportesController {
  constructor(private readonly service: ReportesService) {}
  @Get() listarValidados() { return this.service.listarValidados(); }
}
