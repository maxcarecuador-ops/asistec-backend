// ════════════════════════════════════════════════════════
// MÓDULOS: Empleados · Sucursales · Horarios · Feriados · Biométrico
// ════════════════════════════════════════════════════════
import {
  Module, Controller, Get, Post, Put, Patch, Delete,
  Body, Param, Query, Injectable, NotFoundException,
  UseGuards, BadRequestException,
} from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { IsString, IsBoolean, IsOptional, Length, IsEmail, IsIn } from 'class-validator';
import { AuthGuard } from '@nestjs/passport';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { Usuario, Horario, Sucursal, Feriado, ConfigBiometrica } from '../entities';

// ═══════════════════════════════════════
// EMPLEADOS
// ═══════════════════════════════════════

export class CreateEmpleadoDto {
  @IsString() nombre: string;
  @IsString() apellido: string;
  @IsString() @Length(10, 13) cedula: string;
  @IsOptional() @IsEmail() email?: string;
  @IsString() @Length(4, 4) pin: string;
  @IsOptional() @IsString() horarioId?: string;
  @IsOptional() @IsString() sucursalId?: string;
  @IsOptional() @IsIn(['PIN', 'BIOMETRICO', 'AMBOS']) metodoAuth?: string;
  @IsOptional() @IsString() rol?: string;
}

@Injectable()
export class EmpleadosService {
  constructor(
    @InjectRepository(Usuario) private repo: Repository<Usuario>,
    @InjectRepository(Horario) private horRepo: Repository<Horario>,
    @InjectRepository(Sucursal) private sucRepo: Repository<Sucursal>,
  ) {}

  async findAll(sucursalId?: string) {
    const qb = this.repo.createQueryBuilder('u')
      .leftJoinAndSelect('u.horario', 'h')
      .leftJoinAndSelect('u.sucursal', 's')
      .where('u.activo = true');
    if (sucursalId) qb.andWhere('s.id = :sid', { sid: sucursalId });
    return qb.getMany().then(emps =>
      emps.map(e => ({ ...e, pinHash: undefined })) // nunca exponer hash
    );
  }

  async findOne(id: string) {
    const e = await this.repo.findOne({ where: { id }, relations: ['horario', 'sucursal'] });
    if (!e) throw new NotFoundException('Empleado no encontrado');
    return { ...e, pinHash: undefined };
  }

  async create(dto: CreateEmpleadoDto) {
    const pinHash = await bcrypt.hash(dto.pin, 10);
    const emp = this.repo.create({
      nombre: dto.nombre,
      apellido: dto.apellido,
      cedula: dto.cedula,
      email: dto.email,
      pinHash,
      metodoAuth: dto.metodoAuth || 'PIN',
      rol: dto.rol || 'EMPLEADO',
      horario: dto.horarioId ? { id: dto.horarioId } as any : undefined,
      sucursal: dto.sucursalId ? { id: dto.sucursalId } as any : undefined,
    });
    return this.repo.save(emp).then(e => ({ ...e, pinHash: undefined }));
  }

  async update(id: string, dto: Partial<CreateEmpleadoDto>) {
    const emp = await this.repo.findOne({ where: { id } });
    if (!emp) throw new NotFoundException();
    if (dto.pin) (emp as any).pinHash = await bcrypt.hash(dto.pin, 10);
    if (dto.nombre) emp.nombre = dto.nombre;
    if (dto.apellido) emp.apellido = dto.apellido;
    if (dto.email) emp.email = dto.email;
    if (dto.horarioId) emp.horario = { id: dto.horarioId } as any;
    if (dto.sucursalId) emp.sucursal = { id: dto.sucursalId } as any;
    if (dto.metodoAuth) emp.metodoAuth = dto.metodoAuth;
    return this.repo.save(emp).then(e => ({ ...e, pinHash: undefined }));
  }

  async toggleBloqueado(id: string) {
    const emp = await this.repo.findOne({ where: { id } });
    if (!emp) throw new NotFoundException();
    emp.bloqueado = !emp.bloqueado;
    return this.repo.save(emp);
  }

  async toggleHorasExtra(id: string) {
    const emp = await this.repo.findOne({ where: { id } });
    if (!emp) throw new NotFoundException();
    emp.horasExtraIlimitadas = !emp.horasExtraIlimitadas;
    return this.repo.save(emp);
  }
}

@UseGuards(AuthGuard('jwt'))
@Controller('empleados')
export class EmpleadosController {
  constructor(private readonly svc: EmpleadosService) {}

