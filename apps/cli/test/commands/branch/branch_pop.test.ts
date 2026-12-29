import { expect } from 'chai';
import fs from 'fs-extra';
import path from 'path';
import { allScenes } from '../../lib/scenes/all_scenes';
import { configureTest } from '../../lib/utils/configure_test';
import { expectBranches } from '../../lib/utils/expect_branches';

for (const scene of allScenes) {
  // eslint-disable-next-line max-lines-per-function
  describe(`(${scene}): pop`, function () {
    configureTest(this, scene);

    const write = (file: string, contents: string | Buffer) =>
      fs.outputFileSync(path.join(scene.repo.dir, file), contents);
    const read = (file: string) =>
      fs.readFileSync(path.join(scene.repo.dir, file));
    const commitAll = (message: string) => {
      scene.repo.runGitCommand(['add', '.']);
      scene.repo.runGitCommand(['commit', '-m', message]);
    };
    const createBranch = (name: string) => {
      scene.repo.runGitCommand(['add', '.']);
      scene.repo.runCliCommand(['create', name, '-m', name]);
    };
    const expectPopped = () => {
      expectBranches(scene.repo, 'main');
      expect(scene.repo.currentBranchName()).to.equal('main');
      // Nothing is staged.
      expect(
        scene.repo.runGitCommandAndGetOutput(['diff', '--cached', '--name-only'])
      ).to.equal('');
    };

    it('Keeps a change to a file in the root folder', () => {
      write('root.txt', 'one\n');
      commitAll('base');
      write('root.txt', 'two\n');
      createBranch('a');

      scene.repo.runCliCommand(['pop']);

      expect(read('root.txt').toString()).to.equal('two\n');
      expectPopped();
    });

    it('Keeps changed, new and deleted files in nested folders', () => {
      write('dir/sub/changed.txt', 'one\n');
      write('dir/sub/deleted.txt', 'one\n');
      commitAll('base');
      write('dir/sub/changed.txt', 'two\n');
      write('dir/sub/new.txt', 'new\n');
      fs.removeSync(path.join(scene.repo.dir, 'dir/sub/deleted.txt'));
      createBranch('a');

      scene.repo.runCliCommand(['pop']);

      expect(read('dir/sub/changed.txt').toString()).to.equal('two\n');
      expect(read('dir/sub/new.txt').toString()).to.equal('new\n');
      expect(
        fs.existsSync(path.join(scene.repo.dir, 'dir/sub/deleted.txt'))
      ).to.equal(false);
      expectPopped();
    });

    it('Does not change a file with the same name in another folder', () => {
      // Without a final newline, the old patch applied to the wrong file.
      write('same.txt', 'one');
      write('dir/same.txt', 'one');
      commitAll('base');
      write('dir/same.txt', 'two');
      createBranch('a');

      scene.repo.runCliCommand(['pop']);

      expect(read('same.txt').toString()).to.equal('one');
      expect(read('dir/same.txt').toString()).to.equal('two');
      expectPopped();
    });

    it('Keeps binary files and trailing blank lines', () => {
      const binary = Buffer.from([0, 255, 1, 254, 0, 10, 13]);
      write('text.txt', 'one\n');
      commitAll('base');
      write('text.txt', 'one\n  \n\n');
      write('image.bin', binary);
      createBranch('a');

      scene.repo.runCliCommand(['pop']);

      expect(read('text.txt').toString()).to.equal('one\n  \n\n');
      expect(read('image.bin').equals(binary)).to.equal(true);
      expectPopped();
    });

    it('Does not pop a branch that is behind its parent', () => {
      write('dir/file.txt', 'one\n');
      createBranch('a');
      scene.repo.checkoutBranch('main');
      write('parent.txt', 'parent\n');
      commitAll('parent change');
      scene.repo.checkoutBranch('a');

      expect(() => scene.repo.runCliCommand(['pop'])).to.throw(/gt restack/);

      expectBranches(scene.repo, 'a, main');
      expect(scene.repo.currentBranchName()).to.equal('a');
    });
  });
}
