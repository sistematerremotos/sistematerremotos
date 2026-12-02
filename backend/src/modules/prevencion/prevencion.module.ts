import { Module } from '@nestjs/common';
import { PrevencionController } from './prevencion.controller';
import { PrevencionService } from './prevencion.service';
import { ComunidadModule } from './comunidad/comunidad.module';

@Module({
  imports: [ComunidadModule],
  controllers: [PrevencionController],
  providers: [PrevencionService],
})
export class PrevencionModule {}
