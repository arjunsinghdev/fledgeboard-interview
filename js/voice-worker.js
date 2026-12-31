// The natural voice's worker. A page can't start a worker from another site, so this one, from
// our own, loads the pinned runtime (MIT or Apache 2.0). It finds its WebAssembly next to itself.
import "https://cdn.jsdelivr.net/npm/phonon-tts@0.10.2/worker.js";
