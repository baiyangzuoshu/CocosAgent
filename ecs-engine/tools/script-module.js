// Wrap only trusted project files selected by the developer. Script source
// stays unmodified and cc is lexical, so multiple engines can coexist.
export function scriptModule(source) {
  return 'export default function install(cc) {\n' + source + '\n}\n';
}
