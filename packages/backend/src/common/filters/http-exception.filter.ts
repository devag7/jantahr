import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Response } from 'express';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exceptions');

  catch(exception: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    const req = host.switchToHttp().getRequest();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'Internal server error';
    let error = 'Internal Server Error';
    let extra: Record<string, unknown> = {};

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse() as string | { message?: string | string[]; error?: string; code?: string; feature?: string };
      message = typeof body === 'string' ? body : body.message ?? exception.message;
      error = typeof body === 'string' ? exception.name : body.error ?? exception.name;
      // machine-readable fields (e.g. code: PLAN_REQUIRED | SEAT_LIMIT, feature) for the web app
      if (typeof body === 'object' && body) { if (body.code) extra.code = body.code; if (body.feature) extra.feature = body.feature; }
      // The router's own 404 says "Cannot GET <path>". Never repeat the request path: it would let anyone make the domain display their text.
      if (exception instanceof NotFoundException && typeof message === 'string' && /^Cannot [A-Z]+ /.test(message)) message = 'There is no API endpoint at this address.';
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      switch (exception.code) {
        case 'P2002':
          status = HttpStatus.CONFLICT;
          error = 'Conflict';
          // no column names: they describe the schema, not the problem
          message = 'This value is already in use. Change it and try again.';
          break;
        case 'P2025':
          status = HttpStatus.NOT_FOUND;
          error = 'Not Found';
          message = 'Record not found';
          break;
        case 'P2003':
          status = HttpStatus.CONFLICT;
          error = 'Conflict';
          message = 'This record is referenced by other data and cannot be changed or removed';
          break;
        default:
          this.logger.error(`${req.method} ${req.url}: Prisma ${exception.code}: ${exception.message}`);
      }
    } else if (exception instanceof Prisma.PrismaClientValidationError) {
      status = HttpStatus.BAD_REQUEST;
      error = 'Bad Request';
      message = 'Invalid data supplied';
      this.logger.warn(exception.message.split('\n').slice(-3).join(' '));
    } else if (isClientHttpError(exception)) {
      // Errors from Express middleware (the JSON body parser: body too large, malformed JSON, unsupported charset)
      // carry their own 4xx status. With Nest 11 / Express 5 they reach this filter: a body over the 6 MB limit
      // came back as a 500 until this branch.
      status = exception.status;
      error = exception.status === HttpStatus.PAYLOAD_TOO_LARGE ? 'Payload Too Large' : 'Bad Request';
      message = exception.status === HttpStatus.PAYLOAD_TOO_LARGE ? 'The request is too large.' : 'The request could not be read.';
    } else {
      this.logger.error(`${req.method} ${req.url}`, (exception as Error)?.stack);
    }

    res.status(status).json({ statusCode: status, error, message, ...extra, timestamp: new Date().toISOString() });
  }
}

/** An http-errors style error (body-parser and other Express middleware) whose 4xx status is meant for the client. */
function isClientHttpError(e: unknown): e is { status: number; expose: true } {
  const x = e as { status?: unknown; expose?: unknown } | null;
  return !!x && typeof x.status === 'number' && x.status >= 400 && x.status < 500 && x.expose === true;
}
