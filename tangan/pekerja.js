// Pengesanan tangan dalam benang berasingan, supaya lukisan 3D tidak tersekat. Bingkai kamera kekal pada peranti ini.
let pengesan = null;
onmessage = async ({ data }) => {
  try {
    if (data.jenis === 'mula') {
      const { HandLandmarker } = await import(new URL('vision_bundle.mjs', self.location.href).href), alamat = (f) => new URL(f, self.location.href).href;
      pengesan = await HandLandmarker.createFromOptions({ wasmLoaderPath: alamat('vision_wasm_internal.js'), wasmBinaryPath: alamat('vision_wasm_internal.wasm') }, { ...data.pilihan, baseOptions: { modelAssetPath: alamat('hand_landmarker.task'), delegate: 'CPU' } });
      postMessage({ jenis: 'sedia' }); return;
    }
    const t0 = performance.now(); let tangan; try { tangan = pengesan.detectForVideo(data.gambar, data.masa).landmarks; } finally { data.gambar.close(); }
    postMessage({ jenis: 'hasil', tangan, ms: performance.now() - t0 });
  } catch (e) { postMessage({ jenis: 'ralat', mesej: String(e?.message || e) }); }
};
