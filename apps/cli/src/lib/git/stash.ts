import { runGitCommand, runGitCommandAndSplitLines } from './runner';

// Returns the SHA of the new stash, or undefined if there was nothing to stash.
export function stashSave(): string | undefined {
  const output = runGitCommand({
    args: ['stash', 'push', '--include-untracked', '--message', 'gt-autostash'],
    onError: 'throw',
    resource: 'stashSave',
  });
  if (output.includes('No local changes to save')) {
    return undefined;
  }
  return runGitCommand({
    args: ['rev-parse', 'refs/stash'],
    onError: 'throw',
    resource: 'stashSave',
  });
}

// The user can add or drop stashes while a rebase is stopped, so find the
// position of our stash by SHA. Returns undefined if it no longer exists.
export function findStash(sha: string): string | undefined {
  const index = runGitCommandAndSplitLines({
    args: ['stash', 'list', '--format=%H'],
    onError: 'throw',
    resource: 'findStash',
  }).indexOf(sha);
  return index === -1 ? undefined : `stash@{${index}}`;
}

// Returns false if the stash no longer exists.
export function stashPop(sha: string): boolean {
  const stash = findStash(sha);
  if (!stash) {
    return false;
  }
  runGitCommand({
    args: ['stash', 'pop', stash],
    onError: 'throw',
    resource: 'stashPop',
  });
  return true;
}
