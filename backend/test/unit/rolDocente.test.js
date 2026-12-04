import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mailUsuario } from '../../src/mails/plantillas.js';
import { esDocente } from '../../src/middlewares/auth.middleware.js';

const datos = { nombre: 'Pablo', email: 'pablo@x.com', passwordTemporal: 'abc-123', urlIngreso: 'https://x/login' };

test('mailUsuario: el alta de un docente explica qué puede hacer', () => {
  const docente = mailUsuario({ ...datos, motivo: 'alta', rol: 'docente' });
  assert.match(docente.texto, /como docente/);
  assert.match(docente.texto, /material y marcar la asistencia/);
  const admin = mailUsuario({ ...datos, motivo: 'alta' });
  assert.match(admin.texto, /administración/);
  const restablecer = mailUsuario({ ...datos, motivo: 'restablecer', rol: 'docente' });
  assert.match(restablecer.texto, /Se restableció/);
});

test('esDocente', () => {
  assert.equal(esDocente({ rol: 'docente' }), true);
  assert.equal(esDocente({ rol: 'administrador' }), false);
  assert.equal(esDocente(undefined), false);
});
