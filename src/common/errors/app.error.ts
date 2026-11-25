import { HttpException } from '@nestjs/common';

// Custom Error Class/ Custom Exception
// AppError new class extend (inherit) HttpException
export class AppError extends HttpException {
  public readonly statusText: string;
  public readonly isOperational: boolean;

  constructor(message: string, statusCode: number) {
    const statusText = `${statusCode}`.startsWith('4') ? 'fail' : 'error';

    super(
      {
        status: statusText,
        message,
      },
      statusCode,
    );

    this.statusText = statusText;
    this.isOperational = true;
    // Record the actual file and line where the error occurred, ignoring the AppError class itself
    // Capture stack trace excluding the AppError constructor to point directly to the actual error origin
    Error.captureStackTrace(this, this.constructor);
  }
}
