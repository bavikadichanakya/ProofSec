import pino from 'pino';

// Define the keys that should be redacted from all logs.
const redactPaths = [
  '*.password',
  '*.secret',
  '*.token',
  '*.apiKey',
  '*.authorization',
  '*.cookie',
  '*.jwt',
  '*.webhook_secret',
  '*.DATABASE_URL',
  '*.DIRECT_URL',
  '*.NEXT_PUBLIC_SUPABASE_ANON_KEY',
  '*.GITHUB_CLIENT_SECRET',
  '*.GITHUB_WEBHOOK_SECRET',
  '*.GEMINI_API_KEY',
  '*.payload.*.token',
  '*.payload.*.secret',
  '*.payload.*.key',
  'cookie',
  'authorization',
  'password',
  'secret',
  'token',
  'apiKey',
  'jwt',
  'accessToken',
  'refreshToken'
];

const pinoLogger = pino({
  level: process.env.LOG_LEVEL || 'info',
  redact: {
    paths: redactPaths,
    censor: '[REDACTED]',
  },
  formatters: {
    level: (label) => {
      return { level: label.toUpperCase() };
    },
  },
  ...(process.env.NODE_ENV !== 'production' && {
    transport: {
      target: 'pino-pretty',
      options: {
        colorize: true,
        translateTime: 'SYS:standard',
        ignore: 'pid,hostname',
      },
    },
  }),
});

class LoggerWrapper {
  constructor(private internalLogger: pino.Logger) {}

  info(message: string, meta?: any) {
    if (meta) this.internalLogger.info(meta, message);
    else this.internalLogger.info(message);
  }

  warn(message: string, meta?: any) {
    if (meta) this.internalLogger.warn(meta, message);
    else this.internalLogger.warn(message);
  }

  error(message: string, error?: any, meta?: any) {
    const errorObj = error instanceof Error ? { err: { message: error.message, stack: error.stack } } : { err: error };
    this.internalLogger.error({ ...errorObj, ...meta }, message);
  }

  debug(message: string, meta?: any) {
    if (meta) this.internalLogger.debug(meta, message);
    else this.internalLogger.debug(message);
  }

  child(bindings: pino.Bindings) {
    return new LoggerWrapper(this.internalLogger.child(bindings));
  }
}

export const logger = new LoggerWrapper(pinoLogger);

export const getLoggerWithCorrelation = (correlationId: string, context?: Record<string, any>) => {
  return logger.child({ correlationId, ...context });
};
