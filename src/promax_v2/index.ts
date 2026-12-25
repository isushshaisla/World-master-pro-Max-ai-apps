export {
  MIC_DESIGNS,
  DEFAULT_MIC_DESIGN_ID,
  resolveMicDesign,
  getNextMicDesignId,
  computeBarScale,
  type MicDesignId,
  type MicDesignSpec,
} from './micDesigns';

export {
  NEXT_GEN_MODEL_PRESETS,
  VOICE_ASSISTANT_MODES,
  DEFAULT_VOICE_MODE_ID,
  resolveModelPreset,
  resolveVoiceMode,
  findMatchingModelPreset,
  applyModelPresetPatch,
  applyVoiceModePatch,
  buildVoiceModeInstructionPatch,
  type NextGenModelPreset,
  type VoiceAssistantMode,
} from './modelProfiles';

export { FuturisticMicButton, type FuturisticMicButtonProps } from './FuturisticMicButton';
export { ProMaxUpdateDock } from './ProMaxUpdateDock';
