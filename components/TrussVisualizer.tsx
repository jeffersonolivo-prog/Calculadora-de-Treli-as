
import React from 'react';
import { AnalysisResults, Node, Element } from '../types';

interface Props {
  results: AnalysisResults | null;
  selectedElementId: number | null;
  onSelectElement: (id: number | null) => void;
}

const TrussVisualizer: React.FC<Props> = ({ results, selectedElementId, onSelectElement }) => {
  if (!results) return (
    <div className="flex items-center justify-center h-64 bg-slate-100 rounded-lg border-2 border-dashed border-slate-300">
      <p className="text-slate-400">Configure a treliça para visualizar</p>
    </div>
  );

  const { nodes, elements } = results;
  
  // Calculate bounding box for SVG scaling
  const minX = Math.min(...nodes.map(n => n.x));
  const maxX = Math.max(...nodes.map(n => n.x));
  const minY = Math.min(...nodes.map(n => n.y));
  const maxY = Math.max(...nodes.map(n => n.y));

  const padding = 20;
  const width = 800;
  const height = 300;
  
  const span = maxX - minX || 1;
  const h = maxY - minY || 1;
  
  const scaleX = (width - 2 * padding) / span;
  const scaleY = (height - 2 * padding) / h;
  const scale = Math.min(scaleX, scaleY);

  const tx = (x: number) => padding + (x - minX) * scale;
  const ty = (y: number) => height - (padding + (y - minY) * scale); // Invert Y for SVG

  return (
    <div className="relative bg-white p-4 rounded-xl shadow-sm border border-slate-200 overflow-hidden">
      <div className="absolute top-4 left-4 flex gap-2">
        <span className="flex items-center gap-1 text-xs font-medium text-slate-500">
          <div className="w-3 h-0.5 bg-blue-500"></div> Tração
        </span>
        <span className="flex items-center gap-1 text-xs font-medium text-slate-500">
          <div className="w-3 h-0.5 bg-red-500"></div> Compressão
        </span>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto cursor-crosshair">
        {/* Support Symbols */}
        {nodes.map(node => (
          <React.Fragment key={`supp-${node.id}`}>
            {node.isSupportX && node.isSupportY && (
              <path d={`M ${tx(node.x)-10} ${ty(node.y)+15} L ${tx(node.x)+10} ${ty(node.y)+15} L ${tx(node.x)} ${ty(node.y)} Z`} fill="#cbd5e1" />
            )}
            {!node.isSupportX && node.isSupportY && (
              <circle cx={tx(node.x)} cy={ty(node.y)+10} r="5" fill="#cbd5e1" />
            )}
            {/* Load Arrows */}
            {node.loadY < 0 && (
              <g transform={`translate(${tx(node.x)}, ${ty(node.y)-30})`}>
                <line x1="0" y1="0" x2="0" y2="25" stroke="#f43f5e" strokeWidth="2" markerEnd="url(#arrowhead)" />
              </g>
            )}
          </React.Fragment>
        ))}

        <defs>
          <marker id="arrowhead" markerWidth="10" markerHeight="7" refX="0" refY="3.5" orient="auto">
            <polygon points="0 0, 10 3.5, 0 7" fill="#f43f5e" />
          </marker>
        </defs>

        {/* Members */}
        {elements.map(el => {
          const nA = nodes[el.nodeA];
          const nB = nodes[el.nodeB];
          const isSelected = selectedElementId === el.id;
          const isTension = (el.axialForce || 0) > 0.01;
          const isCompression = (el.axialForce || 0) < -0.01;
          
          let strokeColor = "#94a3b8";
          if (isTension) strokeColor = "#3b82f6";
          if (isCompression) strokeColor = "#ef4444";
          
          const strokeWidth = isSelected ? 4 : 2;

          return (
            <line
              key={el.id}
              x1={tx(nA.x)} y1={ty(nA.y)}
              x2={tx(nB.x)} y2={ty(nB.y)}
              stroke={strokeColor}
              strokeWidth={strokeWidth}
              className="transition-all hover:stroke-slate-800 cursor-pointer"
              onClick={() => onSelectElement(el.id)}
            />
          );
        })}

        {/* Nodes */}
        {nodes.map(node => (
          <circle
            key={node.id}
            cx={tx(node.x)} cy={ty(node.y)}
            r="3"
            fill="#475569"
          />
        ))}
      </svg>
    </div>
  );
};

export default TrussVisualizer;
