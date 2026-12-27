import path from 'node:path';

const posix = path.posix;
const jsExtensions = ['.js','.mjs','.cjs','.ts','.tsx','.jsx','.json'];

// Static hints only. Resolve against eligible repository paths, never load modules.
export function references(file, text) {
  const dir = posix.dirname(file);
  const items = new Set();
  const add = name => {
    const key = posix.join(dir,name);
    if (key !== '..' && !key.startsWith('../') && !posix.isAbsolute(key) && key.length <= 512)
      items.add(key);
  };
  if (/\.[cm]?[jt]sx?$/.test(file)) {
    const imports = /\b(?:from\s*|import\s*(?:\(\s*)?|require\s*\(\s*)['"](\.{1,2}\/[^'"\r\n]{1,500})['"]/g;
    for (const [,name] of text.matchAll(imports)) {
      add(name);
      if (items.size >= 128) break;
    }
  } else if (/\.[ch](?:pp|xx)?$/.test(file)) {
    for (const [,name] of text.matchAll(/^[ \t]*#[ \t]*include[ \t]*"([^"\r\n]{1,500})"/gm)) {
      add(name);
      if (items.size >= 128) break;
    }
  } else if (file.endsWith('.py')) {
    for (const [,dots,name] of text.matchAll(/^[ \t]*from[ \t]+(\.{1,128})([\w.]{1,300})[ \t]+import\b/gm)) {
      add('../'.repeat(dots.length-1)+name.replaceAll('.','/')+'.py');
      if (items.size >= 128) break;
    }
  }
  return [...items];
}

export function resolveReference(key, files) {
  if (files.has(key)) return key;
  for (const ext of jsExtensions) if (files.has(key+ext)) return key+ext;
  for (const ext of jsExtensions) {
    const index = key+'/index'+ext;
    if (files.has(index)) return index;
  }
}
