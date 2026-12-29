import { expect } from 'chai';
import { BasicScene } from '../../lib/scenes/basic_scene';
import { configureTest } from '../../lib/utils/configure_test';

for (const scene of [new BasicScene()]) {
  describe(`(${scene}): split flags`, function () {
    configureTest(this, scene);

    for (const command of [['split'], ['branch', 'split']]) {
      for (const flag of ['--by-hunk', '--hunk', '--by-commit', '-c']) {
        it(`Runs '${command.join(' ')} ${flag}' and does not show help`, () => {
          scene.repo.createChange('a', 'a');
          scene.repo.runCliCommand(['create', 'a', '-m', 'a']);

          // The split itself needs prompts, so it stops at this check.
          expect(
            scene.repo.runCliCommandAndGetOutput([
              ...command,
              flag,
              '--no-interactive',
            ])
          ).to.contain('must be run in interactive mode');
        });
      }
    }
  });
}
