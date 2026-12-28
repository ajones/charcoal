import { expect } from 'chai';
import { BasicScene } from '../lib/scenes/basic_scene';
import { configureTest } from '../lib/utils/configure_test';

for (const scene of [new BasicScene()]) {
  describe(`(${scene}): two letter shortcuts`, function () {
    configureTest(this, scene);

    it("Can run 'bd' shortcut command", () => {
      scene.repo.runCliCommand([`branch`, `create`, `a`, `-m`, `a`]);
      scene.repo.runCliCommand([`branch`, `create`, `b`, `-m`, `b`]);
      expect(() => scene.repo.runCliCommand(['bd'])).to.not.throw(Error);
    });

    for (const [alias, command] of [
      ['ch', 'children'],
      ['cr', 'create'],
      ['df', 'diff'],
      ['dl', 'delete'],
      ['fo', 'fold'],
      ['mv', 'move'],
      ['po', 'pop'],
      ['rn', 'rename'],
      ['rs', 'restack'],
      ['sp', 'split'],
      ['sq', 'squash'],
      ['sy', 'sync'],
      ['tk', 'trunk'],
      ['tr', 'track'],
    ]) {
      it(`Runs '${command}' for '${alias}'`, () => {
        const help = scene.repo.runCliCommandAndGetOutput([alias, '--help']);
        expect(help).to.match(new RegExp(`^\\S+ ${command}\\b`));
      });
    }
  });
}
