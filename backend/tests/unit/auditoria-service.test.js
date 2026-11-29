'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { Op } = require('sequelize');
const { crearOpcionesListado, ErrorAuditoria } = require('../../src/services/auditoriaService');

test('auditoría normaliza filtros y convierte las fechas inclusivas a hora de Perú', () => {
  const opciones = crearOpcionesListado({
    usuario_id: '12',
    entidad: 'categorias',
    fecha_desde: '2025-03-11',
    fecha_hasta: '2025-03-11',
    orden: 'ASC',
    page: '2',
    limit: '20',
  });

  assert.equal(opciones.where.usuario_id, 12);
  assert.equal(opciones.where.entidad, 'categorias');
  assert.equal(opciones.where.fecha[Op.gte].toISOString(), '2025-03-11T05:00:00.000Z');
  assert.equal(opciones.where.fecha[Op.lt].toISOString(), '2025-03-12T05:00:00.000Z');
  assert.deepEqual(
    { page: opciones.page, limit: opciones.limit, orden: opciones.orden },
    { page: 2, limit: 20, orden: 'asc' },
  );
});

test('auditoría rechaza filtros de fechas, orden y paginación inválidos', () => {
  const invalidos = [
    { fecha_desde: '2025-02-31' },
    { fecha_desde: '2025-03-12', fecha_hasta: '2025-03-11' },
    { usuario_id: 'abc' },
    { orden: 'random' },
    { page: '0' },
    { limit: '1000' },
  ];

  for (const filtros of invalidos) {
    assert.throws(() => crearOpcionesListado(filtros), ErrorAuditoria, JSON.stringify(filtros));
  }
});
