'use strict';

// US-39 | TC-02 y TC-06: restablecer la vista predeterminada.
// Se simulan el modelo y el DTO para no conectarse a ninguna base de datos.

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const carpetaSrc = path.resolve(__dirname, '../../src');

// Simular un modulo sin tocar la base de datos.
function simularModulo(rutaRelativa, contenido) {
  const ruta = require.resolve(path.join(carpetaSrc, rutaRelativa));
  require.cache[ruta] = {
    id: ruta,
    filename: ruta,
    loaded: true,
    exports: contenido
  };
}

// Estado del "repositorio" en memoria.
let registros = [];

class PreferenciaSimulada {
  constructor(datos) {
    Object.assign(this, datos);
  }

  toJSON() {
    return { ...this };
  }

  async destroy() {
    registros = registros.filter((registro) => registro.id !== this.id);
  }

  static async findAll({ where } = {}) {
    return registros
      .filter((registro) =>
        !where || registro.usuario_id === where.usuario_id)
      .map((registro) => new PreferenciaSimulada(registro));
  }

  static async findOne({ where }) {
    const encontrado = registros.find(
      (registro) =>
        registro.usuario_id === where.usuario_id &&
        registro.clave === where.clave
    );
    return encontrado ? new PreferenciaSimulada(encontrado) : null;
  }

  static async upsert(data) {
    const existente = registros.find(
      (registro) =>
        registro.usuario_id === data.usuario_id &&
        registro.clave === data.clave
    );
    if (existente) {
      Object.assign(existente, data);
      return [new PreferenciaSimulada(existente), true];
    }
    const nuevo = { id: Math.max(0, ...registros.map((r) => r.id)) + 1, ...data };
    registros.push(nuevo);
    return [new PreferenciaSimulada(nuevo), true];
  }
}

simularModulo('models', { PreferenciaUsuario: PreferenciaSimulada });
simularModulo('dtos/preferenciaDto', {
  PreferenciaDto: {
    fromModel: (preferencia) => preferencia,
    fromCreate: (body) => ({ clave: body.clave.trim(), valor: body.valor }),
    fromUpdate: (body) => ({ valor: body.valor })
  }
});

const {
  listar,
  crear,
  eliminar
} = require('../../src/controllers/preferenciaController');

// Respuesta simulada de Express.
function crearRespuesta() {
  return {
    statusCode: 200,
    cuerpo: null,

    status(codigo) {
      this.statusCode = codigo;
      return this;
    },

    json(datos) {
      this.cuerpo = datos;
      return this;
    }
  };
}

const CLAVE = 'dashboard_kpis';
const USUARIO = 7;

// Ejecutar el controlador sin levantar el servidor.
async function ejecutar(accion, req) {
  const res = crearRespuesta();
  let errorRecibido = null;

  await accion(req, res, (error) => {
    errorRecibido = error;
  });

  assert.equal(errorRecibido, null, 'El controlador no debe producir errores.');
  return res;
}

test.beforeEach(() => {
  registros = [];
});

// TC-02 / TC-06: restablecer elimina la preferencia guardada
// y el dashboard vuelve a los valores predeterminados.
test('TC-02 / TC-06: restablecer elimina la preferencia y vuelve a los valores por defecto', async () => {
  // El usuario tenia una vista personalizada guardada.
  await ejecutar(crear, {
    user: { id: USUARIO },
    body: { clave: CLAVE, valor: { indicadores: ['ventas_mes_actual'] } }
  });

  const antes = await ejecutar(listar, { user: { id: USUARIO } });
  assert.equal(antes.statusCode, 200);
  assert.equal(antes.cuerpo.data.length, 1);
  assert.deepEqual(antes.cuerpo.data[0].valor.indicadores, ['ventas_mes_actual']);

  // Restablecer (DELETE /preferencias/:clave).
  const restablecer = await ejecutar(eliminar, {
    user: { id: USUARIO },
    params: { clave: CLAVE }
  });

  assert.equal(restablecer.statusCode, 200);
  assert.equal(
    restablecer.cuerpo.message,
    'Preferencias restablecidas correctamente.'
  );

  // TC-06: en el siguiente acceso ya no hay preferencia guardada,
  // por lo que el frontend aplica los indicadores predeterminados.
  const despues = await ejecutar(listar, { user: { id: USUARIO } });
  assert.equal(despues.statusCode, 200);
  assert.deepEqual(despues.cuerpo.data, []);
});

// TC-02 / TC-06: restablecer sin preferencias personalizadas
// tambien confirma que se usan los valores predeterminados.
test('TC-02 / TC-06: restablecer sin preferencias confirma el uso de valores predeterminados', async () => {
  const res = await ejecutar(eliminar, {
    user: { id: USUARIO },
    params: { clave: CLAVE }
  });

  assert.equal(res.statusCode, 200);
  assert.equal(
    res.cuerpo.message,
    'No existen preferencias personalizadas. Se utilizarán los valores predeterminados.'
  );

  const listado = await ejecutar(listar, { user: { id: USUARIO } });
  assert.deepEqual(listado.cuerpo.data, []);
});

// TC-02 / TC-06: restablecer solo afecta al usuario autenticado.
test('TC-02 / TC-06: restablecer no elimina las preferencias de otro usuario', async () => {
  await ejecutar(crear, {
    user: { id: USUARIO },
    body: { clave: CLAVE, valor: { indicadores: ['alertas_activas'] } }
  });
  await ejecutar(crear, {
    user: { id: 9 },
    body: { clave: CLAVE, valor: { indicadores: ['ordenes_pendientes'] } }
  });

  await ejecutar(eliminar, {
    user: { id: USUARIO },
    params: { clave: CLAVE }
  });

  const propio = await ejecutar(listar, { user: { id: USUARIO } });
  assert.deepEqual(propio.cuerpo.data, []);

  const ajeno = await ejecutar(listar, { user: { id: 9 } });
  const preferenciaAjena = ajeno.cuerpo.data.find(
    (registro) => registro.clave === CLAVE
  );
  assert.ok(preferenciaAjena, 'La preferencia del otro usuario debe conservarse.');
  assert.deepEqual(preferenciaAjena.valor.indicadores, ['ordenes_pendientes']);
});

test('guardar una preferencia sin cuerpo responde con un error de validación', async () => {
  const res = await ejecutar(crear, { user: { id: USUARIO } });

  assert.equal(res.statusCode, 400);
  assert.equal(res.cuerpo.error, 'La clave de la preferencia no es válida.');
});