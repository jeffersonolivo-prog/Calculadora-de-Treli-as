
import { 
  TrussConfig, 
  TrussType, 
  Node, 
  Element, 
  AnalysisResults, 
  SteelType 
} from '../types';
// Fixed: Removed GAMMA_A2 as it is not exported from constants and not used.
import { STEEL_PROPERTIES, GAMMA_A1 } from '../constants';

export class StructuralEngine {
  
  static analyze(config: TrussConfig): AnalysisResults {
    // Validação básica de entrada
    if (config.height <= 0.001 || config.span <= 0.1 || isNaN(config.pointLoad)) {
      return { nodes: [], elements: [], maxDeflection: 0, isValid: false };
    }

    const { nodes, elements } = this.generateGeometry(config);
    
    if (elements.length === 0) {
      return { nodes, elements, maxDeflection: 0, isValid: false };
    }

    const femResults = this.solveFEM(nodes, elements, config);
    return this.verifyNBR8800(femResults, config);
  }

  private static generateGeometry(config: TrussConfig): { nodes: Node[], elements: Element[] } {
    const nodes: Node[] = [];
    const elements: Element[] = [];
    const { type, span, height, numPanels, pointLoad } = config;
    const panelWidth = span / numPanels;

    // Geração de Nós
    for (let i = 0; i <= numPanels; i++) {
      const x = i * panelWidth;
      
      // Nó Inferior
      nodes.push({ id: nodes.length, x, y: 0, isSupportX: false, isSupportY: false, loadX: 0, loadY: 0 });
      
      // Cálculo do Y Superior
      let topY = height;
      if (type === TrussType.GABLE) {
        const peakX = span / 2;
        topY = x <= peakX ? (x / peakX) * height : ((span - x) / (span - peakX)) * height;
      }
      
      // Nó Superior
      nodes.push({ id: nodes.length, x, y: topY, isSupportX: false, isSupportY: false, loadX: 0, loadY: -pointLoad });
    }

    // Suportes (Vincular nós inferiores das extremidades)
    nodes[0].isSupportX = true; // Pino na esquerda
    nodes[0].isSupportY = true;
    const lastBottomNodeIdx = numPanels * 2;
    nodes[lastBottomNodeIdx].isSupportY = true; // Rolete na direita

    const getNodesAt = (idx: number) => ({ bottom: idx * 2, top: idx * 2 + 1 });

    // Função auxiliar para adicionar elemento apenas se tiver comprimento real
    const addElement = (nodeA: number, nodeB: number, elType: Element['type']) => {
      const nA = nodes[nodeA];
      const nB = nodes[nodeB];
      const L = Math.sqrt((nB.x - nA.x) ** 2 + (nB.y - nA.y) ** 2);
      if (L > 0.001) { // Evita membros de comprimento zero que quebram o solver
        elements.push({ id: elements.length, nodeA, nodeB, type: elType });
      }
    };

    for (let i = 0; i < numPanels; i++) {
      const n1 = getNodesAt(i);
      const n2 = getNodesAt(i + 1);
      
      // Banzos
      addElement(n1.top, n2.top, 'CHORD_TOP');
      addElement(n1.bottom, n2.bottom, 'CHORD_BOTTOM');

      // Montantes e Diagonais por tipo
      if (type === TrussType.WARREN) {
        addElement(n1.top, n1.bottom, 'VERTICAL');
        if (i % 2 === 0) addElement(n1.bottom, n2.top, 'DIAGONAL');
        else addElement(n1.top, n2.bottom, 'DIAGONAL');
      } else if (type === TrussType.PRATT) {
        addElement(n1.top, n1.bottom, 'VERTICAL');
        const mid = numPanels / 2;
        if (i < mid) addElement(n2.top, n1.bottom, 'DIAGONAL');
        else addElement(n1.top, n2.bottom, 'DIAGONAL');
      } else if (type === TrussType.HOWE) {
        addElement(n1.top, n1.bottom, 'VERTICAL');
        const mid = numPanels / 2;
        if (i < mid) addElement(n1.top, n2.bottom, 'DIAGONAL');
        else addElement(n2.top, n1.bottom, 'DIAGONAL');
      } else if (type === TrussType.GABLE) {
        addElement(n1.top, n1.bottom, 'VERTICAL');
        const mid = numPanels / 2;
        // Padrão de diagonais estável para Tesoura
        if (i < mid) addElement(n1.bottom, n2.top, 'DIAGONAL');
        else addElement(n2.bottom, n1.top, 'DIAGONAL');
      }
    }
    
    // Último montante
    const lastNodes = getNodesAt(numPanels);
    addElement(lastNodes.top, lastNodes.bottom, 'VERTICAL');

    return { nodes, elements };
  }

