import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThrottlerModule } from '@nestjs/throttler';
import { JwtModule } from '@nestjs/jwt';
import { AuthModule } from './auth/auth.module';
import { EmpleadosModule, SucursalesModule, HorariosModule, FeriadosModule, ReportesModule, BiometricoModule } from './modules';
import { MarcacionesModule } from './marcaciones/marcaciones.module';
import { EventsGateway } from './events/events.gateway';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),

    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) => {
        const dbUrl = cfg.get('DATABASE_URL');
        return {
          type: 'postgres' as const,
          ...(dbUrl ? { url: dbUrl } : {
            host: cfg.get('DB_HOST', 'localhost'),
            port: parseInt(cfg.get('DB_PORT', '5432')),
            username: cfg.get('DB_USER', 'asistec'),
            password: cfg.get('DB_PASS', 'asistec_secret'),
            database: cfg.get('DB_NAME', 'asistec'),
          }),
          entities: [__dirname + '/entities{.ts,.js}'],
          synchronize: true,
          ssl: dbUrl ? { rejectUnauthorized: false } : false,
          logging: false,
        };
      },
    }),

    ThrottlerModule.forRoot([{ ttl: 60000, limit: 30 }]),

    JwtModule.registerAsync({
      global: true,
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) => ({
        secret: cfg.get('JWT_SECRET', 'asistec_dev_secret_change_in_prod'),
        signOptions: { expiresIn: '8h' },
      }),
    }),

    AuthModule,
    EmpleadosModule,
    MarcacionesModule,
    HorariosModule,
    SucursalesModule,
    ReportesModule,
    FeriadosModule,
    BiometricoModule,
  ],
  providers: [EventsGateway],
})
export class AppModule {}
