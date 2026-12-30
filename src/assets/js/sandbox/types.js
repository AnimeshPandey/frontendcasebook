// Takes the types out of a TypeScript file and leaves everything else where it was, so a line number in an
// error is the line the reader wrote. Nothing is type checked. `transform` is Sucrase's, passed in so that
// this can be tested without a browser.
export function stripTypes(transform, file, source) {
  try {
    return transform(source, { transforms: ['typescript'], disableESTransforms: true, keepUnusedImports: true }).code;
  } catch (error) {
    const line = error.loc?.line ?? 1;
    throw Object.assign(new SyntaxError(error.message.replace(/ \(\d+:\d+\)$/, '')), { file, line });
  }
}
