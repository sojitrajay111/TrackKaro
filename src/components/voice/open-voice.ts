/** Opens the voice assistant from anywhere in the dashboard (VoiceAssistantHost listens for it). */
export const OPEN_VOICE_EVENT = "tk:open-voice";

export const openVoiceAssistant = () => window.dispatchEvent(new Event(OPEN_VOICE_EVENT));
