// Fork defaults for transcription: free on-device Whisper, Italian, one speaker.
// Shared by the editor (localStorage fallbacks, settings sync) and the server
// (cloud provider config) so neither drifts back to the upstream zh/AssemblyAI.
export const DEFAULT_TRANSCRIPTION_PROVIDER = 'local' as const;
export const DEFAULT_TRANSCRIPTION_LANGUAGE = 'it';
export const DEFAULT_TRANSCRIPTION_DIARIZATION = false;
