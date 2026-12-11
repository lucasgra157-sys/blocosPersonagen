import type {
  BottomCut,
  DecalType,
  GarmentStyleConfig,
  MaterialFinish,
  OutfitConfig,
  TexturePattern,
  TopCut,
} from '../types/studio';

export interface CatalogItem {
  id: string;
  name: string;
  shortName: string;
  category: 'hair' | 'top' | 'bottom' | 'shoes' | 'acc';
  emoji?: string;
  defaultColor?: string;
  defaultStyle?: GarmentStyleConfig;
  defaultAccent?: string;
  isNew?: boolean;
}

export const HAIR_ITEMS: CatalogItem[] = [
  { id: 'hairSpiky', name: 'Espetado Clássico', shortName: 'Espetado', category: 'hair', defaultColor: '#171923' },
  { id: 'hairLong', name: 'Longo c/ Franja', shortName: 'Longo', category: 'hair', defaultColor: '#6b4226' },
  { id: 'hairSpaceBuns', name: 'Coques Espaciais', shortName: 'Coques', category: 'hair', defaultColor: '#ff4fd8', isNew: true },
  { id: 'hairBob', name: 'Chanel Moderno', shortName: 'Chanel', category: 'hair', defaultColor: '#2563eb', isNew: true },
  { id: 'hairCurly', name: 'Cacheado Volumoso', shortName: 'Cacheado', category: 'hair', defaultColor: '#3b2416', isNew: true },
  { id: 'hairPonytail', name: 'Rabo de Cavalo Alto', shortName: 'Rabo Alto', category: 'hair', defaultColor: '#f59e0b', isNew: true },
];

export const TOP_ITEMS: CatalogItem[] = [
  {
    id: 'topNoob',
    name: 'Camiseta Noob',
    shortName: 'Camiseta Noob',
    category: 'top',
    defaultStyle: { pattern: 'solid', primaryColor: '#1f6fe0', secondaryColor: '#ffcf3f', finish: 'matte', cut: 'classic', decal: 'noob' },
  },
  {
    id: 'topHoodie',
    name: 'Moletom c/ Capuz',
    shortName: 'Moletom',
    category: 'top',
    defaultStyle: { pattern: 'solid', primaryColor: '#e23b3b', secondaryColor: '#ffffff', finish: 'matte', cut: 'oversized', decal: 'none' },
  },
  {
    id: 'topDenim',
    name: 'Jaqueta Jeans',
    shortName: 'Jaqueta Jeans',
    category: 'top',
    defaultStyle: { pattern: 'solid', primaryColor: '#3a6ea5', secondaryColor: '#ffd98a', finish: 'denim', cut: 'long_sleeve', decal: 'star' },
  },
  {
    id: 'topFlannel',
    name: 'Xadrez Lenhador',
    shortName: 'Xadrez',
    category: 'top',
    defaultStyle: { pattern: 'checker', primaryColor: '#2f7d32', secondaryColor: '#123314', finish: 'matte', cut: 'long_sleeve', decal: 'none' },
  },
  {
    id: 'topVarsity',
    name: 'Jaqueta College',
    shortName: 'College',
    category: 'top',
    isNew: true,
    defaultStyle: { pattern: 'stripes', primaryColor: '#7c3aed', secondaryColor: '#ffcf3f', finish: 'satin', cut: 'long_sleeve', decal: 'star' },
  },
  {
    id: 'topPrincess',
    name: 'Blusa Estelar Kids',
    shortName: 'Estelar Kids',
    category: 'top',
    isNew: true,
    defaultStyle: { pattern: 'stars', primaryColor: '#ff4fd8', secondaryColor: '#fff1a8', finish: 'satin', cut: 'cropped', decal: 'crown' },
  },
  {
    id: 'topCyber',
    name: 'Armadura Gamer Neon',
    shortName: 'Gamer Neon',
    category: 'top',
    isNew: true,
    defaultStyle: { pattern: 'cybergrid', primaryColor: '#0f172a', secondaryColor: '#21e6ff', finish: 'neon', cut: 'classic', decal: 'bolt' },
  },
  {
    id: 'topTrack',
    name: 'Corta-Vento Arco-Íris',
    shortName: 'Corta-Vento',
    category: 'top',
    isNew: true,
    defaultStyle: { pattern: 'tiedye', primaryColor: '#ff5e99', secondaryColor: '#38bdf8', finish: 'satin', cut: 'oversized', decal: 'heart' },
  },
];