  @Get() findAll(@Query('sucursalId') sid?: string) { return this.svc.findAll(sid); }
  @Get(':id') findOne(@Param('id') id: string) { return this.svc.findOne(id); }
  @Post() create(@Body() dto: CreateEmpleadoDto) { return this.svc.create(dto); }
  @Put(':id') update(@Param('id') id: string, @Body() dto: CreateEmpleadoDto) { return this.svc.update(id, dto); }
  @Patch(':id/bloqueo') toggleBloqueado(@Param('id') id: string) { return this.svc.toggleBloqueado(id); }
  @Patch(':id/horas-extra') toggleHorasExtra(@Param('id') id: string) { return this.svc.toggleHorasExtra(id); }
}

@Module({
  imports: [TypeOrmModule.forFeature([Usuario, Horario, Sucursal])],
  controllers: [EmpleadosController],
  providers: [EmpleadosService],
  exports: [EmpleadosService],
})
export class EmpleadosModule {}

// ═══════════════════════════════════════
// SUCURSALES
// ═══════════════════════════════════════

export class CreateSucursalDto {
  @IsString() nombre: string;
  @IsOptional() @IsString() direccion?: string;
  @IsOptional() @IsString() ciudad?: string;
}

@Injectable()
export class SucursalesService {
  constructor(@InjectRepository(Sucursal) private repo: Repository<Sucursal>) {}
  findAll() { return this.repo.find({ where: { activa: true } }); }
  create(dto: CreateSucursalDto) { return this.repo.save(this.repo.create(dto)); }
  async toggleActiva(id: string) {
    const s = await this.repo.findOne({ where: { id } });
    if (!s) throw new NotFoundException();
    s.activa = !s.activa;
    return this.repo.save(s);
  }
}

@UseGuards(AuthGuard('jwt'))
@Controller('sucursales')
export class SucursalesController {
  constructor(private readonly svc: SucursalesService) {}
  @Get() findAll() { return this.svc.findAll(); }
  @Post() create(@Body() dto: CreateSucursalDto) { return this.svc.create(dto); }
  @Patch(':id/activa') toggle(@Param('id') id: string) { return this.svc.toggleActiva(id); }
}

@Module({
  imports: [TypeOrmModule.forFeature([Sucursal])],
  controllers: [SucursalesController],
  providers: [SucursalesService],
  exports: [SucursalesService],
})
export class SucursalesModule {}

// ═══════════════════════════════════════
// HORARIOS
// ═══════════════════════════════════════

export class CreateHorarioDto {
  @IsString() nombre: string;
  @IsString() horaInicio: string;
  @IsString() horaFin: string;
  minutosAlmuerzo?: number;
  @IsOptional() @IsIn(['FIJO', 'ROTATIVO', 'NOCTURNO']) tipoHorario?: string;
}

@Injectable()
export class HorariosService {
  constructor(@InjectRepository(Horario) private repo: Repository<Horario>) {}
  findAll() { return this.repo.find({ where: { activo: true } }); }
  create(dto: CreateHorarioDto) {
    return this.repo.save(this.repo.create({
      ...dto,
      tipoHorario: dto.tipoHorario || 'FIJO',
      minutosAlmuerzo: dto.minutosAlmuerzo ?? 60,
    }));
  }
  async remove(id: string) {
    const h = await this.repo.findOne({ where: { id } });
    if (!h) throw new NotFoundException();
    h.activo = false;
    return this.repo.save(h);
  }
}

@UseGuards(AuthGuard('jwt'))
@Controller('horarios')
export class HorariosController {
  constructor(private readonly svc: HorariosService) {}
  @Get() findAll() { return this.svc.findAll(); }
  @Post() create(@Body() dto: CreateHorarioDto) { return this.svc.create(dto); }
  @Delete(':id') remove(@Param('id') id: string) { return this.svc.remove(id); }
}

@Module({
  imports: [TypeOrmModule.forFeature([Horario])],
  controllers: [HorariosController],
  providers: [HorariosService],
  exports: [HorariosService],
})
export class HorariosModule {}

// ═══════════════════════════════════════
// FERIADOS
// ═══════════════════════════════════════

@Injectable()
export class FeriadosService {
  constructor(@InjectRepository(Feriado) private repo: Repository<Feriado>) {}
  findAll() { return this.repo.find({ order: { fecha: 'ASC' } }); }
  async create(dto: { fecha: string; nombre: string; ambito?: string }) {
    const exists = await this.repo.findOne({ where: { fecha: dto.fecha } });
    if (exists) throw new BadRequestException('Ya existe un feriado en esa fecha');
    return this.repo.save(this.repo.create({ ...dto, ambito: dto.ambito || 'NACIONAL' }));
  }
  remove(id: string) { return this.repo.delete(id); }
}

