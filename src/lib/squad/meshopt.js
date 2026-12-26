// The figures are packed with meshopt. The package's usual decoder is WebAssembly, which the page's security
// policy does not run, so this is the one it ships in plain JavaScript (3 to 28 ms a figure on a desktop).
// It is not among the package's named entries, hence the path. Licence: /art/squad/MESHOPTIMIZER-LICENSE.txt.
export { MeshoptDecoder } from '../../../node_modules/meshoptimizer/meshopt_decoder_reference.js';
