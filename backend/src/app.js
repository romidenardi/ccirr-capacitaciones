import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import authRoutes from './routes/auth.routes.js';
import capacitacionRoutes from './routes/capacitacion.routes.js';
import empresaRoutes from './routes/empresa.routes.js';
import publicoRoutes from './routes/publico.routes.js';
import inscripcionRoutes from './routes/inscripcion.routes.js';
import usuarioRoutes from './routes/usuario.routes.js';
import mailRoutes from './routes/mail.routes.js';
import materialRoutes from './routes/material.routes.js';
import encuestaRoutes from './routes/encuesta.routes.js';
import certificadoRoutes from './routes/certificado.routes.js';
import { errorMiddleware } from './middlewares/error.middleware.js';
import { sequelize } from './models/index.js';

const app = express();

app.set('trust proxy', 1);

const allowedOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(helmet());

// Estado del servidor, para el Healthcheck de Railway: si responde y llega a la base
app.get('/health', async (req, res) => {
  try {
    await sequelize.query('SELECT 1');
    res.json({ status: 'ok' });
  } catch {
    res.status(503).json({ status: 'error', message: 'Sin conexión con la base de datos' });
  }
});

app.use(cors({ origin: allowedOrigins.length ? allowedOrigins : false }));
app.use(express.json({ limit: '1mb' }));
// En Express 5, un pedido sin cuerpo deja req.body en undefined: así siempre es un objeto
app.use((req, res, next) => {
  if (req.body === undefined || req.body === null) req.body = {};
  next();
});

app.use('/api/auth', authRoutes);
app.use('/api/capacitaciones', capacitacionRoutes);
app.use('/api/empresas', empresaRoutes);
app.use('/api/publico', publicoRoutes);
app.use('/api/usuarios', usuarioRoutes);
app.use('/api/mails', mailRoutes);
app.use('/api', inscripcionRoutes);
app.use('/api', materialRoutes);
app.use('/api', encuestaRoutes);
app.use('/api', certificadoRoutes);

app.use((req, res) => res.status(404).json({ message: 'Ruta no encontrada.' }));
app.use(errorMiddleware);

export default app;
