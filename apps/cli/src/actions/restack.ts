import chalk from 'chalk';
import { TContext } from '../lib/context';
import { RebaseConflictError } from '../lib/errors';
import { stashPop, stashSave } from '../lib/git/stash';
import { assertUnreachable } from '../lib/utils/assert_unreachable';
import { persistContinuation } from './persist_continuation';
import { printConflictStatus } from './print_conflict_status';

export function restackBranches(
  branchNames: string[],
  context: TContext
): void {
  const stashed = stashSave();
  if (stashed) {
    context.splog.info('Stashed uncommitted changes.');
  }
  let hitConflict = false;
  try {
    restackBranchesInner(branchNames, context);
  } catch (e) {
    hitConflict = e instanceof RebaseConflictError;
    throw e;
  } finally {
    if (stashed && hitConflict) {
      // Git cannot pop a stash while the index has unmerged files, so
      // `gt continue` restores it when the restack is complete.
      context.continueConfig.update((data) => {
        data.autostashes = [...(data.autostashes ?? []), stashed];
      });
      context.splog.info(
        `Your uncommitted changes are stashed. ${chalk.cyan(
          `gt continue`
        )} will restore them when the restack is complete.`
      );
    } else if (stashed) {
      stashPop(stashed);
      context.splog.info('Restored stashed changes.');
    }
  }
}

function restackBranchesInner(branchNames: string[], context: TContext): void {
  context.splog.debug(
    branchNames.reduce((acc, curr) => `${acc}\n${curr}`, 'RESTACKING:')
  );
  while (branchNames.length > 0) {
    const branchName = branchNames.shift() as string;

    if (context.engine.isTrunk(branchName)) {
      context.splog.info(
        `${chalk.cyan(branchName)} does not need to be restacked.`
      );
      continue;
    }

    const result = context.engine.restackBranch(branchName);
    context.splog.debug(`${result}: ${branchName}`);
    switch (result.result) {
      case 'REBASE_DONE':
        context.splog.info(
          `Restacked ${chalk.green(branchName)} on ${chalk.cyan(
            context.engine.getParentPrecondition(branchName)
          )}.`
        );
        continue;

      case 'REBASE_CONFLICT':
        persistContinuation(
          {
            branchesToRestack: branchNames,
            rebasedBranchBase: result.rebasedBranchBase,
          },
          context
        );
        printConflictStatus(
          `Hit conflict restacking ${chalk.yellow(branchName)} on ${chalk.cyan(
            context.engine.getParentPrecondition(branchName)
          )}.`,
          context
        );
        throw new RebaseConflictError();

      case 'REBASE_UNNEEDED':
        context.splog.info(
          `${chalk.cyan(
            branchName
          )} does not need to be restacked${` on ${chalk.cyan(
            context.engine.getParentPrecondition(branchName)
          )}`}.`
        );
        continue;

      default:
        assertUnreachable(result);
    }
  }
}
