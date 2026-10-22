// `npm run test:samples`: the tests that need the private sibling repos
// ../elenchus-proxy and ../elenchus next to this checkout. Without them they
// FAIL, naming what is missing; they never skip.
import { getViteConfig } from 'astro/config';

export default getViteConfig({
  test: {
    environment: 'jsdom',
    include: ['test/**/*.samples.test.js'],
  },
});
