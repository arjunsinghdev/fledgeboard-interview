# TinyASR engine

`tinyasr.wasm` and `tinyasr-relaxed.wasm` are unchanged copies of `web/tinyasr*.wasm` from
https://github.com/dkaraush/tinyasr at commit 82df8aaa266baacd80f54f80459028dd24e55b31, under the Apache
License 2.0 (`LICENSE.txt`). The relaxed one is the same engine for browsers with relaxed SIMD.

The models come from https://huggingface.co/TelegramMessenger/TinyASR (Apache 2.0) at the revision pinned in
`js/speech-worker.js`.
