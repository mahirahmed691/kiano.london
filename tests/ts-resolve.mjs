// Lets `node --test` load modules written for the bundler, which import siblings as
// './x.js' while the file on disk is './x.ts' (as Vite, esbuild and Vercel resolve it).
import { register } from 'node:module'

register(
  'data:text/javascript,' +
    encodeURIComponent(`
export async function resolve(specifier, context, next) {
  try {
    return await next(specifier, context)
  } catch (error) {
    if (error?.code === 'ERR_MODULE_NOT_FOUND' && /^\\.{1,2}\\/.*\\.js$/.test(specifier)) {
      return next(specifier.replace(/\\.js$/, '.ts'), context)
    }
    throw error
  }
}`),
)
