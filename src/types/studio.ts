export type VideoFormat = 'youtube_kids' | 'youtube_shorts';

export type TopCut = 'classic' | 'long_sleeve' | 'sleeveless' | 'cropped' | 'oversized';
export type BottomCut = 'pants' | 'shorts' | 'capri' | 'skirt_pleated' | 'skirt_tutu';

export type TexturePattern =
  | 'solid'
  | 'stripes'
  | 'checker'
  | 'stars'
  | 'hearts'
  | 'tiedye'
  | 'camo'
  | 'polka'
  | 'cybergrid'
  | 'animal';

export type MaterialFinish = 'matte' | 'satin' | 'metallic' | 'denim' | 'neon';
export type DecalType = 'none' | 'noob' | 'star' | 'heart' | 'bolt' | 'crown' | 'robux';
export type FaceExpression = 'auto' | 'smile' | 'happy' | 'wink' | 'stars';

export interface GarmentStyleConfig {
  pattern: TexturePattern;
  primaryColor: string;
  secondaryColor: string;
  finish: MaterialFinish;
  cut: string;
  decal: DecalType;
}

export interface OutfitConfig {
  hair: string;
  hairColor: string;
  top: string;
  topStyle: GarmentStyleConfig;
  bottom: string;
  bottomStyle: GarmentStyleConfig;
  shoes: string;
  shoeColor: string;
  shoeAccent: string;
  acc: string[];
  skinColor: string;
  faceExpr: FaceExpression;
  scene: number;
}

export interface StudioPlaybackState {
  playing: boolean;
  autoLoop: boolean;
  localTime: number;
  sceneIndex: number;
  cycle: number;
  recording: boolean;
  recElapsed: number;
  recDuration: number;
  exportPhase: string;
  exportMessage: string;
  exportProgress: number;
  downloadUrl: string | null;
  downloadName: string | null;
}

export interface ThumbnailLayerConfig {
  format: VideoFormat;
  bgPreset: 'sunburst' | 'neon_studio' | 'rainbow_kids' | 'sky_roblox' | 'winter_aurora';
  bgColorA: string;
  bgColorB: string;
  showRays: boolean;
  mainTitle: string;
  subTitle: string;
  badgeText: string;
  titleColorA: string;
  titleColorB: string;
  titleY: number;
  titleScale: number;
  avatarScale: number;
  avatarX: number;
  avatarY: number;
  avatarAngle: 'front' | 'three_quarter' | 'closeup';
  splitBeforeAfter: boolean;
  showArrow: boolean;
  showStars: boolean;
  showSafeZones: boolean;
}

export interface SeoPackage {
  titles: Array<{ title: string; ctrAngle: string }>;
  description: string;
  tags: string[];
  hashtags: string[];
  thumbnailHooks: Array<{ mainText: string; subText: string; badgeText: string }>;
  creatorTips: string[];
}
