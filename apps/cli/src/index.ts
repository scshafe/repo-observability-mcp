import { Command } from 'commander';
import { registerIndexCommand } from './commands/index-cmd.js';
import { registerQueryCommand } from './commands/query.js';
import { registerSearchCommand } from './commands/search.js';
import { registerServeCommand } from './commands/serve.js';
import { registerSummarizeCommand } from './commands/summarize.js';

const program = new Command();

program
  .name('insight')
  .description('Code Insight — local-first codebase intelligence')
  .version('0.0.1');

registerIndexCommand(program);
registerQueryCommand(program);
registerSearchCommand(program);
registerServeCommand(program);
registerSummarizeCommand(program);

program.parse();
