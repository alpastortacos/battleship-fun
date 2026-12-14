// Minimal structured logger: one JSON object per line, easy to grep or ship to a log system.
// Output only: imports nothing else from the server.

export type LogLevel = 'info' | 'warn' | 'error';

/** Every event the server logs. Add new event names here; the type checker rejects any other. */
export type LogEvent =
  | 'server_started'
  | 'match_created'
  | 'player_joined'
  | 'player_left'
  | 'ships_placed'
  | 'shot'
  | 'game_over'
  | 'http_request'
  | 'request_rejected'
  | 'unhandled_error';

/** Extra key/value context for a log event. Must never include a PlayerToken. */
export type LogFields = Record<string, unknown>;

/** One JSON log line. */
export interface LogEntry extends LogFields {
  ts: string;
  level: LogLevel;
  event: LogEvent;
}

function write(level: LogLevel, event: LogEvent, fields: LogFields = {}) {
  if (process.env.LOG_SILENT) return;
  const entry: LogEntry = { ts: new Date().toISOString(), level, event, ...fields };
  (level === 'error' ? console.error : console.log)(JSON.stringify(entry));
}

export const log = {
  info: (event: LogEvent, fields?: LogFields) => write('info', event, fields),
  warn: (event: LogEvent, fields?: LogFields) => write('warn', event, fields),
  error: (event: LogEvent, fields?: LogFields) => write('error', event, fields),
};
