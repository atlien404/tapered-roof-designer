export interface TakeoffPanel {
  letter: string;
  min: number;
  max: number;
  net: number;
  order: number;
  bundles: number | null;
  perBundle: number | null;
}

export interface TakeoffBoard {
  thickness: number;
  orderSheets: number;
  netSheets: number;
}

export interface Takeoff {
  warnings: string[];
  area: number;
  squares: number;
  avgThickness: number;
  avgR: number;
  maxThickness: number;
  minDesign: number;
  maxPerimeter: { t: number } | null;
  maxCurbEdge: { t: number } | null;
  panels: TakeoffPanel[];
  fillBoards: TakeoffBoard[];
  baseBoards: TakeoffBoard[];
  cricket: {
    panels: { letter: string; order: number }[];
    orderBoardFeet: number;
    items: { name: string; peak: number; length: number; width: number }[];
  };
  cells: { x: number; y: number; w: number; h: number; letter: string; thin: number; showLabel: boolean }[];
  highPoints: { x: number; y: number; t: number; role?: string }[];
  project: {
    sections: { x: number; y: number; w: number; h: number }[];
    drains: { x: number; y: number; name: string }[];
    curbs: { x: number; y: number; w: number; h: number; name: string }[];
  };
}
