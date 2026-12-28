import { expect } from 'chai';
import fs from 'fs-extra';
import path from 'path';
import { getDiff } from '../../src/lib/git/diff';
import { BasicScene } from '../lib/scenes/basic_scene';
import { configureTest } from '../lib/utils/configure_test';
import { expectBranches } from '../lib/utils/expect_branches';

// A cloned repo controls its file names, file contents and branch names. These
// tests check that such data cannot change what the CLI runs.
for (const scene of [new BasicScene()]) {
  // eslint-disable-next-line max-lines-per-function
  describe(`(${scene}): untrusted repo data`, function () {
    configureTest(this, scene);

    const inRepo = (file: string) => path.join(scene.repo.dir, file);
    const git = (...args: string[]) =>
      scene.repo.runGitCommandAndGetOutput(args);
    const gt = (...args: string[]) => scene.repo.runCliCommandAndGetOutput(args);

    it('Does not run shell syntax in a branch name', () => {
      const branchName = 'a;touch${IFS}pwned;$(touch${IFS}pwned)';
      scene.repo.createChange('a', 'a');
      scene.repo.runCliCommand(['create', branchName, '-m', 'a']);

      expect(gt('diff')).to.contain('a_test.txt');
      scene.repo.runCliCommand(['restack']);
      scene.repo.runCliCommand(['pop']);

      expect(fs.existsSync(inRepo('pwned'))).to.equal(false);
      expectBranches(scene.repo, 'main');
    });

    it('Can diff when a file has the same name as a branch', () => {
      fs.writeFileSync(inRepo('a'), 'contents');
      scene.repo.runGitCommand(['add', '.']);
      scene.repo.runCliCommand(['create', 'a', '-m', 'a']);

      expect(gt('diff')).to.contain('+contents');
      expect(gt('diff', '--stack')).to.contain('+contents');
    });

    it('Does not read a branch name as a git option', () => {
      // `git branch` refuses this name, but a raw ref can have it.
      git('update-ref', 'refs/heads/--output=pwned', 'main');
      scene.repo.createChange('a', 'a');

      expect(getDiff('--output=pwned', undefined)).to.contain('a_test.txt');
      expect(getDiff('main', '--output=pwned')).to.equal('');

      expect(fs.existsSync(inRepo('pwned'))).to.equal(false);
    });

    it('Ignores state files that are committed to the repo', () => {
      scene.repo.createChange('a', 'a');
      scene.repo.runCliCommand(['create', 'a', '-m', 'a']);
      const expected = gt('ls');
      for (const file of [
        '.gtcontinue',
        '.graphite_cache_persist',
        '.graphite_repo_config',
      ]) {
        fs.writeFileSync(inRepo(file), '{"trunk":"a","autostashes":["x"]}');
      }

      expect(gt('ls')).to.equal(expected);
    });

    it('Rebuilds a damaged branch cache', () => {
      scene.repo.createChange('a', 'a');
      scene.repo.runCliCommand(['create', 'a', '-m', 'a']);
      const expected = gt('ls');
      const cache = inRepo('.git/.graphite_cache_persist');
      const { sha } = fs.readJsonSync(cache);

      for (const contents of [
        'not json',
        JSON.stringify({ sha, branches: [['a', { children: 'bad' }]] }),
      ]) {
        fs.writeFileSync(cache, contents);
        expect(gt('ls')).to.equal(expected);
        expect(fs.readJsonSync(cache).sha).to.equal(sha);
      }
    });

    it('Restores only a stash that it recorded', () => {
      scene.repo.createChange('a');
      scene.repo.runCliCommand(['create', 'a', '-m', 'a']);
      scene.repo.createChange('b');
      scene.repo.runCliCommand(['create', 'b', '-m', 'b']);
      scene.repo.checkoutBranch('a');
      scene.repo.createChange('user', 'user', true);
      git('stash', 'push', '--include-untracked', '-m', 'user-stash');
      scene.repo.createChangeAndAmend('1');
      expect(() => scene.repo.runCliCommand(['restack'])).to.throw();

      const continueFile = inRepo('.git/.gtcontinue');
      fs.writeJsonSync(continueFile, {
        ...fs.readJsonSync(continueFile),
        autostashes: ['--index', 'stash@{0}', '0'.repeat(40)],
      });
      scene.repo.resolveMergeConflicts();
      scene.repo.markMergeConflictsAsResolved();
      scene.repo.runCliCommand(['continue']);

      expect(git('stash', 'list', '--format=%gs')).to.contain('user-stash');
      expect(git('status', '--short')).to.equal('');
    });

    it('Sync does not change untracked branches or delete without consent', () => {
      scene.repo.createChange('a', 'a');
      scene.repo.runCliCommand(['create', 'a', '-m', 'a']);
      scene.repo.checkoutBranch('main');
      scene.repo.createAndCheckoutBranch('untracked');
      scene.repo.createChangeAndCommit('u', 'u');
      const untrackedSha = scene.repo.getRef('refs/heads/untracked');
      scene.repo.checkoutBranch('main');
      scene.repo.runGitCommand(['merge', '--no-ff', '-m', 'merge', 'a']);

      scene.repo.runCliCommand(['sync', '--no-pull', '--no-interactive']);

      expectBranches(scene.repo, 'a, main, untracked');
      expect(scene.repo.getRef('refs/heads/untracked')).to.equal(untrackedSha);
    });
  });
}
