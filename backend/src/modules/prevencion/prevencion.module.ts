import { Module } from '@nestjs/common';
import { PrevencionController } from './prevencion.controller';
import { PrevencionService } from './prevencion.service';

@Module({ controllers: [PrevencionController], providers: [PrevencionService] })
export class PrevencionModule {}
