import { env, pipeline } from "@huggingface/transformers";

env.allowLocalModels = false;
env.backends.onnx.wasm!.numThreads = 1;

self.onmessage = async ({ data }: MessageEvent<Float32Array>) => {
  try {
    const listen = await pipeline("automatic-speech-recognition", "onnx-community/whisper-tiny", {
      device: "wasm", dtype: "q8",
    });
    const result = await listen(data, {
      return_timestamps: "word", chunk_length_s: 28, stride_length_s: 4, task: "transcribe",
    });
    const transcript = Array.isArray(result) ? result[0] : result;
    self.postMessage({ chunks: transcript.chunks ?? [] });
  } catch {
    self.postMessage({ failed: true });
  }
};
