import { env, pipeline, Tensor } from "@huggingface/transformers";

env.allowLocalModels = false;
env.backends.onnx.wasm!.numThreads = 1;

/** Languages the model mixes up with Hindi when it is sung. */
const LIKE_HINDI = ["hi", "ur", "pa", "mr", "ne", "sd", "gu", "bn", "sa"];

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Asks the model which language it hears. Left alone, the library takes every song for English. */
async function languageOf(listen: any, sound: Float32Array): Promise<string> {
  const ids: Record<string, number> = listen.model.generation_config.lang_to_id, names = Object.keys(ids), sum = names.map(() => 0);
  for (let at = 0; at < sound.length; at += 480_000) {
    const { input_features } = await listen.processor(sound.subarray(at, at + 480_000)), { logits } = await listen.model({ input_features, decoder_input_ids: new Tensor("int64", [BigInt(listen.model.generation_config.decoder_start_token_id)], [1, 1]) });
    const row = names.map((n) => logits.data[ids[n]] as number), top = Math.max(...row), odds = row.map((x) => Math.exp(x - top)), all = odds.reduce((a, b) => a + b, 0); odds.forEach((x, i) => { sum[i] += x / all; });
  }
  const code = names[sum.indexOf(Math.max(...sum))].replace(/[<|>]/g, ""); return LIKE_HINDI.includes(code) ? "hi" : code;
}

self.onmessage = async ({ data }: MessageEvent<{ sound: Float32Array; language: string | null }>) => {
  try {
    // Only the "timestamped" models can say when each word is sung.
    const listen = await pipeline("automatic-speech-recognition", "onnx-community/whisper-base_timestamped", {
      device: "wasm", dtype: "q8", progress_callback: (x) => { if (x.status === "progress") self.postMessage({ busy: true }); },
    });
    self.postMessage({ busy: true });
    const language = data.language ?? await languageOf(listen, data.sound);
    const result = await listen(data.sound, {
      return_timestamps: "word", chunk_length_s: 28, stride_length_s: 4, task: "transcribe", language,
    });
    const transcript = Array.isArray(result) ? result[0] : result;
    self.postMessage({ chunks: transcript.chunks ?? [], language });
  } catch (e) {
    console.warn("The vocals couldn't be read.", e);
    self.postMessage({ failed: true });
  }
};
