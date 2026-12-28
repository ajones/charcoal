import chalk from 'chalk';
import { TContext } from '../lib/context';
import { ExitFailedError } from '../lib/errors';
import { uncommittedTrackedChangesPrecondition } from '../lib/preconditions';

export function popBranchAction(context: TContext): void {
  uncommittedTrackedChangesPrecondition();

  const current = context.engine.currentBranchPrecondition;

  if (context.engine.isTrunk(current)) {
    throw new ExitFailedError('Cannot pop trunk.');
  }

  if (!context.engine.isBranchTracked(current)) {
    throw new ExitFailedError(`${current} is not tracked by Charcoal.`);
  }

  const children = context.engine.getChildren(current);
  if (children.length > 0) {
    throw new ExitFailedError(
      `Cannot pop a branch with children (${children.join(
        ', '
      )}). Use \`gt fold\` or remove child branches first.`
    );
  }

  const parent = context.engine.getParentPrecondition(current);
  // Otherwise the working tree would also undo the parent's newer commits.
  if (!context.engine.isBranchFixed(current)) {
    throw new ExitFailedError(
      `${current} is behind ${parent}. Run \`gt restack\` first.`
    );
  }

  context.engine.unbranch();
  context.splog.info(
    `Changes from ${chalk.red(current)} left unstaged in working tree.`
  );
  context.splog.info(
    `Deleted ${chalk.red(current)}, now on ${chalk.cyan(parent)}.`
  );
}
