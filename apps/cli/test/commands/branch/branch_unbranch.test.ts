import { expect } from 'chai';
import { allScenes } from '../../lib/scenes/all_scenes';
import { configureTest } from '../../lib/utils/configure_test';
import { expectBranches } from '../../lib/utils/expect_branches';

for (const scene of allScenes) {
  describe(`(${scene}): branch unbranch`, function () {
    configureTest(this, scene);

    it('Keeps committed and uncommitted changes', () => {
      scene.repo.createChange('a', 'a');
      scene.repo.runCliCommand(['create', 'a', '-m', 'a']);
      scene.repo.createChange('dirty', 'dirty', true);

      scene.repo.runCliCommand(['branch', 'unbranch']);

      expectBranches(scene.repo, 'main');
      expect(scene.repo.currentBranchName()).to.equal('main');
      expect(
        scene.repo.runGitCommandAndGetOutput(['status', '--short'])
      ).to.equal('?? a_test.txt\n?? dirty_test.txt');
    });

    it('Does not unbranch a branch that is behind its parent', () => {
      scene.repo.createChange('a', 'a');
      scene.repo.runCliCommand(['create', 'a', '-m', 'a']);
      scene.repo.checkoutBranch('main');
      scene.repo.createChangeAndCommit('parent', 'parent');
      scene.repo.checkoutBranch('a');

      expect(() =>
        scene.repo.runCliCommand(['branch', 'unbranch'])
      ).to.throw(/gt restack/);

      expectBranches(scene.repo, 'a, main');
      expect(scene.repo.currentBranchName()).to.equal('a');
    });
  });
}