  private static solveFEM(nodes: Node[], elements: Element[], config: TrussConfig): AnalysisResults {
    const nNodes = nodes.length;
    const size = 2 * nNodes;
    const K = Array(size).fill(0).map(() => Array(size).fill(0));
    const F = Array(size).fill(0);
    const E = STEEL_PROPERTIES[config.steel].E;
    const g = 9.81;

    elements.forEach(el => {
      const nA = nodes[el.nodeA];
      const nB = nodes[el.nodeB];
      const L = Math.sqrt((nB.x - nA.x) ** 2 + (nB.y - nA.y) ** 2) * 1000; // mm
      const area = el.type === 'CHORD_TOP' ? config.sectionTop.area : 
                   el.type === 'CHORD_BOTTOM' ? config.sectionBottom.area : 
                   config.sectionWeb.area;
      
      const cos = (nB.x - nA.x) * 1000 / L;
      const sin = (nB.y - nA.y) * 1000 / L;
      const kValue = (E * area) / L;

      const ke = [
        [kValue * cos * cos, kValue * cos * sin, -kValue * cos * cos, -kValue * cos * sin],
        [kValue * cos * sin, kValue * sin * sin, -kValue * cos * sin, -kValue * sin * sin],
        [-kValue * cos * cos, -kValue * cos * sin, kValue * cos * cos, kValue * cos * sin],
        [-kValue * cos * sin, -kValue * sin * sin, kValue * cos * sin, kValue * sin * sin]
      ];

      const indices = [2 * el.nodeA, 2 * el.nodeA + 1, 2 * el.nodeB, 2 * el.nodeB + 1];
      for(let i = 0; i < 4; i++) {
        for(let j = 0; j < 4; j++) {
          if (isFinite(ke[i][j])) {
            K[indices[i]][indices[j]] += ke[i][j];
          }
        }
      }
    });

    nodes.forEach((node, i) => {
      F[2 * i] += node.loadX * g;
      F[2 * i + 1] += node.loadY * g;
    });

    const penalty = 1e20; 
    nodes.forEach((node, i) => {
      if (node.isSupportX) K[2 * i][2 * i] += penalty;
      if (node.isSupportY) K[2 * i + 1][2 * i + 1] += penalty;
    });

    const U = this.gaussianElimination(K, F);

    let maxDeflection = 0;
    let hasExtremeValues = false;

    U.forEach(val => { 
      const absVal = Math.abs(val);
      if (isNaN(absVal) || !isFinite(absVal) || absVal > 1e9) {
          hasExtremeValues = true;
      }
      if (absVal > maxDeflection) maxDeflection = absVal; 
    });

    elements.forEach(el => {
      const nA = nodes[el.nodeA];
      const nB = nodes[el.nodeB];
      const L = Math.sqrt((nB.x - nA.x) ** 2 + (nB.y - nA.y) ** 2) * 1000;
      const area = el.type === 'CHORD_TOP' ? config.sectionTop.area : 
                   el.type === 'CHORD_BOTTOM' ? config.sectionBottom.area : 
                   config.sectionWeb.area;
      
      const cos = (nB.x - nA.x) * 1000 / L;
      const sin = (nB.y - nA.y) * 1000 / L;

      const uA_x = U[2 * el.nodeA];
      const uA_y = U[2 * el.nodeA + 1];
      const uB_x = U[2 * el.nodeB];
      const uB_y = U[2 * el.nodeB + 1];

      const force = (E * area / L) * ((uB_x - uA_x) * cos + (uB_y - uA_y) * sin);
      el.axialForce = isFinite(force) ? force / 1000 : NaN;
      el.stress = isFinite(force) ? force / area : NaN;
      if (isNaN(force) || !isFinite(force)) hasExtremeValues = true;
    });

    return { nodes, elements, maxDeflection, isValid: !hasExtremeValues };
  }

