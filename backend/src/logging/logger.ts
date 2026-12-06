export type LogFields = Record<string, string | number | boolean | null>;

export interface Logger {
  info: (event: string, fields?: LogFields) => void;
  error: (event: string, fields?: LogFields) => void;
  child: (fields: LogFields) => Logger;
}

type Sink = (line: string) => void;

const writeLine =
  (level: string, base: LogFields, sink: Sink) =>
  (event: string, fields: LogFields = {}): void =>
    sink(JSON.stringify({ level, event, ...base, ...fields }));

export const createLogger = (base: LogFields = {}, sink: Sink = console.log): Logger => ({
  info: writeLine('info', base, sink),
  error: writeLine('error', base, sink),
  child: (fields) => createLogger({ ...base, ...fields }, sink),
});
