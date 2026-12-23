import { expect, it } from 'vitest';
import { scriptPrincipal } from './versao';

it('acha o script principal da página publicada, com os atributos em qualquer ordem', () => {
  expect(scriptPrincipal('<script>var a=1</script><script type="module" crossorigin src="./assets/index-BKTZ.js"></script>')).toBe('./assets/index-BKTZ.js');
  expect(scriptPrincipal('<script src="/src/main.tsx" type="module"></script>')).toBe('/src/main.tsx');
  expect(scriptPrincipal('<h1>404</h1>')).toBeUndefined();
});
