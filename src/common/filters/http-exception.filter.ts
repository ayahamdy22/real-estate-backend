import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'Something went very wrong';
    let status = 'error';

    // 1. أخطاء NestJS و AppError وأخطاء الـ Validation DTOs
    if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const res: any = exception.getResponse();

      if (typeof res === 'string') {
        message = res;
      } else if (Array.isArray(res.message)) {
        message = res.message.join(', ');
      } else {
        message = res.message || exception.message;
      }

      status = `${statusCode}`.startsWith('4') ? 'fail' : 'error';
    }
    // 2. أخطاء قاعدة البيانات (Prisma Known Errors - بتبدأ دائماً بحرف P زي P2002)
    else if (
      typeof exception === 'object' &&
      exception !== null &&
      'code' in exception &&
      typeof (exception as any).code === 'string' &&
      (exception as any).code.startsWith('P')
    ) {
      const prismaError = exception as {
        code: string;
        meta?: { target?: string[] };
      };

      statusCode = HttpStatus.BAD_REQUEST;
      status = 'fail';

      if (prismaError.code === 'P2002') {
        const target = prismaError.meta?.target?.join(', ') || 'field';
        message = `Duplicate field value: ${target}. Please use another value!`;
      } else if (prismaError.code === 'P2025') {
        statusCode = HttpStatus.NOT_FOUND;
        message = 'Record not found in database';
      } else if (prismaError.code === 'P2003') {
        message = 'Invalid reference ID (Foreign key constraint failed)';
      } else {
        message = `Database error: ${prismaError.code}`;
      }
    }
    // 3. أخطاء Prisma Validation
    else if (
      exception instanceof Error &&
      exception.name === 'PrismaClientValidationError'
    ) {
      statusCode = HttpStatus.BAD_REQUEST;
      status = 'fail';
      message = 'Invalid data format sent to database';
    }

    // 4. التفريق بين Development و Production
    const isDev = process.env.NODE_ENV !== 'production';

    if (isDev) {
      response.status(statusCode).json({
        status,
        message,
        error: exception,
        stack: exception instanceof Error ? exception.stack : null,
      });
    } else {
      response.status(statusCode).json({
        status,
        message,
      });
    }
  }
}