@UseGuards(AuthGuard('jwt'))
@Controller('feriados')
export class FeriadosController {
  constructor(private readonly svc: FeriadosService) {}
  @Get() findAll() { return this.svc.findAll(); }
  @Post() create(@Body() dto: any) { return this.svc.create(dto); }
  @Delete(':id') remove(@Param('id') id: string) { return this.svc.remove(id); }
}

@Module({
  imports: [TypeOrmModule.forFeature([Feriado])],
  controllers: [FeriadosController],
  providers: [FeriadosService],
  exports: [FeriadosService],
})
export class FeriadosModule {}

// ═══════════════════════════════════════
// REPORTES (endpoint dedicado)
// ═══════════════════════════════════════

@Module({ imports: [], controllers: [], providers: [] })
export class ReportesModule {}

// ═══════════════════════════════════════
// BIOMÉTRICO — enrolamiento de huellas
// ═══════════════════════════════════════

const CIPHER_KEY = () => {
  const k = process.env.BIO_CIPHER_KEY;
  if (!k) throw new Error('BIO_CIPHER_KEY no configurada en .env');
  return Buffer.from(k, 'hex'); // 32 bytes = 256 bits
};

function cifrarTemplate(fmdBuffer: Buffer): { cifrado: Buffer; ivHex: string } {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', CIPHER_KEY(), iv);
  const cifrado = Buffer.concat([cipher.update(fmdBuffer), cipher.final()]);
  const tag = cipher.getAuthTag();
  return { cifrado: Buffer.concat([cifrado, tag]), ivHex: iv.toString('hex') };
}

export class EnrolarDto {
  @IsString() empleadoId: string;
  @IsString() fmdBase64: string;    // FMD crudo del Agent (AES ya aplicado por el Agent)
  @IsString() ivHex: string;
  numeroDedo?: number;
  calidad?: number;
  @IsString() enrolladoPorId: string;
}

@Injectable()
export class BiometricoService {
  constructor(
    @InjectRepository(ConfigBiometrica) private bioRepo: Repository<ConfigBiometrica>,
    @InjectRepository(Usuario) private userRepo: Repository<Usuario>,
  ) {}

  async enrolar(dto: EnrolarDto) {
    const emp = await this.userRepo.findOne({ where: { id: dto.empleadoId } });
    if (!emp) throw new NotFoundException('Empleado no encontrado');

    // Verificar que no exceda 3 templates por empleado
    const existentes = await this.bioRepo.count({ where: { empleadoId: dto.empleadoId } });
    if (existentes >= 3) {
      throw new BadRequestException('Máximo 3 plantillas biométricas por empleado');
    }

    // El Agent ya envía el FMD cifrado — solo guardamos
    const fmdBuf = Buffer.from(dto.fmdBase64, 'base64');
    const cfg = this.bioRepo.create({
      empleadoId: dto.empleadoId,
      templateCifrado: fmdBuf,
      ivHex: dto.ivHex,
      numeroDedo: dto.numeroDedo || 1,
      calidad: dto.calidad || 0,
      enrolladoPor: { id: dto.enrolladoPorId } as any,
    });
    await this.bioRepo.save(cfg);

    // Habilitar auth biométrica si ya tiene al menos 1 template
    if (emp.metodoAuth === 'PIN') {
      emp.metodoAuth = 'AMBOS';
      await this.userRepo.save(emp);
    }
    return { ok: true, totalTemplates: existentes + 1 };
  }

  async listarTemplates(empleadoId: string) {
    return this.bioRepo.find({
      where: { empleadoId },
      select: ['id', 'numeroDedo', 'calidad', 'createdAt'],
    });
  }

  async eliminarTemplate(id: string) {
    await this.bioRepo.delete(id);
    return { ok: true };
  }
}

@UseGuards(AuthGuard('jwt'))
@Controller('biometrico')
export class BiometricoController {
  constructor(private readonly svc: BiometricoService) {}

  @Post('enrolar')
  enrolar(@Body() dto: EnrolarDto) { return this.svc.enrolar(dto); }

  @Get(':empleadoId/templates')
  listar(@Param('empleadoId') id: string) { return this.svc.listarTemplates(id); }

  @Delete('template/:id')
  eliminar(@Param('id') id: string) { return this.svc.eliminarTemplate(id); }
}

@Module({
  imports: [TypeOrmModule.forFeature([ConfigBiometrica, Usuario])],
  controllers: [BiometricoController],
  providers: [BiometricoService],
  exports: [BiometricoService],
})
export class BiometricoModule {}
