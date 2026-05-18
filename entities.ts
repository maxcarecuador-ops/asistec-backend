import {
  Entity, PrimaryGeneratedColumn, Column, CreateDateColumn,
  UpdateDateColumn, ManyToOne, JoinColumn, Index,
} from 'typeorm';

// ─────────────────────────────────────────────
// SUCURSAL
// ─────────────────────────────────────────────
@Entity('sucursales')
export class Sucursal {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 120 })
  nombre: string;

  @Column({ length: 200, nullable: true })
  direccion: string;

  @Column({ length: 50, nullable: true })
  ciudad: string;

  @Column({ default: true })
  activa: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}

// ─────────────────────────────────────────────
// HORARIO
// ─────────────────────────────────────────────
@Entity('horarios')
export class Horario {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 120 })
  nombre: string;

  @Column({ name: 'hora_inicio', length: 5 })      // "08:00"
  horaInicio: string;

  @Column({ name: 'hora_fin', length: 5 })          // "17:00"
  horaFin: string;

  @Column({ name: 'minutos_almuerzo', default: 60 })
  minutosAlmuerzo: number;

  @Column({ name: 'tipo_horario', length: 20, default: 'FIJO' })
  // FIJO | ROTATIVO | NOCTURNO
  tipoHorario: string;

  @Column({ default: true })
  activo: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}

// ─────────────────────────────────────────────
// USUARIO / EMPLEADO
// ─────────────────────────────────────────────
@Entity('usuarios')
export class Usuario {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 13, unique: true })
  cedula: string;

  @Column({ length: 80 })
  nombre: string;

  @Column({ length: 80 })
  apellido: string;

  @Column({ length: 160, nullable: true })
  email: string;

  @Column({ length: 20, default: 'EMPLEADO' })
  // ADMIN | EMPLEADO | SUPERVISOR
  rol: string;

  @Column({ name: 'metodo_auth', length: 20, default: 'PIN' })
  // PIN | BIOMETRICO | AMBOS
  metodoAuth: string;

  @Column({ name: 'pin_hash', length: 60, nullable: true })
  pinHash: string;  // bcrypt hash del PIN

  @Column({ default: false })
  bloqueado: boolean;

  @Column({ default: true })
  activo: boolean;

  // Habilitar horas extra más allá del tope legal (Art. 49 CT)
  @Column({ name: 'horas_extra_ilimitadas', default: false })
  horasExtraIlimitadas: boolean;

  @ManyToOne(() => Horario, { eager: true, nullable: true })
  @JoinColumn({ name: 'horario_id' })
  horario: Horario;

  @ManyToOne(() => Sucursal, { eager: true, nullable: true })
  @JoinColumn({ name: 'sucursal_id' })
  sucursal: Sucursal;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}

// ─────────────────────────────────────────────
// MARCACIÓN
// ─────────────────────────────────────────────
@Entity('marcaciones')
@Index(['empleado', 'timestampUtc'])
export class Marcacion {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Usuario, { eager: false })
  @JoinColumn({ name: 'empleado_id' })
  empleado: Usuario;

  @Column({ name: 'empleado_id' })
  empleadoId: string;

  @Column({ name: 'timestamp_utc', type: 'timestamptz' })
  timestampUtc: Date;

  @Column({ length: 10 })
  // ENTRADA | SALIDA
  tipo: string;

  @Column({ name: 'metodo_auth', length: 20, default: 'PIN' })
  // PIN | BIOMETRICO
  metodoAuth: string;

  @ManyToOne(() => Sucursal, { eager: true, nullable: true })
  @JoinColumn({ name: 'sucursal_id' })
  sucursal: Sucursal;

  @Column({ name: 'ip_origen', length: 45, nullable: true })
  ipOrigen: string;

  @Column({ default: false })
  anulada: boolean;

  @Column({ name: 'motivo_anulacion', nullable: true, length: 200 })
  motivoAnulacion: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}

// ─────────────────────────────────────────────
// CONFIG BIOMÉTRICA (templates FMD cifrados)
// ─────────────────────────────────────────────
@Entity('config_biometrica')
export class ConfigBiometrica {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Usuario)
  @JoinColumn({ name: 'empleado_id' })
  empleado: Usuario;

  @Column({ name: 'empleado_id' })
  empleadoId: string;

  @Column({ name: 'template_cifrado', type: 'bytea' })
  // FMD cifrado con AES-256-GCM
  templateCifrado: Buffer;

  @Column({ name: 'iv_hex', length: 64 })
  ivHex: string;

  @Column({ name: 'numero_dedo', default: 1 })
  // 1-10 (1=pulgar der, 2=índice der, etc.)
  numeroDedo: number;

  @Column({ name: 'calidad', default: 0 })
  // 0-100 quality score del SDK
  calidad: number;

  @ManyToOne(() => Usuario, { nullable: true })
  @JoinColumn({ name: 'enrollado_por_id' })
  enrolladoPor: Usuario;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}

// ─────────────────────────────────────────────
// FERIADO
// ─────────────────────────────────────────────
@Entity('feriados')
export class Feriado {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'date', unique: true })
  fecha: string;   // "2025-05-24"

  @Column({ length: 120 })
  nombre: string;

  @Column({ length: 20, default: 'NACIONAL' })
  // NACIONAL | LOCAL
  ambito: string;

  @Column({ nullable: true })
  ciudad: string;
}

// ─────────────────────────────────────────────
// ASIGNACIÓN DE HORARIO (histórico)
// ─────────────────────────────────────────────
@Entity('asignacion_horarios')
export class AsignacionHorario {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Usuario)
  @JoinColumn({ name: 'empleado_id' })
  empleado: Usuario;

  @ManyToOne(() => Horario)
  @JoinColumn({ name: 'horario_id' })
  horario: Horario;

  @Column({ name: 'fecha_inicio', type: 'date' })
  fechaInicio: string;

  @Column({ name: 'fecha_fin', type: 'date', nullable: true })
  fechaFin: string;
}
