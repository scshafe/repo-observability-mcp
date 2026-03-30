import { Command } from 'commander';

const program = new Command();

program.name('insight').description('Code Insight — local-first codebase intelligence').version('0.0.1');

program.parse();
