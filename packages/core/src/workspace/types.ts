import type { SourceFile } from '@code-insight/shared';

export interface Workspace {
  rootPath: string;
  isMonorepo: boolean;
  projects: DetectedProject[];
}

export interface DetectedProject {
  name: string;
  rootPath: string;
  relativePath: string;
  hasPackageJson: boolean;
}

export interface FileCollectorOptions {
  maxFileSizeKb: number;
  languages: string[];
}

export interface FileCollectorResult {
  files: SourceFile[];
  skippedCount: number;
  skippedReasons: Array<{ path: string; reason: string }>;
}
