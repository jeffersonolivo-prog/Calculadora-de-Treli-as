
import React, { useState, useMemo, useEffect } from 'react';
import { 
  TrussType, 
  SteelType, 
  SectionType, 
  TrussConfig, 
  AnalysisResults,
  Element,
  Section
} from './types';
import { SECTIONS } from './constants';
import { StructuralEngine } from './services/structuralEngine';
import TrussVisualizer from './components/TrussVisualizer';

const App: React.FC = () => {
  const [config, setConfig] = useState<TrussConfig>({
    type: TrussType.PRATT,
    span: 12,
    height: 1.5,
    numPanels: 6,
    steel: SteelType.A36,
    sectionTop: SECTIONS[SectionType.L_DOUBLE][4],
    sectionBottom: SECTIONS[SectionType.L_DOUBLE][3],
    sectionWeb: SECTIONS[SectionType.L_DOUBLE][2],
    pointLoad: 500
  });

  const [results, setResults] = useState<AnalysisResults | null>(null);
  const [selectedElId, setSelectedElId] = useState<number | null>(null);
  const [showManual, setShowManual] = useState(false);

  useEffect(() => {
    try {
      const res = StructuralEngine.analyze(config);
      setResults(res);
    } catch (e) {
      console.error("Analysis Error:", e);
    }
  }, [config]);

  const selectedElement = useMemo(() => {
    return results?.elements.find(el => el.id === selectedElId) || null;
  }, [results, selectedElId]);

  const handleNumericChange = (field: keyof TrussConfig, valStr: string) => {
    const cleaned = valStr.replace(',', '.');
    let parsed = parseFloat(cleaned);
    if (isNaN(parsed)) parsed = 0;
    
    if (field === 'pointLoad' && parsed > 1e12) parsed = 1e12;
    if (field === 'span' && parsed > 500) parsed = 500;
    setConfig(prev => ({ ...prev, [field]: parsed }));
  };

  const maxUtil = useMemo(() => {
    if (!results || results.elements.length === 0) return 0;
    return Math.max(0, ...results.elements.map(e => isFinite(e.utilization || 0) ? e.utilization! : 9.99));
  }, [results]);

  const renderSectionOptions = () => {
    return Object.entries(SECTIONS).map(([type, list]) => (
      <optgroup key={type} label={type.replace('_', ' ').toUpperCase()}>
        {list.map(s => (
          <option key={s.name} value={JSON.stringify(s)}>{s.name}</option>
        ))}
      </optgroup>
    ));
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-slate-900 text-white p-4 shadow-lg sticky top-0 z-50">
        <div className="container mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-blue-600 p-2 rounded-lg">
              <i className="fa-solid fa-bridge text-xl"></i>
            </div>
            <h1 className="text-xl font-bold tracking-tight">TrussCalc <span className="text-blue-400">NBR8800</span></h1>
          </div>
          <button 
            onClick={() => setShowManual(true)}
            className="text-xs font-bold bg-slate-800 hover:bg-slate-700 px-3 py-2 rounded-lg transition-colors border border-slate-700 flex items-center gap-2"
          >
            <i className="fa-solid fa-book-open"></i> MANUAL TÉCNICO
          </button>
        </div>
      </header>

      {/* Manual Modal */}
      {showManual && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm">
          <div className="bg-white w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl shadow-2xl p-8 relative">
            <button 
              onClick={() => setShowManual(false)}
              className="absolute top-6 right-6 text-slate-400 hover:text-slate-900 text-xl"
            >
              <i className="fa-solid fa-xmark"></i>
            </button>
            
            <div className="prose prose-slate max-w-none">
              <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-3">
                <i className="fa-solid fa-book text-blue-600"></i> 
                Manual de Utilização e Critérios NBR 8800
              </h2>
              <hr className="my-6 border-slate-100" />
              
              <section className="mb-8">
                <h3 className="text-lg font-bold text-slate-800 mb-2">1. Introdução</h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Este software realiza a análise estrutural de treliças metálicas planas utilizando o <strong>Método da Rigidez Direta (Matricial)</strong>. As verificações de resistência seguem rigorosamente os preceitos da <strong>NBR 8800:2008</strong> para estruturas de aço.
                </p>
              </section>

              <section className="mb-8 bg-blue-50 p-6 rounded-xl">
                <h3 className="text-lg font-bold text-blue-900 mb-2">2. Critérios de Dimensionamento</h3>
                <ul className="text-sm text-blue-800 space-y-2 list-disc pl-5">
                  {/* Fixed: Wrapped LaTeX-like formula in a string literal to avoid TSX parsing errors for {rd} and {a1} */}
                  <li><strong>Resistência à Tração:</strong> Verificada conforme item 5.2, considerando escoamento da seção bruta ({'$N_{rd} = A_g \cdot f_y / \gamma_{a1}$'}).</li>
                  <li><strong>Resistência à Compressão:</strong> Considera o efeito da flambagem global (item 5.3), utilizando a curva de redução $\chi$ baseada no índice de esbeltez reduzido $\lambda_0$.</li>
                  <li><strong>Índices de Esbeltez Limite:</strong> 
                    <br/>- Compressão: $\lambda \le 200$
                    <br/>- Tração: $\lambda \le 300$
                  </li>
                </ul>
              </section>

              <section className="mb-8">
                <h3 className="text-lg font-bold text-slate-800 mb-2">3. Interpretação do Visualizador</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex items-center gap-3 p-3 border border-slate-100 rounded-lg">
                    <div className="w-4 h-4 rounded bg-blue-500"></div>
                    <span className="text-xs font-bold text-slate-700 uppercase">Tração</span>
                  </div>
                  <div className="flex items-center gap-3 p-3 border border-slate-100 rounded-lg">
                    <div className="w-4 h-4 rounded bg-red-500"></div>
                    <span className="text-xs font-bold text-slate-700 uppercase">Compressão</span>
                  </div>
                </div>
                <p className="text-xs text-slate-500 mt-2 italic">A espessura da linha indica a intensidade relativa do esforço axial.</p>
              </section>

              <section className="mb-4">
                <h3 className="text-lg font-bold text-slate-800 mb-2">4. Passo a Passo</h3>
                <ol className="text-sm text-slate-600 space-y-2 list-decimal pl-5">
                  <li>Configure o <strong>vão</strong> (distância total) e a <strong>altura</strong> da treliça.</li>
                  <li>Defina o número de <strong>painéis</strong> (divisões da treliça).</li>
                  <li>Selecione o tipo de aço e os <strong>perfis comerciais</strong> para cada grupo de barras.</li>
                  <li>Informe a <strong>carga concentrada</strong> aplicada em cada nó do banzo superior.</li>
                  <li>Analise o <strong>Status Geral</strong> e a <strong>Taxa de Utilização</strong> para garantir a segurança.</li>
                </ol>
              </section>

              <div className="mt-8 flex justify-end">
                <button 
                  onClick={() => setShowManual(false)}
                  className="bg-blue-600 text-white px-6 py-2 rounded-lg font-bold text-sm hover:bg-blue-700 transition-colors shadow-lg shadow-blue-200"
                >
                  ENTENDI, VAMOS CALCULAR!
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <main className="container mx-auto p-4 md:p-6 flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <aside className="lg:col-span-3 space-y-6">
          <section className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 overflow-hidden">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-4 flex items-center gap-2">
              <i className="fa-solid fa-gear text-blue-500"></i> Geometria e Cargas
            </h2>
            
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Tipo de Treliça</label>
                <select 
                  className="w-full text-sm p-2 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-blue-500/20"
                  value={config.type}
                  onChange={(e) => setConfig(prev => ({...prev, type: e.target.value as TrussType}))}
                >
                  <option value={TrussType.PRATT}>Pratt (Paralela)</option>
                  <option value={TrussType.HOWE}>Howe (Paralela)</option>
                  <option value={TrussType.WARREN}>Warren</option>
                  <option value={TrussType.GABLE}>Tesoura (Gable)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Vão (L) [m]</label>
                  <input 
                    type="number" 
                    step="0.5"
                    className="w-full text-sm p-2 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-blue-500/20"
                    value={config.span}
                    onChange={(e) => handleNumericChange('span', e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Altura (H) [m]</label>
                  <input 
                    type="number" 
                    step="0.1"
                    className="w-full text-sm p-2 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-blue-500/20"
                    value={config.height}
                    onChange={(e) => handleNumericChange('height', e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Painéis</label>
                <input 
                  type="number" 
                  min="2"
                  max="40"
                  className="w-full text-sm p-2 bg-slate-50 border border-slate-200 rounded-lg outline-none"
                  value={config.numPanels}
                  onChange={(e) => handleNumericChange('numPanels', e.target.value)}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Carga por Nó [kg]</label>
                <input 
                  type="number" 
                  className="w-full text-sm p-2 bg-slate-50 border border-slate-200 rounded-lg outline-none"
                  value={config.pointLoad}
                  onChange={(e) => handleNumericChange('pointLoad', e.target.value)}
                />
              </div>
            </div>
          </section>

          <section className="bg-white rounded-xl shadow-sm border border-slate-200 p-5">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-4 flex items-center gap-2">
              <i className="fa-solid fa-layer-group text-blue-500"></i> Seções de Aço
            </h2>
            
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Banzo Superior</label>
                <select 
                  className="w-full text-xs p-2 bg-slate-50 border border-slate-200 rounded-lg"
                  value={JSON.stringify(config.sectionTop)}
                  onChange={(e) => setConfig(prev => ({...prev, sectionTop: JSON.parse(e.target.value)}))}
                >
                  {renderSectionOptions()}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Banzo Inferior</label>
                <select 
                  className="w-full text-xs p-2 bg-slate-50 border border-slate-200 rounded-lg"
                  value={JSON.stringify(config.sectionBottom)}
                  onChange={(e) => setConfig(prev => ({...prev, sectionBottom: JSON.parse(e.target.value)}))}
                >
                  {renderSectionOptions()}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Montantes/Diagonais</label>
                <select 
                  className="w-full text-xs p-2 bg-slate-50 border border-slate-200 rounded-lg"
                  value={JSON.stringify(config.sectionWeb)}
                  onChange={(e) => setConfig(prev => ({...prev, sectionWeb: JSON.parse(e.target.value)}))}
                >
                  {renderSectionOptions()}
                </select>
              </div>
            </div>
          </section>
        </aside>

        <div className="lg:col-span-9 flex flex-col gap-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white p-4 rounded-xl border border-slate-200 flex items-center gap-4 shadow-sm">
              <div className={`w-12 h-12 rounded-full flex items-center justify-center text-white ${results?.isValid ? 'bg-emerald-500' : 'bg-rose-500'}`}>
                <i className={`fa-solid ${results?.isValid ? 'fa-check' : 'fa-circle-exclamation'} text-xl`}></i>
              </div>
              <div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-tighter">Status Geral</p>
                <p className={`text-lg font-bold ${results?.isValid ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {results?.isValid ? 'CONFORME' : 'FALHA NBR8800'}
                </p>
              </div>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 flex items-center gap-4 shadow-sm">
              <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center text-blue-600">
                <i className="fa-solid fa-arrows-up-down text-xl"></i>
              </div>
              <div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-tighter">Flecha Máx.</p>
                <p className="text-lg font-bold text-slate-800">
                  {results ? (results.maxDeflection > 10000 ? 'EXCESSO' : `${results.maxDeflection.toFixed(2)} mm`) : '-'}
                </p>
              </div>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 flex items-center gap-4 shadow-sm">
              <div className="w-12 h-12 rounded-full bg-amber-100 flex items-center justify-center text-amber-600">
                <i className="fa-solid fa-gauge-high text-xl"></i>
              </div>
              <div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-tighter">Uso Máximo</p>
                <p className="text-lg font-bold text-slate-800">
                  {results ? `${(maxUtil * 100).toFixed(0)}%` : '-'}
                </p>
              </div>
            </div>
          </div>

          <section className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm overflow-hidden min-h-[400px]">
            <div className="flex items-center justify-between mb-2 text-xs font-bold text-slate-500 uppercase tracking-widest">
               <h3>Modelo Estrutural em Tempo Real</h3>
               <span className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div> Ativo</span>
            </div>
            <TrussVisualizer 
              results={results} 
              selectedElementId={selectedElId} 
              onSelectElement={setSelectedElId} 
            />
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-1 bg-slate-900 text-white rounded-xl p-5 shadow-lg flex flex-col">
              <h3 className="text-xs font-bold border-b border-slate-700 pb-2 mb-4 uppercase tracking-widest text-blue-400">Verificação Individual</h3>
              {selectedElement ? (
                <div className="space-y-4 flex-1">
                  <div className="p-3 bg-slate-800/50 rounded-lg">
                    <p className="text-[10px] text-slate-500 uppercase font-bold">Elemento</p>
                    <p className="text-sm font-medium text-slate-300">ID #{selectedElement.id} • {selectedElement.type.replace('_', ' ')}</p>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-[10px] text-slate-500 uppercase font-bold">Esforço (kN)</p>
                      <p className={`text-lg font-bold ${selectedElement.axialForce! > 0 ? 'text-blue-400' : 'text-rose-400'}`}>
                        {selectedElement.axialForce?.toFixed(2)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500 uppercase font-bold">Taxa Uso</p>
                      <p className={`text-lg font-bold ${(selectedElement.utilization || 0) > 1.0 ? 'text-rose-500' : 'text-emerald-400'}`}>
                        {(selectedElement.utilization! * 100).toFixed(0)}%
                      </p>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-700">
                    <p className="text-[10px] text-slate-500 uppercase font-bold mb-1">Índice Esbeltez (λ)</p>
                    <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                      <div 
                        className={`h-full ${selectedElement.slenderness! > (selectedElement.axialForce! > 0 ? 300 : 200) ? 'bg-rose-500' : 'bg-blue-500'}`} 
                        style={{ width: `${Math.min(100, (selectedElement.slenderness! / 300) * 100)}%` }}
                      ></div>
                    </div>
                    <p className="text-[10px] mt-1 text-slate-400">Valor: {selectedElement.slenderness?.toFixed(1)} / Limite: {selectedElement.axialForce! > 0 ? '300' : '200'}</p>
                  </div>

                  {selectedElement.status === 'NOK' && (
                    <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded text-[10px] text-rose-400 font-bold uppercase">
                      Falha: {selectedElement.errorReason}
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-slate-600 opacity-40">
                  <i className="fa-solid fa-hand-pointer text-3xl mb-3"></i>
                  <p className="text-[10px] font-bold uppercase tracking-wider">Selecione uma barra no modelo</p>
                </div>
              )}
            </div>

            <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
               <div className="p-4 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
                 <h3 className="text-xs font-bold text-slate-700 uppercase tracking-widest">Resumo de Tensões</h3>
                 <span className="text-[10px] font-bold text-slate-400 uppercase">Valores em kN</span>
               </div>
               <div className="max-h-[300px] overflow-y-auto scrollbar-thin scrollbar-thumb-slate-200">
                 <table className="w-full text-[11px] text-left">
                   <thead className="bg-slate-50 text-slate-400 uppercase sticky top-0 border-b border-slate-100">
                     <tr>
                       <th className="px-6 py-3">Tipo</th>
                       <th className="px-6 py-3 text-right">Força</th>
                       <th className="px-6 py-3 text-right">U (%)</th>
                       <th className="px-6 py-3 text-center">Verificação</th>
                     </tr>
                   </thead>
                   <tbody className="divide-y divide-slate-50">
                     {results?.elements.map(el => (
                       <tr 
                        key={el.id} 
                        className={`hover:bg-slate-50 cursor-pointer transition-colors ${selectedElId === el.id ? 'bg-blue-50/50' : ''}`}
                        onClick={() => setSelectedElId(el.id)}
                       >
                         <td className="px-6 py-3 font-semibold text-slate-700 capitalize">{el.type.replace('_', ' ').toLowerCase()}</td>
                         <td className={`px-6 py-3 text-right font-bold ${el.axialForce! > 0 ? 'text-blue-600' : 'text-rose-600'}`}>
                           {el.axialForce?.toFixed(1)}
                         </td>
                         <td className="px-6 py-3 text-right font-medium text-slate-500">{(el.utilization! * 100).toFixed(0)}</td>
                         <td className="px-6 py-3 text-center">
                           <span className={`px-2 py-1 rounded text-[9px] font-bold uppercase ${el.status === 'OK' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                             {el.status}
                           </span>
                         </td>
                       </tr>
                     ))}
                   </tbody>
                 </table>
               </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="bg-white border-t border-slate-200 p-8 mt-auto">
        <div className="container mx-auto flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="text-[10px] text-slate-400 uppercase tracking-[0.2em] font-bold">
            © 2024 TrussCalc Pro | Engenharia Estrutural Brasileira
          </div>
          <div className="flex gap-6 grayscale opacity-40">
             <i className="fa-solid fa-industry text-xl"></i>
             <i className="fa-solid fa-hard-hat text-xl"></i>
             <i className="fa-solid fa-microchip text-xl"></i>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default App;
