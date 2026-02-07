
export enum TrussType {
  PRATT = 'PRATT',
  HOWE = 'HOWE',
  WARREN = 'WARREN',
  GABLE = 'GABLE'
}

export enum SteelType {
  A36 = 'A36',
  A572_G50 = 'A572_G50'
}

export enum SectionType {
  L_SINGLE = 'L_SINGLE',
  L_DOUBLE = 'L_DOUBLE',
  U_LAMINATED = 'U_LAMINATED',
  U_ENRIJECIDO = 'U_ENRIJECIDO',
  W_BEAM = 'W_BEAM',
  TUBE_SQUARE = 'TUBE_SQUARE',
  TUBE_CIRCULAR = 'TUBE_CIRCULAR'
}

export interface Node {
  id: number;
  x: number;
  y: number;
  isSupportX: boolean;
  isSupportY: boolean;
  loadX: number;
  loadY: number;
}

export interface Element {
  id: number;
  nodeA: number;
  nodeB: number;
  type: 'CHORD_TOP' | 'CHORD_BOTTOM' | 'DIAGONAL' | 'VERTICAL';
  axialForce?: number;
  stress?: number;
  utilization?: number;
  status?: 'OK' | 'NOK';
  errorReason?: string;
  slenderness?: number;
}

export interface Section {
  area: number; // mm^2
  radiusGyration: number; // mm
  name: string;
  type: SectionType;
}

export interface TrussConfig {
  type: TrussType;
  span: number;
  height: number;
  numPanels: number;
  steel: SteelType;
  sectionTop: Section;
  sectionBottom: Section;
  sectionWeb: Section;
  pointLoad: number;
}

export interface AnalysisResults {
  nodes: Node[];
  elements: Element[];
  maxDeflection: number;
  isValid: boolean;
}
