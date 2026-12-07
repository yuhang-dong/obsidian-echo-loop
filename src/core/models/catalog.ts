export interface ModelOption {
  id: string
  label: string
  note: string
}

/** Whisper checkpoints with word timestamps, all under onnx-community. */
export const ASR_MODELS: readonly ModelOption[] = [
  {
    id: 'onnx-community/whisper-tiny.en_timestamped',
    label: 'Whisper Tiny',
    note: '最快，约 40MB，适合手机',
  },
  {
    id: 'onnx-community/whisper-base.en_timestamped',
    label: 'Whisper Base',
    note: '推荐，约 80MB，准确率更好',
  },
  {
    id: 'onnx-community/whisper-small.en_timestamped',
    label: 'Whisper Small',
    note: '约 250MB，更准，速度较慢',
  },
  {
    id: 'onnx-community/whisper-medium.en_timestamped',
    label: 'Whisper Medium',
    note: '约 750MB，实验性，需要大内存',
  },
  {
    id: 'onnx-community/whisper-large-v3-turbo_timestamped',
    label: 'Whisper Large v3 Turbo',
    note: '约 800MB，实验性，很可能 OOM',
  },
]

export const TTS_MODEL = 'onnx-community/Kokoro-82M-v1.0-ONNX'

/** Mirrors kokoro-js 1.2.1 VOICES: id, display name, gender, accent, grade. */
function voice(id: string, name: string, gender: string, accent: string, grade: string): ModelOption {
  return { id, label: `${name} · ${id}`, note: `${gender} · ${accent} · ${grade}` }
}

export const TTS_VOICES: readonly ModelOption[] = [
  voice('af_heart', 'Heart', '女', '美音', 'A'),
  voice('af_alloy', 'Alloy', '女', '美音', 'C'),
  voice('af_aoede', 'Aoede', '女', '美音', 'C+'),
  voice('af_bella', 'Bella', '女', '美音', 'A-'),
  voice('af_jessica', 'Jessica', '女', '美音', 'D'),
  voice('af_kore', 'Kore', '女', '美音', 'C+'),
  voice('af_nicole', 'Nicole', '女', '美音', 'B-'),
  voice('af_nova', 'Nova', '女', '美音', 'C'),
  voice('af_river', 'River', '女', '美音', 'D'),
  voice('af_sarah', 'Sarah', '女', '美音', 'C+'),
  voice('af_sky', 'Sky', '女', '美音', 'C-'),
  voice('am_adam', 'Adam', '男', '美音', 'F+'),
  voice('am_echo', 'Echo', '男', '美音', 'D'),
  voice('am_eric', 'Eric', '男', '美音', 'D'),
  voice('am_fenrir', 'Fenrir', '男', '美音', 'C+'),
  voice('am_liam', 'Liam', '男', '美音', 'D'),
  voice('am_michael', 'Michael', '男', '美音', 'C+'),
  voice('am_onyx', 'Onyx', '男', '美音', 'D'),
  voice('am_puck', 'Puck', '男', '美音', 'C+'),
  voice('am_santa', 'Santa', '男', '美音', 'D-'),
  voice('bf_emma', 'Emma', '女', '英音', 'B-'),
  voice('bf_isabella', 'Isabella', '女', '英音', 'C'),
  voice('bf_alice', 'Alice', '女', '英音', 'D'),
  voice('bf_lily', 'Lily', '女', '英音', 'D'),
  voice('bm_george', 'George', '男', '英音', 'C'),
  voice('bm_lewis', 'Lewis', '男', '英音', 'D+'),
  voice('bm_daniel', 'Daniel', '男', '英音', 'D'),
  voice('bm_fable', 'Fable', '男', '英音', 'C'),
]

export const DEFAULT_ASR_MODEL = 'onnx-community/whisper-base.en_timestamped'
export const DEFAULT_TTS_VOICE = TTS_VOICES[0].id
