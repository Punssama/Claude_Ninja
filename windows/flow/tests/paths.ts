/**
 * A path as the tests write it: on Windows the engine hands `/c/sessions` over as `C:\\c\\sessions`.
 */
export const plain = (path: string): string =>
  path.replace(/^[A-Za-z]:(?=[\\/])/, '').replaceAll('\\', '/')
