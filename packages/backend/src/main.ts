import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { json } from 'express';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { openApiDocument } from './openapi/openapi';

import type { IncomingMessage, ServerResponse } from 'http';
// Serialise Prisma Decimals as JSON numbers (amounts are < 2^53 with 2 dp).
(Prisma.Decimal.prototype as unknown as { toJSON(this: Prisma.Decimal): number }).toJSON = function (this: Prisma.Decimal) {
  return Number(this);
};

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: true });
  // Vercel's edge sets X-Forwarded-For to the caller's address (one hop): without this every request looks like it
  // came from the proxy, and the per-IP rate limits would count all users together.
  if (process.env.VERCEL) app.set('trust proxy', 1);
  // Express 5 parses query strings with the simple parser; keep Express 4's extended (qs) parsing so nested and
  // bracketed query parameters from web and Android clients already in use read the same as before.
  app.set('query parser', 'extended');
  const logger = new Logger('Bootstrap');

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  // selfie data-URLs and CSV imports; keep the raw bytes for webhook signature checks
  app.use(json({ limit: '6mb', verify: (req: IncomingMessage & { rawBody?: Buffer }, _res, buf) => { req.rawBody = buf; } }));

  // Path prefix for every route. On Vercel the API shares a domain with the web app and is routed at /api (see the
  // root vercel.json), and it receives the original path, so it must mount there. Elsewhere it stays at the root.
  const prefix = (process.env.API_PREFIX ?? (process.env.VERCEL ? 'api' : '')).replace(/^\/+|\/+$/g, '');
  if (prefix) app.setGlobalPrefix(prefix);

  const origins = (process.env.CORS_ORIGINS || process.env.FRONTEND_URL || 'http://localhost:3000').split(',').map((s) => s.trim());
  app.enableCors({ origin: origins, credentials: true, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'], exposedHeaders: ['Content-Disposition'] });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true, transformOptions: { enableImplicitConversion: false } }));
  app.enableShutdownHooks();

  // The OpenAPI description of the API, public and built on first request from the routes themselves (src/openapi).
  // Registered on the HTTP adapter so it sits outside the guards; it describes the API and holds no data.
  let openApi: unknown;
  app.getHttpAdapter().get(`${prefix ? `/${prefix}` : ''}/openapi.json`, (_req: unknown, res: ServerResponse) => {
    try {
      openApi ??= openApiDocument(AppModule, prefix);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, max-age=300' }).end(JSON.stringify(openApi));
    } catch (e) {
      logger.error('OpenAPI document could not be built', (e as Error)?.stack);
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify({ statusCode: 500, error: 'Internal Server Error', message: 'The API description is unavailable.' }));
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder().setTitle('JantaHR API').setDescription('India-first HRMS').setVersion('1.0').addBearerAuth().build();
    SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, config), { useGlobalPrefix: true });
  }

  const port = Number(process.env.PORT || 3002);
  await app.listen(port);
  logger.log(`API listening on http://localhost:${port}${prefix ? `/${prefix}` : ''}${process.env.NODE_ENV !== 'production' ? ' (docs at /docs)' : ''}`);
}
// A failed start is logged on its own short line (Vercel's log view cuts long boot output), then the process ends.
bootstrap().catch((e: unknown) => {
  new Logger('Bootstrap').error(`API failed to start: ${(e as Error)?.message ?? e}`, (e as Error)?.stack);
  process.exit(1);
});