export const BOTTOM_ITEMS: CatalogItem[] = [
  {
    id: 'botJeans',
    name: 'Calça Jeans',
    shortName: 'Jeans',
    category: 'bottom',
    defaultStyle: { pattern: 'solid', primaryColor: '#3b5b92', secondaryColor: '#ff9d4d', finish: 'denim', cut: 'pants', decal: 'none' },
  },
  {
    id: 'botCargo',
    name: 'Calça Cargo',
    shortName: 'Cargo',
    category: 'bottom',
    defaultStyle: { pattern: 'camo', primaryColor: '#5a7d3a', secondaryColor: '#374e23', finish: 'matte', cut: 'pants', decal: 'none' },
  },
  {
    id: 'botShorts',
    name: 'Shorts + Cinto',
    shortName: 'Shorts',
    category: 'bottom',
    defaultStyle: { pattern: 'solid', primaryColor: '#8a5a33', secondaryColor: '#ffcf3f', finish: 'matte', cut: 'shorts', decal: 'none' },
  },
  {
    id: 'botSweat',
    name: 'Calça Moletom',
    shortName: 'Moletom',
    category: 'bottom',
    defaultStyle: { pattern: 'stripes', primaryColor: '#9aa0a8', secondaryColor: '#ffffff', finish: 'matte', cut: 'pants', decal: 'none' },
  },
  {
    id: 'botSkirt',
    name: 'Saia Plissada',
    shortName: 'Saia Plissada',
    category: 'bottom',
    isNew: true,
    defaultStyle: { pattern: 'checker', primaryColor: '#ec4899', secondaryColor: '#fdf2f8', finish: 'satin', cut: 'skirt_pleated', decal: 'none' },
  },
  {
    id: 'botTutu',
    name: 'Saia Tutu Brilhante',
    shortName: 'Saia Tutu',
    category: 'bottom',
    isNew: true,
    defaultStyle: { pattern: 'stars', primaryColor: '#8b5cf6', secondaryColor: '#fde047', finish: 'metallic', cut: 'skirt_tutu', decal: 'none' },
  },
  {
    id: 'botJoggers',
    name: 'Jogger Cyber Neon',
    shortName: 'Jogger Neon',
    category: 'bottom',
    isNew: true,
    defaultStyle: { pattern: 'cybergrid', primaryColor: '#111827', secondaryColor: '#22d3ee', finish: 'neon', cut: 'capri', decal: 'none' },
  },
  {
    id: 'botOveralls',
    name: 'Bermuda Colorida',
    shortName: 'Bermuda Kids',
    category: 'bottom',
    isNew: true,
    defaultStyle: { pattern: 'polka', primaryColor: '#0ea5e9', secondaryColor: '#fde047', finish: 'matte', cut: 'capri', decal: 'none' },
  },
];

