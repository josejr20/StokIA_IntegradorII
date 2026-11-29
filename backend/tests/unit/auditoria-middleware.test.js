'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { Auditoria } = require('../../src/models');
const { registrarAuditoria } = require('../../src/middleware/auditoria');

test('auditoría registra cambios exitosos y redacta credenciales', (t) => {
  const crearOriginal = Auditoria.create;
  const registros = [];
  Auditoria.create = async (registro) => {
    registros.push(registro);
    return registro;
  };
  t.after(() => {
    Auditoria.create = crearOriginal;
  });

  const req = {
    method: 'POST',
    originalUrl: '/api/categorias',
    path: '/categorias',
    params: {},
    user: { id: 7 },
    body: {
      nombre: 'Cuidado personal',
      password: 'no-guardar',
      clave_secreta: 'no-guardar',
      nested: { access_token: 'no-guardar' },
    },
  };
  const res = {
    statusCode: 201,
    json(body) {
      return body;
    },
  };
  let continuo = false;

  registrarAuditoria(req, res, () => {
    continuo = true;
  });
  const respuesta = res.json({ data: { id: 23 } });

  assert.equal(continuo, true);
  assert.deepEqual(respuesta, { data: { id: 23 } });
  assert.equal(registros.length, 1);
  assert.equal(registros[0].usuario_id, 7);
  assert.equal(registros[0].accion, 'crear_categorias');
  assert.equal(registros[0].entidad, 'categorias');
  assert.equal(registros[0].entidad_id, 23);
  assert.deepEqual(registros[0].detalle.cuerpo, {
    nombre: 'Cuidado personal',
    password: '[REDACTADO]',
    clave_secreta: '[REDACTADO]',
    nested: { access_token: '[REDACTADO]' },
  });
});

test('auditoría no registra operaciones rechazadas', (t) => {
  const crearOriginal = Auditoria.create;
  let cantidad = 0;
  Auditoria.create = async () => {
    cantidad += 1;
  };
  t.after(() => {
    Auditoria.create = crearOriginal;
  });

  const req = {
    method: 'DELETE',
    originalUrl: '/api/categorias/23',
    path: '/categorias/23',
    params: { id: '23' },
    user: { id: 7 },
    body: {},
  };
  const res = { statusCode: 404, json: (body) => body };
  registrarAuditoria(req, res, () => {});
  res.json({ error: 'No encontrado' });

  assert.equal(cantidad, 0);
});
