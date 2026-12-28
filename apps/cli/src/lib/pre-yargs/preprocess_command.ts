import { handleDeprecatedCommandNames } from './deprecated_commands';
import { passthrough } from './passthrough';

// Two-letter names that are commands or aliases, not a noun and a verb.
const TWO_LETTER_COMMANDS = [
  'ch',
  'co',
  'cr',
  'df',
  'dl',
  'ds',
  'fo',
  'mv',
  'po',
  'rn',
  'rs',
  'sp',
  'sq',
  'sy',
  'tk',
  'tr',
  'us',
];

function branchShortcutPrefix(firstChar: string): string {
  // `gt b` is bottom, but two-letter shortcuts like `bd` still mean branch down.
  return firstChar === 'b' ? 'branch' : firstChar;
}

function splitShortcuts(command: string): string[] {
  if (command.length === 2 && !TWO_LETTER_COMMANDS.includes(command)) {
    return [branchShortcutPrefix(command[0]), command[1]];
  }

  if (
    command.length === 3 &&
    ['bco', 'bdl', 'btr', 'but', 'brn', 'bsq', 'bsp', 'dpr'].includes(command) // special case three-letter shortcuts
  ) {
    return ['branch', command.slice(1)];
  }

  if (
    command.length === 3 &&
    ['ds', 'us'].includes(command.slice(0, 2)) // special case two-letter noun aliases
  ) {
    return [command.slice(0, 2), command[2]];
  }

  if (
    command.length === 4 &&
    ['dstr'].includes(command) // special case four-letter shortcuts
  ) {
    return [command.slice(0, 2), command.slice(2)];
  }

  return [command];
}

export function getYargsInput(): string[] {
  passthrough(process.argv);
  if (process.argv.length < 3) {
    return [];
  }
  const yargsInput = [
    ...splitShortcuts(process.argv[2]),
    ...process.argv.slice(3),
  ];
  handleDeprecatedCommandNames(yargsInput.slice(0, 2));
  return yargsInput;
}
