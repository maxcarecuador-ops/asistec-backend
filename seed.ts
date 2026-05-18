import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Usuario, Horario, Sucursal, Feriado } from './entities';
import * as bcrypt from 'bcrypt';

async function seed() {
  const app = await NestFactory.createApplicationContext(AppModule);

  const usuRepo = app.get<Repository<Usuario>>(getRepositoryToken(Usuario));
  const horRepo = app.get<Repository<Horario>>(getRepositoryToken(Horario));
  const sucRepo = app.get<Repository<Sucursal>>(getRepositoryToken(Sucursal));
  const ferRepo = app.get<Repository<Feriado>>(getRepositoryToken(Feriado));

  // Sucursal principal
  let suc = await sucRepo.findOne({ where: { nombre: 'Oficina Principal' } });
  if (!suc) {
    suc = await sucRepo.save(sucRepo.create({ nombre: 'Oficina Principal', ciudad: 'Quito', direccion: 'Av. Amazonas y Naciones Unidas' }));
    console.log('✅ Sucursal creada');
  }

  // Horario estándar
  let hor = await horRepo.findOne({ where: { nombre: 'Administrativo 8-17' } });
  if (!hor) {
    hor = await horRepo.save(horRepo.create({ nombre: 'Administrativo 8-17', horaInicio: '08:00', horaFin: '17:00', minutosAlmuerzo: 60, tipoHorario: 'FIJO' }));
    console.log('✅ Horario creado');
  }

  // Admin principal
  const adminExiste = await usuRepo.findOne({ where: { cedula: '1700000001' } });
  if (!adminExiste) {
    const pinHash = await bcrypt.hash('1234', 10);
    await usuRepo.save(usuRepo.create({
      nombre: 'Administrador', apellido: 'Sistema', cedula: '1700000001',
      email: 'admin@asistec.ec', rol: 'ADMIN', metodoAuth: 'PIN',
      pinHash, horario: hor, sucursal: suc, activo: true,
    }));
    console.log('✅ Admin creado — Cédula: 1700000001  PIN: 1234');
  }

  // Feriados Ecuador 2025
  const feriadosEc = [
    { fecha: '2025-01-01', nombre: 'Año Nuevo' },
    { fecha: '2025-02-24', nombre: 'Carnaval' },
    { fecha: '2025-02-25', nombre: 'Carnaval' },
    { fecha: '2025-04-18', nombre: 'Viernes Santo' },
    { fecha: '2025-05-01', nombre: 'Día del Trabajo' },
    { fecha: '2025-05-24', nombre: 'Batalla de Pichincha' },
    { fecha: '2025-08-10', nombre: 'Primer Grito de Independencia' },
    { fecha: '2025-10-09', nombre: 'Independencia de Guayaquil' },
    { fecha: '2025-11-02', nombre: 'Día de Difuntos' },
    { fecha: '2025-11-03', nombre: 'Independencia de Cuenca' },
    { fecha: '2025-12-25', nombre: 'Navidad' },
    { fecha: '2026-01-01', nombre: 'Año Nuevo' },
  ];
  for (const f of feriadosEc) {
    const existe = await ferRepo.findOne({ where: { fecha: f.fecha } });
    if (!existe) await ferRepo.save(ferRepo.create({ ...f, ambito: 'NACIONAL' }));
  }
  console.log('✅ Feriados Ecuador cargados');

  await app.close();
  console.log('\n🟢 Seed completado exitosamente');
  console.log('   Login admin — Cédula: 1700000001  PIN: 1234');
}

seed().catch(e => { console.error(e); process.exit(1); });
