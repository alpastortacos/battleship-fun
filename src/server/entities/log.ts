// Shapes of structured log output. Writing them is logging/logger.ts's job.

export type LogLevel = 'info' | 'warn' | 'error';

/** Extra key/value context for a log event. Must never include a PlayerToken. */
export type LogFields = Record<string, unknown>;

/** One JSON log line. */
export interface LogEntry extends LogFields {
  ts: string;
  level: LogLevel;
  event: string;
}
