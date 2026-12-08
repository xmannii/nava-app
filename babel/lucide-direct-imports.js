// Rewrites `import { Wallet } from 'lucide-react-native'` into
// `import Wallet from 'lucide-react-native/icons/wallet'`.
//
// Metro doesn't drop unused exports, so importing one icon from the package
// root bundles all ~1,600 of them. The name → file map comes from the
// package's own export list, so renamed icons and aliases resolve correctly.
// Anything that isn't an icon (types, Icon, LucideProvider…) is left alone.
const fs = require('fs');

const PACKAGE = 'lucide-react-native';
let iconFiles;

function loadIconFiles() {
  if (iconFiles) return iconFiles;
  iconFiles = new Map();
  // The package doesn't export its package.json; its CJS entry sits next to the ESM one.
  const entry = require.resolve(PACKAGE).replace(/cjs[\\/]lucide-react-native\.js$/, 'esm/lucide-react-native.mjs');
  const source = fs.readFileSync(entry, 'utf8');
  const line = /export \{([^}]+)\} from '\.\/icons\/([^']+)\.mjs';/g;
  for (let m = line.exec(source); m; m = line.exec(source)) {
    for (const part of m[1].split(',')) {
      const name = part.trim().replace(/^default as /, '');
      if (name) iconFiles.set(name, m[2]);
    }
  }
  return iconFiles;
}

module.exports = function lucideDirectImports({ types: t }) {
  return {
    name: 'lucide-direct-imports',
    visitor: {
      ImportDeclaration(path) {
        if (path.node.source.value !== PACKAGE || path.node.importKind === 'type') return;
        const files = loadIconFiles();
        const keep = [];
        const direct = [];
        for (const spec of path.node.specifiers) {
          const imported = t.isImportSpecifier(spec) ? spec.imported.name : null;
          const file = imported && spec.importKind !== 'type' ? files.get(imported) : null;
          if (file) {
            direct.push(
              t.importDeclaration(
                [t.importDefaultSpecifier(t.identifier(spec.local.name))],
                t.stringLiteral(`${PACKAGE}/icons/${file}`),
              ),
            );
          } else {
            keep.push(spec);
          }
        }
        if (!direct.length) return;
        if (keep.length) {
          path.node.specifiers = keep;
          path.insertAfter(direct);
        } else {
          path.replaceWithMultiple(direct);
        }
      },
    },
  };
};