  private static verifyNBR8800(results: AnalysisResults, config: TrussConfig): AnalysisResults {
    const { fy, E } = STEEL_PROPERTIES[config.steel];
    let allOk = results.isValid;

    if (!allOk) {
      results.elements.forEach(el => {
        el.status = 'NOK';
        el.errorReason = 'Instabilidade ou carga excessiva';
        el.utilization = 9.99;
      });
      return results;
    }

    results.elements.forEach(el => {
      const section = el.type === 'CHORD_TOP' ? config.sectionTop : 
                      el.type === 'CHORD_BOTTOM' ? config.sectionBottom : 
                      config.sectionWeb;
      
      const nSd = el.axialForce;

      if (nSd === undefined || isNaN(nSd) || !isFinite(nSd)) {
          el.status = 'NOK';
          el.errorReason = 'Erro de cálculo';
          el.utilization = 9.99;
          allOk = false;
          return;
      }

      const nA = results.nodes[el.nodeA];
      const nB = results.nodes[el.nodeB];
      const L = Math.sqrt((nB.x - nA.x) ** 2 + (nB.y - nA.y) ** 2) * 1000;
      const slenderness = L / section.radiusGyration;
      el.slenderness = slenderness;

      let nRd = 0;

      if (nSd >= 0) {
        // Tração
        nRd = (section.area * fy) / GAMMA_A1 / 1000;
        if (slenderness > 300) {
          el.status = 'NOK';
          el.errorReason = `Esbeltez λ=${slenderness.toFixed(0)} > 300`;
          allOk = false;
        }
      } else {
        // Compressão (Flambagem)
        const nE = (Math.PI ** 2 * E * section.area) / (slenderness ** 2);
        const lambda0 = Math.sqrt((section.area * fy) / nE);
        let chi = isFinite(lambda0) ? (lambda0 <= 1.5 ? 0.658 ** (lambda0 ** 2) : 0.877 / (lambda0 ** 2)) : 0.001;
        nRd = (chi * section.area * fy) / GAMMA_A1 / 1000;
        
        if (slenderness > 200) {
          el.status = 'NOK';
          el.errorReason = `Esbeltez λ=${slenderness.toFixed(0)} > 200`;
          allOk = false;
        }
      }

      const util = nRd > 0.0001 ? Math.abs(nSd) / nRd : 9.99;
      el.utilization = util;

      if (!el.status) {
        if (util > 1.0) {
          el.status = 'NOK';
          el.errorReason = `Sobrecarga: ${(util * 100).toFixed(0)}%`;
          allOk = false;
        } else {
          el.status = 'OK';
        }
      }
    });

    results.isValid = allOk;
    return results;
  }

  private static gaussianElimination(A: number[][], b: number[]): number[] {
    const n = b.length;
    for (let i = 0; i < n; i++) {
      let max = i;
      for (let j = i + 1; j < n; j++) {
        if (Math.abs(A[j][i]) > Math.abs(A[max][i])) max = j;
      }
      [A[i], A[max]] = [A[max], A[i]];
      [b[i], b[max]] = [b[max], b[i]];

      if (Math.abs(A[i][i]) < 1e-25) continue; 

      for (let j = i + 1; j < n; j++) {
        const factor = A[j][i] / A[i][i];
        b[j] -= factor * b[i];
        for (let k = i; k < n; k++) A[j][k] -= factor * A[i][k];
      }
    }

    const x = Array(n).fill(0);
    for (let i = n - 1; i >= 0; i--) {
      let sum = 0;
      for (let j = i + 1; j < n; j++) sum += A[i][j] * x[j];
      x[i] = Math.abs(A[i][i]) > 1e-25 ? (b[i] - sum) / A[i][i] : 0;
    }
    return x;
  }
}
