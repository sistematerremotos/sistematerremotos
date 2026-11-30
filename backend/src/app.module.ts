import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import * as dotenv from 'dotenv';
import { AppController } from './app.controller';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { SubscriptionsModule } from './modules/subscriptions/subscriptions.module';
import { AdminModule } from './modules/admin/admin.module';
import { SismosModule, SISMOS_ENTITIES } from './modules/sismos/sismos.module';
import { ReportesModule, REPORTES_ENTITIES } from './modules/reportes/reportes.module';
import { PrevencionModule } from './modules/prevencion/prevencion.module';

import { Usuario } from './modules/users/entities/usuario.entity';
import { Rol } from './modules/users/entities/rol.entity';
import { PerfilSismologo } from './modules/users/entities/perfil-sismologo.entity';
import { SesionUsuario } from './modules/users/entities/sesion-usuario.entity';
import { Macrodistrito } from './modules/subscriptions/entities/macrodistrito.entity';
import { SuscripcionAlerta } from './modules/subscriptions/entities/suscripcion-alerta.entity';
import { EstadisticasModule } from './modules/estadisticas/estadisticas.module';

dotenv.config();

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'postgres',
      ...(process.env.DATABASE_URL
        ? { url: process.env.DATABASE_URL }
        : {
            host: process.env.DB_HOST || 'localhost',
            port: parseInt(process.env.DB_PORT || '5432', 10),
            username: process.env.DB_USERNAME || 'postgres',
            password: process.env.DB_PASSWORD || '123',
            database: process.env.DB_DATABASE || 'sismopaz_db',
          }),
      ...(process.env.DB_SSL === 'true' || process.env.DATABASE_URL?.includes('supabase.com')
        ? { ssl: { rejectUnauthorized: false } }
        : {}),
      extra: {
        max: parseInt(process.env.DB_POOL_MAX || (process.env.VERCEL ? '1' : '10'), 10),
        idleTimeoutMillis: 10000,
        connectionTimeoutMillis: 10000,
      },
      entities: [
        Usuario,
        Rol,
        PerfilSismologo,
        SesionUsuario,
        Macrodistrito,
        SuscripcionAlerta,
        ...SISMOS_ENTITIES,
        ...REPORTES_ENTITIES,
      ],
      synchronize: false, // Usamos las migraciones/scripts SQL existentes
      logging: false,
    }),
    AuthModule,
    UsersModule,
    SubscriptionsModule,
    AdminModule,
    SismosModule,
    ReportesModule,
    PrevencionModule,
    EstadisticasModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
