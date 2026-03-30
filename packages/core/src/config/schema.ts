import { z } from 'zod';

export const configSchema = z.object({
  workspace: z
    .object({
      root: z.string().default('.'),
      include: z.array(z.string()).optional(),
      ignore: z.array(z.string()).default([]),
      maxFileSizeKb: z.number().default(500),
    })
    .default({}),
  parsers: z
    .object({
      languages: z
        .array(z.string())
        .default(['typescript', 'tsx', 'javascript', 'jsx']),
      typeAware: z.boolean().default(false).describe(
        'Enable TypeScript type checker for deeper resolution (slower but more accurate)',
      ),
    })
    .default({}),
  indexing: z
    .object({
      cacheDir: z.string().default('.codeinsight'),
    })
    .default({}),
  search: z
    .object({
      enabled: z.boolean().default(true),
    })
    .default({}),
  storage: z
    .object({
      backend: z.enum(['json', 'sqlite', 'postgres']).default('json'),
      postgres: z
        .object({
          connectionString: z.string().optional(),
          workspaceId: z.string().optional(),
        })
        .default({}),
      artifacts: z
        .object({
          backend: z.enum(['local', 's3']).default('local'),
          s3: z
            .object({
              bucket: z.string().optional(),
              region: z.string().optional(),
              endpoint: z.string().optional(),
              prefix: z.string().optional(),
            })
            .default({}),
        })
        .default({}),
    })
    .default({}),
  mcp: z
    .object({
      enabledTools: z
        .array(z.string())
        .default([
          'find_symbol',
          'find_references',
          'find_routes',
          'search_codebase',
          'workspace_status',
        ]),
    })
    .default({}),
});

export type CodeInsightConfig = z.infer<typeof configSchema>;
