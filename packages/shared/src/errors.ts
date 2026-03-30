export class CodeInsightError extends Error {
  constructor(
    message: string,
    public readonly code: string,
  ) {
    super(message);
    this.name = 'CodeInsightError';
  }
}

export class ParseError extends CodeInsightError {
  constructor(
    message: string,
    public readonly filePath: string,
  ) {
    super(message, 'PARSE_ERROR');
    this.name = 'ParseError';
  }
}

export class ConfigError extends CodeInsightError {
  constructor(message: string) {
    super(message, 'CONFIG_ERROR');
    this.name = 'ConfigError';
  }
}

export class IndexError extends CodeInsightError {
  constructor(message: string) {
    super(message, 'INDEX_ERROR');
    this.name = 'IndexError';
  }
}
