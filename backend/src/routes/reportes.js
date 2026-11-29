
'use strict';

const { Router } = require('express');

const { autenticar } = require('../middleware/authJwt');
const { verificarPermiso } = require('../middleware/permission');

const {
  exportarInventario,
  kpis,
  resumenInicio
} = require('../controllers/reporteController');

const {
  exportarReporte
} = require('../controllers/reporteExportacionController');
const { kpisGenerales } = require('../controllers/kpiGeneralesController');

const router = Router();

// Todas las rutas requieren autenticación.
router.use(autenticar);

/**
 * EXPORTACIÓN EXISTENTE DE INVENTARIO
 *
 * Conservamos esta ruta para no afectar
 * las funciones anteriores de StockIA.
 */
router.get(
  '/inventario',
  verificarPermiso('generar_reportes'),
  exportarInventario
);

/**
 * INDICADORES DEL DASHBOARD
 *
 * Permite consultar los indicadores
 * operativos del inventario.
 */
router.get(
  '/kpis',
  verificarPermiso('ver_kpis'),
  kpis
);

/**
 * @openapi
 * /api/reportes/kpis/generales:
 *   get:
 *     summary: Obtener indicadores generales por periodo
 *     tags: [Reportes]
 *     parameters:
 *       - in: query
 *         name: periodo
 *         schema:
 *           type: string
 *           enum: [30d, 90d, 180d, 365d, mes_actual, mes_anterior, personalizado]
 *       - in: query
 *         name: desde
 *         schema: { type: string, format: date }
 *       - in: query
 *         name: hasta
 *         schema: { type: string, format: date }
 *     responses:
 *       '200':
 *         description: Indicadores de rotación y mermas evitadas
 *       '400':
 *         description: Periodo o fechas no válidos
 */
router.get(
  '/kpis/generales',
  verificarPermiso('ver_kpis'),
  kpisGenerales
);

/**
 * RESUMEN DE INICIO
 *
 * Devuelve la información resumida
 * utilizada por el sistema.
 */
router.get(
  '/inicio',
  verificarPermiso('generar_reportes'),
  resumenInicio
);

/**
 * US-33 / HU-169
 *
 * EXPORTAR REPORTE GENERAL
 *
 * Permite generar archivos PDF o Excel
 * con información de:
 *
 * - Inventario
 * - Predicciones de demanda
 * - Alertas vigentes
 *
 * Parámetros:
 *
 * formato: pdf | excel
 * dias: 7 | 14 | 30
 *
 * Ejemplos:
 *
 * GET /api/reportes/exportar?formato=pdf&dias=7
 *
 * GET /api/reportes/exportar?formato=excel&dias=30
 */
router.get(
  '/exportar',
  verificarPermiso('generar_reportes'),
  exportarReporte
);

module.exports = router;