export const SHOE_ITEMS: CatalogItem[] = [
  { id: 'shoeWhite', name: 'Tênis Urbano', shortName: 'Tênis Urbano', category: 'shoes', defaultColor: '#f2f4f8', defaultAccent: '#ff4757' },
  { id: 'shoeBoot', name: 'Botas Rock', shortName: 'Botas', category: 'shoes', defaultColor: '#1d2030', defaultAccent: '#c9cfd8' },
  { id: 'shoeSandal', name: 'Chinelos Coloridos', shortName: 'Chinelos', category: 'shoes', defaultColor: '#ff5a5f', defaultAccent: '#ffcf3f' },
  { id: 'shoeDress', name: 'Sapato Social', shortName: 'Social', category: 'shoes', defaultColor: '#7a4a26', defaultAccent: '#241a12' },
  { id: 'shoeRoller', name: 'Patins Neon', shortName: 'Patins', category: 'shoes', defaultColor: '#ec4899', defaultAccent: '#22d3ee', isNew: true },
  { id: 'shoeHighTop', name: 'Basquete Cano Alto', shortName: 'Cano Alto', category: 'shoes', defaultColor: '#3b82f6', defaultAccent: '#fbbf24', isNew: true },
  { id: 'shoeMaryJane', name: 'Sapatilha c/ Meia', shortName: 'Sapatilha', category: 'shoes', defaultColor: '#a855f7', defaultAccent: '#ffffff', isNew: true },
];

export const ACC_ITEMS: CatalogItem[] = [
  { id: 'accCap', name: 'Boné Vermelho', shortName: 'Boné', category: 'acc', emoji: '🧢' },
  { id: 'accGlasses', name: 'Óculos Escuros', shortName: 'Óculos', category: 'acc', emoji: '🕶️' },
  { id: 'accBackpack', name: 'Mochila Aventura', shortName: 'Mochila', category: 'acc', emoji: '🎒' },
  { id: 'accWings', name: 'Asas Brilhantes', shortName: 'Asas', category: 'acc', emoji: '🪽' },
  { id: 'accMask', name: 'Máscara Ninja', shortName: 'Máscara', category: 'acc', emoji: '😷' },
  { id: 'accCrown', name: 'Coroa Real', shortName: 'Coroa', category: 'acc', emoji: '👑', isNew: true },
  { id: 'accHeadphones', name: 'Headset Gamer', shortName: 'Headset', category: 'acc', emoji: '🎧', isNew: true },
  { id: 'accBow', name: 'Laço Gigante', shortName: 'Laço', category: 'acc', emoji: '🎀', isNew: true },
  { id: 'accScarf', name: 'Cachecol Fofinho', shortName: 'Cachecol', category: 'acc', emoji: '🧣', isNew: true },
];

export const SCENE_DEFS = [
  { id: 0, name: 'Estúdio de Moda', emoji: '🎬', desc: 'Passarela neon com holofotes e piso quadriculado' },
  { id: 1, name: 'Cidade Robloxiana', emoji: '🏙️', desc: 'Prédios coloridos, nuvens pixel e céu ensolarado' },
  { id: 2, name: 'Obby de Inverno', emoji: '❄️', desc: 'Plataformas geladas, neve caindo e aurora boreal' },
  { id: 3, name: 'Palco Arco-Íris Kids', emoji: '🌈', desc: 'Cenário vibrante com estrelas flutuantes para YouTube Kids' },
];

export const TEXTURE_PATTERNS: Array<{ id: TexturePattern; label: string }> = [
  { id: 'solid', label: 'Liso' },
  { id: 'stripes', label: 'Listras' },
  { id: 'checker', label: 'Xadrez' },
  { id: 'stars', label: 'Estrelas' },
  { id: 'hearts', label: 'Corações' },
  { id: 'tiedye', label: 'Tie-Dye' },
  { id: 'camo', label: 'Camuflado' },
  { id: 'polka', label: 'Bolinhas' },
  { id: 'cybergrid', label: 'Cyber Grid' },
  { id: 'animal', label: 'Oncinha' },
];

export const MATERIAL_FINISHES: Array<{ id: MaterialFinish; label: string; roughness: number; metalness: number }> = [
  { id: 'matte', label: 'Algodão Fosco', roughness: 0.85, metalness: 0.04 },
  { id: 'satin', label: 'Cetim Brilhante', roughness: 0.35, metalness: 0.15 },
  { id: 'metallic', label: 'Metálico / Paetê', roughness: 0.22, metalness: 0.72 },
  { id: 'denim', label: 'Jeans Lavado', roughness: 0.92, metalness: 0.02 },
  { id: 'neon', label: 'Neon Brilho', roughness: 0.4, metalness: 0.1 },
];

