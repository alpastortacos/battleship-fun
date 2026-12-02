// Minimal structured logger: one JSON object per line, easy to grep or ship to a log system.

import type { LogEntry, LogFields, LogLevel } from '../entities/log.js';

function write(level: LogLevel, event: string, fields: LogFields = {}) {
  if (process.env.LOG_SILENT) return;
  const entry: LogEntry = { ts: new Date().toISOString(), level, event, ...fields };
  (level === 'error' ? console.error : console.log)(JSON.stringify(entry));
}

export const log = {
  info: (event: string, fields?: LogFields) => write('info', event, fields),
  warn: (event: string, fields?: LogFields) => write('warn', event, fields),
  error: (event: string, fields?: LogFields) => write('error', event, fields),
};