export const TOP_CUTS: Array<{ id: TopCut; label: string }> = [
  { id: 'classic', label: 'Manga Curta' },
  { id: 'long_sleeve', label: 'Manga Longa' },
  { id: 'sleeveless', label: 'Regata' },
  { id: 'cropped', label: 'Cropped' },
  { id: 'oversized', label: 'Oversized' },
];

export const BOTTOM_CUTS: Array<{ id: BottomCut; label: string }> = [
  { id: 'pants', label: 'Calça Reta' },
  { id: 'shorts', label: 'Shorts Curto' },
  { id: 'capri', label: 'Bermuda / Jogger' },
  { id: 'skirt_pleated', label: 'Saia Plissada' },
  { id: 'skirt_tutu', label: 'Saia Tutu' },
];

export const DECAL_TYPES: Array<{ id: DecalType; label: string }> = [
  { id: 'none', label: 'Sem Estampa' },
  { id: 'noob', label: 'Sorriso Noob' },
  { id: 'star', label: 'Estrela' },
  { id: 'heart', label: 'Coração' },
  { id: 'bolt', label: 'Raio Gamer' },
  { id: 'crown', label: 'Coroa' },
  { id: 'robux', label: 'Selo R$' },
];

export const COLOR_SWATCHES = [
  '#1f6fe0', '#ef4444', '#f59e0b', '#10b981',
  '#ec4899', '#8b5cf6', '#06b6d4', '#171923',
  '#ffffff', '#ff7eb6', '#fde047', '#3b5b92',
];

export const SKIN_SWATCHES = [
  '#f5cd30', '#ffd5b8', '#e8b48b', '#b87d52', '#7a4b2a', '#ffe3ec', '#bae6fd',
];

export const HAIR_COLOR_SWATCHES = [
  '#171923', '#6b4226', '#d97706', '#fde047', '#ff4fd8', '#38bdf8', '#ef4444', '#a855f7', '#ffffff',
];

export const SCENE_TIMESTAMPS = [0, 5, 12, 22, 32, 40, 48, 60];
export const SCENE_SHOW_NAMES = [
  'APRESENTAÇÃO',
  'CABELO',
  'PARTE DE CIMA',
  'PARTE DE BAIXO',
  'SAPATOS',
  'ACESSÓRIOS',
  'GRAND FINALE',
];
export const SCENE_SHOW_COLORS = ['#00a2ff', '#ff4fd8', '#ffcf3f', '#3ddc84', '#ff8c1a', '#21e6ff', '#ff4757'];

export function getDefaultOutfit(): OutfitConfig {
  return {
    hair: 'hairSpiky',
    hairColor: '#171923',
    top: 'topNoob',
    topStyle: { ...TOP_ITEMS[0].defaultStyle! },
    bottom: 'botJeans',
    bottomStyle: { ...BOTTOM_ITEMS[0].defaultStyle! },
    shoes: 'shoeWhite',
    shoeColor: '#f2f4f8',
    shoeAccent: '#ff4757',
    acc: ['accCap', 'accGlasses', 'accBackpack'],
    skinColor: '#f5cd30',
    faceExpr: 'auto',
    scene: 0,
  };
}

export function getItemName(id: string): string {
  const all = [...HAIR_ITEMS, ...TOP_ITEMS, ...BOTTOM_ITEMS, ...SHOE_ITEMS, ...ACC_ITEMS];
  return all.find((x) => x.id === id)?.name ?? id;
}

export function getItemShortName(id: string): string {
  const all = [...HAIR_ITEMS, ...TOP_ITEMS, ...BOTTOM_ITEMS, ...SHOE_ITEMS, ...ACC_ITEMS];
  return all.find((x) => x.id === id)?.shortName ?? id;
}
