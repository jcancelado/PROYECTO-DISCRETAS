/* =========================================================================
   BIOGRAFO v2 — MOTOR MATEMÁTICO EXPLÍCITO (TEORÍA DE GRAFOS)
   Todas las reglas del juego dependen directamente de este objeto.
   ========================================================================= */
const MotorMatematico = {
  /**
   * Construye lista de adyacencia Map<id, string[]> a partir de un grafo G = { nodes, edges }
   */
  construirAdyacencia(G) {
    const adj = new Map();
    for (const n of G.nodes) adj.set(n.id, []);
    for (const e of G.edges) {
      if (adj.has(e.u) && adj.has(e.v)) {
        adj.get(e.u).push(e.v);
        adj.get(e.v).push(e.u);
      }
    }
    return adj;
  },

  /**
   * 1. Verifica formalmente si c: V -> {1,2,3} es una coloración propia:
   *    ∀ uv ∈ E, c(u) ≠ c(v) y ∀ v ∈ V, c(v) ≠ 0.
   */
  esColoracionPropia(G, colores) {
    const sinColor = [];
    for (const n of G.nodes) {
      if (!colores[n.id] || colores[n.id] === 0) {
        sinColor.push(n.id);
      }
    }
    const conflictos = [];
    for (const e of G.edges) {
      const cu = colores[e.u] || 0;
      const cv = colores[e.v] || 0;
      if (cu !== 0 && cv !== 0 && cu === cv) {
        conflictos.push([e.u, e.v]);
      }
    }
    return {
      valida: sinColor.length === 0 && conflictos.length === 0,
      conflictos,
      sinColor
    };
  },

  /**
   * 2. BFS sobre el árbol generador base T para calcular la distancia exacta d_T(u, v)
   *    y reconstruir el único camino simple P_uv entre u y v.
   */
  distanciaEnArbol(T, u, v) {
    if (u === v) return { distancia: 0, camino: [u] };
    const adj = this.construirAdyacencia(T);
    if (!adj.has(u) || !adj.has(v)) return { distancia: Infinity, camino: [] };

    const visited = new Set([u]);
    const parent = new Map([[u, null]]);
    const queue = [u];

    while (queue.length > 0) {
      const curr = queue.shift();
      if (curr === v) break;
      for (const nb of (adj.get(curr) || [])) {
        if (!visited.has(nb)) {
          visited.add(nb);
          parent.set(nb, curr);
          queue.push(nb);
        }
      }
    }

    if (!visited.has(v)) return { distancia: Infinity, camino: [] };

    const camino = [];
    let curr = v;
    while (curr !== null) {
      camino.unshift(curr);
      curr = parent.get(curr);
    }
    return { distancia: camino.length - 1, camino };
  },

  /**
   * 3. BFS por paridad de niveles para verificar si G es bipartito (2-coloreable).
   *    Si no lo es, reconstruye el ciclo impar exacto encontrado.
   */
  esBipartito(G) {
    const adj = this.construirAdyacencia(G);
    const color = new Map(); // 1 o 2
    const parent = new Map();
    const depth = new Map();

    for (const n of G.nodes) {
      if (color.has(n.id)) continue;
      color.set(n.id, 1);
      parent.set(n.id, null);
      depth.set(n.id, 0);
      const queue = [n.id];

      while (queue.length > 0) {
        const u = queue.shift();
        const cu = color.get(u);
        for (const v of (adj.get(u) || [])) {
          if (!color.has(v)) {
            color.set(v, cu === 1 ? 2 : 1);
            parent.set(v, u);
            depth.set(v, depth.get(u) + 1);
            queue.push(v);
          } else if (color.get(v) === cu) {
            // Conflicto de paridad: reconstruir el ciclo impar exacto
            const pathU = [];
            const pathV = [];
            let a = u;
            let b = v;
            while (depth.get(a) > depth.get(b)) {
              pathU.push(a);
              a = parent.get(a);
            }
            while (depth.get(b) > depth.get(a)) {
              pathV.push(b);
              b = parent.get(b);
            }
            while (a !== b) {
              pathU.push(a);
              pathV.push(b);
              a = parent.get(a);
              b = parent.get(b);
            }
            pathU.push(a); // Ancestro común más bajo (LCA)
            const cicloNodos = [...pathU, ...pathV.reverse()];
            const cicloAristas = [];
            for (let i = 0; i < cicloNodos.length; i++) {
              cicloAristas.push([cicloNodos[i], cicloNodos[(i + 1) % cicloNodos.length]]);
            }
            return {
              bipartito: false,
              particion: null,
              cicloImpar: { nodos: cicloNodos, aristas: cicloAristas }
            };
          }
        }
      }
    }

    const particion = {};
    for (const [id, c] of color.entries()) particion[id] = c;
    return { bipartito: true, particion, cicloImpar: null };
  },

  /**
   * 4. Evalúa añadir un injerto (arista uv) sobre G usando el árbol base T.
   *    Calcula d_T(u,v), longitud del ciclo fundamental L = d_T(u,v) + 1,
   *    paridad de d_T(u,v) y verifica bipartición en G + uv.
   */
  evaluarInjerto(G, T, u, v) {
    const distInfo = this.distanciaEnArbol(T, u, v);
    const d = distInfo.distancia;
    const longitudCiclo = d + 1;
    const paridadDistancia = d % 2 === 1 ? 'Impar' : 'Par';

    const Gnuevo = {
      nodes: G.nodes,
      edges: [...G.edges, { u, v, isGraft: true }]
    };
    const bipRes = this.esBipartito(Gnuevo);
    const chiNuevo = this.calcularNumeroCromatico(Gnuevo);

    return {
      u,
      v,
      distanciaT: d,
      caminoT: distInfo.camino,
      longitudCiclo,
      paridadDistancia,
      esBipartitoNuevo: bipRes.bipartito,
      cicloImpar: bipRes.cicloImpar,
      chiNuevo
    };
  },

  /**
   * 5. Calcula el número cromático exacto χ(G) mediante
   *    verificación bipartita y backtracking exacto.
   */
  calcularNumeroCromatico(G) {
    if (G.nodes.length === 0) return 0;
    if (G.edges.length === 0) return 1;
    if (this.esBipartito(G).bipartito) return 2;

    // Se prueban los colores en orden de aparición para evitar permutaciones equivalentes.
    const adj = this.construirAdyacencia(G);
    const orden = [...G.nodes]
      .map(n => n.id)
      .sort((a, b) => (adj.get(b).length - adj.get(a).length));

    const puedeKColorear = (k) => {
      const asign = new Map();
      const bt = (idx, maxColor) => {
        if (idx === orden.length) return true;
        const u = orden[idx];
        const usados = new Set();
        for (const nb of adj.get(u)) {
          if (asign.has(nb)) usados.add(asign.get(nb));
        }
        for (let c = 1; c <= Math.min(k, maxColor + 1); c++) {
          if (!usados.has(c)) {
            asign.set(u, c);
            if (bt(idx + 1, Math.max(maxColor, c))) return true;
            asign.delete(u);
          }
        }
        return false;
      };
      return bt(0, 0);
    };

    for (let k = 3; k < orden.length; k++) {
      if (puedeKColorear(k)) return k;
    }
    return orden.length;
  },

  /**
   * 6. Identifica todas las aristas puente de G (aristas cuya eliminación
   *    aumenta el número de componentes conexas).
   */
  encontrarPuentes(G) {
    const puentes = [];
    for (let i = 0; i < G.edges.length; i++) {
      const e = G.edges[i];
      const sinE = {
        nodes: G.nodes,
        edges: G.edges.filter((_, idx) => idx !== i)
      };
      const comp = this.componentesConectadasAlTronco(sinE, e.u);
      if (!comp.conectados.has(e.v)) {
        puentes.push(e);
      }
    }
    return puentes;
  },

  /**
   * 7. BFS desde el tronco para identificar qué vértices siguen conectados
   *    y cuáles quedan desconectados (y se marchitan).
   */
  componentesConectadasAlTronco(G, troncoId) {
    const adj = this.construirAdyacencia(G);
    const conectados = new Set();
    if (adj.has(troncoId)) {
      conectados.add(troncoId);
      const queue = [troncoId];
      while (queue.length > 0) {
        const u = queue.shift();
        for (const v of (adj.get(u) || [])) {
          if (!conectados.has(v)) {
            conectados.add(v);
            queue.push(v);
          }
        }
      }
    }
    const desconectados = new Set();
    for (const n of G.nodes) {
      if (!conectados.has(n.id)) desconectados.add(n.id);
    }
    return { conectados, desconectados };
  }
};

/* =========================================================================
   MOTOR DEL JUEGO Y VISUALIZACIÓN CANVAS (60 FPS)
   ========================================================================= */
(function () {
  'use strict';

  const HORIZON_NY = 0.54;
  const COLOR_HEX = {
    0: '#cbd5e1',
    1: '#2563eb',
    2: '#16a34a',
    3: '#ea580c'
  };

  const PLANT_MODELS = {
    roble: { name: 'Roble Binario' },
    sauce: { name: 'Sauce Profundo' },
    palma: { name: 'Palma Radial' }
  };

  const GAME_MODES = {
    season: { name: 'Temporada crítica', maxTurns: 8, startEnergy: 42, lab: false },
    brisa: { name: 'Brisa Suave', maxTurns: 6, startEnergy: 55, lab: false },
    tormenta: { name: 'Tormenta Corporativa', maxTurns: 8, startEnergy: 45, lab: false },
    lab: { name: 'Laboratorio / Demo Video', maxTurns: 99, startEnergy: 999, lab: true }
  };

  const state = {
    plantKey: 'roble',
    modeKey: 'season',
    turn: 1,
    maxTurns: 6,
    health: 100,
    energy: 55,
    ended: false,

    // Grafo actual G y árbol generador base T
    nodes: [],
    edges: [],       // { u, v, isGraft: boolean }
    baseTreeEdges: [],
    colores: {},     // { nodeId: 0|1|2|3 }
    nextLeafNum: 1,
    nextRootNum: 1,

    // Herramienta activa
    tool: 'color1',  // 'color1' | 'color2' | 'color3' | 'graft' | 'grow' | 'prune'
    graftSourceId: null,
    hoveredNodeId: null,
    hoveredEdgeIdx: -1,
    mousePos: { x: 0, y: 0 },

    // Opciones visuales
    showBridges: true,
    showHints: true,

    // Resultados matemáticos en caché
    analysis: {
      proper: { valida: false, conflictos: [], sinColor: [] },
      bip: { bipartito: true, particion: {}, cicloImpar: null },
      chi: 2,
      puentes: [],
      puenteKeys: new Set()
    },

    // Previsualización de injerto y amenaza de viento
    previewEval: null,
    lastEval: null,
    windTargets: [],
    beforeCultivation: null,

    // Animaciones
    particles: [],
    fallingNodes: [],
    pulseEffects: []
  };

  // DOM
  const canvas = document.getElementById('graphCanvas');
  const ctx = canvas.getContext('2d');
  const stage = document.getElementById('canvasStage');
  const ui = {
    turn: document.getElementById('uiTurn'),
    maxTurns: document.getElementById('uiMaxTurns'),
    plantName: document.getElementById('uiPlantName'),
    modeName: document.getElementById('uiModeName'),
    health: document.getElementById('uiHealth'),
    barHealth: document.getElementById('barHealth'),
    energy: document.getElementById('uiEnergy'),
    barEnergy: document.getElementById('barEnergy'),
    forecastProd: document.getElementById('uiForecastProd'),
    forecastCost: document.getElementById('uiForecastCost'),
    forecastNet: document.getElementById('uiForecastNet'),
    windBadge: document.getElementById('uiWindTargetBadge'),
    mV: document.getElementById('mV'),
    mE: document.getElementById('mE'),
    mCycles: document.getElementById('mCycles'),
    mBridges: document.getElementById('mBridges'),
    mBipartite: document.getElementById('mBipartite'),
    mChi: document.getElementById('mChi'),
    mProper: document.getElementById('mProper'),
    theoremInspector: document.getElementById('theoremInspector'),
    eventLog: document.getElementById('eventLog'),
    modeBanner: document.getElementById('modeBanner'),
    modeBannerText: document.getElementById('modeBannerText'),
    graftTooltip: document.getElementById('graftTooltip'),
    toast: document.getElementById('toast'),
    configModal: document.getElementById('configModal'),
    theoremsModal: document.getElementById('theoremsModal'),
    endModal: document.getElementById('endModal'),
    toolColor3: document.getElementById('toolColor3'),
    btnAutoColor: document.getElementById('btnAutoColor')
  };

  // -----------------------------------------------------------------------
  // UTILIDADES
  // -----------------------------------------------------------------------
  function edgeKey(u, v) {
    return u < v ? `${u}|${v}` : `${v}|${u}`;
  }

  function getNode(id) {
    return state.nodes.find(n => n.id === id) || null;
  }

  function hasEdge(u, v) {
    return state.edges.some(e => (e.u === u && e.v === v) || (e.u === v && e.v === u));
  }

  function showToast(msg) {
    ui.toast.textContent = msg;
    ui.toast.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => ui.toast.classList.remove('show'), 2500);
  }

  function addLog(text, type = '') {
    const div = document.createElement('div');
    div.className = `log-item ${type}`;
    div.innerHTML = `<strong>[T${state.turn}]</strong> ${text}`;
    ui.eventLog.prepend(div);
    while (ui.eventLog.children.length > 6) {
      ui.eventLog.removeChild(ui.eventLog.lastChild);
    }
  }

  function addPulse(nx, ny, color) {
    state.pulseEffects.push({ nx, ny, color, r: 16, alpha: 0.9 });
  }

  // -----------------------------------------------------------------------
  // TOPOLOGÍAS INICIALES (ÁRBOLES T CON |E| = |V| - 1)
  // -----------------------------------------------------------------------
  function buildPlant(plantKey) {
    state.nodes = [];
    state.edges = [];
    state.baseTreeEdges = [];
    state.colores = {};

    const addN = (id, zone, nx, ny) => {
      state.nodes.push({ id, zone, nx, ny });
      state.colores[id] = id === 'T' ? 1 : 0; // Tronco inicia con Fungicida 1 (Azul)
    };
    const addE = (u, v) => {
      state.edges.push({ u, v, isGraft: false });
      state.baseTreeEdges.push({ u, v, isGraft: false });
    };

    addN('T', 'trunk', 0.5, HORIZON_NY);

    if (plantKey === 'roble') {
      // 11 nodos: T + 6 copa + 4 raíces
      addN('H1', 'canopy', 0.34, 0.38);
      addN('H2', 'canopy', 0.66, 0.38);
      addN('H3', 'canopy', 0.21, 0.20);
      addN('H4', 'canopy', 0.42, 0.19);
      addN('H5', 'canopy', 0.58, 0.19);
      addN('H6', 'canopy', 0.79, 0.20);
      addE('T', 'H1'); addE('T', 'H2');
      addE('H1', 'H3'); addE('H1', 'H4');
      addE('H2', 'H5'); addE('H2', 'H6');
      state.nextLeafNum = 7;

      addN('R1', 'root', 0.50, 0.68);
      addN('R2', 'root', 0.33, 0.80);
      addN('R3', 'root', 0.67, 0.80);
      addN('R4', 'root', 0.50, 0.90);
      addE('T', 'R1'); addE('R1', 'R2'); addE('R1', 'R3'); addE('R2', 'R4');
      state.nextRootNum = 5;
    } else if (plantKey === 'sauce') {
      // 12 nodos con ramas largas (mayor diámetro para ciclos de 4 y 6)
      addN('H1', 'canopy', 0.38, 0.42);
      addN('H2', 'canopy', 0.62, 0.42);
      addN('H3', 'canopy', 0.26, 0.29);
      addN('H4', 'canopy', 0.74, 0.29);
      addN('H5', 'canopy', 0.18, 0.14);
      addN('H6', 'canopy', 0.44, 0.16);
      addN('H7', 'canopy', 0.82, 0.14);
      addE('T', 'H1'); addE('T', 'H2');
      addE('H1', 'H3'); addE('H3', 'H5'); addE('H3', 'H6');
      addE('H2', 'H4'); addE('H4', 'H7');
      state.nextLeafNum = 8;

      addN('R1', 'root', 0.50, 0.67);
      addN('R2', 'root', 0.34, 0.77);
      addN('R3', 'root', 0.66, 0.77);
      addN('R4', 'root', 0.24, 0.90);
      addE('T', 'R1'); addE('R1', 'R2'); addE('R1', 'R3'); addE('R2', 'R4');
      state.nextRootNum = 5;
    } else {
      // Palma Radial (11 nodos con muchas hojas colgantes)
      const cPos = [
        ['H1', 0.22, 0.35],
        ['H2', 0.33, 0.20],
        ['H3', 0.50, 0.15],
        ['H4', 0.67, 0.20],
        ['H5', 0.78, 0.35],
        ['H6', 0.50, 0.33]
      ];
      addN('H6', 'canopy', 0.50, 0.34);
      addE('T', 'H6');
      cPos.slice(0, 5).forEach(([id, nx, ny]) => {
        addN(id, 'canopy', nx, ny);
        addE('H6', id);
      });
      state.nextLeafNum = 7;

      addN('R1', 'root', 0.50, 0.69);
      addN('R2', 'root', 0.30, 0.84);
      addN('R3', 'root', 0.50, 0.89);
      addN('R4', 'root', 0.70, 0.84);
      addE('T', 'R1'); addE('R1', 'R2'); addE('R1', 'R3'); addE('R1', 'R4');
      state.nextRootNum = 5;
    }
  }

  // -----------------------------------------------------------------------
  // RECALCULACIÓN MATEMÁTICA EN VIVO
  // -----------------------------------------------------------------------
  function recalculateMath() {
    const G = { nodes: state.nodes, edges: state.edges };
    const proper = MotorMatematico.esColoracionPropia(G, state.colores);
    const bip = MotorMatematico.esBipartito(G);
    const chi = MotorMatematico.calcularNumeroCromatico(G);
    const puentes = MotorMatematico.encontrarPuentes(G);
    const puenteKeys = new Set(puentes.map(e => edgeKey(e.u, e.v)));

    state.analysis = { proper, bip, chi, puentes, puenteKeys };

    // Habilitar Fungicida 3 solo si χ(G) ≥ 3 o en modo Laboratorio
    const isLab = GAME_MODES[state.modeKey].lab;
    const allowC3 = chi >= 3 || isLab;
    ui.toolColor3.disabled = !allowC3;
    if (!allowC3 && state.tool === 'color3') {
      setTool('color1');
    }

    if (state.beforeCultivation && !state.tool.startsWith('color')) setTool('color1');
    updateSidebar();
  }

  const calendar = ['Brisa', 'Doble', 'Sequía', 'Brisa', 'Doble', 'Sequía', 'Sequía', 'Doble'];

  function seasonal() {
    return state.modeKey === 'season';
  }

  function weather() {
    return seasonal() ? calendar[state.turn - 1] : 'Brisa';
  }

  function production() {
    return (state.nodes.length - 1) * (weather() === 'Sequía' ? 1 : 4);
  }

  function pickNextWindTarget() {
    const pool = state.edges.filter(e => !e.isGraft);
    const bridges = pool.filter(e => state.analysis.puenteKeys.has(edgeKey(e.u, e.v)));
    const count = weather() === 'Doble' ? 2 : 1;
    state.windTargets = [];
    while (state.windTargets.length < count && pool.length) {
      const candidates = bridges.length ? bridges : pool;
      const chosen = candidates[Math.floor(Math.random() * candidates.length)];
      state.windTargets.push(chosen);
      pool.splice(pool.indexOf(chosen), 1);
      if (bridges.length) bridges.splice(bridges.indexOf(chosen), 1);
    }
  }

  function saveCultivation() {
    if (!seasonal()) return;
    const {nodes, edges, baseTreeEdges, energy, nextLeafNum, nextRootNum, lastEval} = state;
    state.beforeCultivation = {
      nodes: nodes.slice(), edges: edges.slice(), baseTreeEdges: baseTreeEdges.slice(),
      energy, nextLeafNum, nextRootNum, lastEval
    };
  }

  document.getElementById('undoCultivation').addEventListener('click', () => {
    if (state.ended || !state.beforeCultivation) return;
    Object.assign(state, state.beforeCultivation);
    state.beforeCultivation = null;
    state.colores = Object.fromEntries(state.nodes.map(n => [n.id, state.colores[n.id]]));
    state.pulseEffects = [];
    setTool('color1');
    recalculateMath();
    addLog('Acción de cultivo deshecha. Recuperaste la energía invertida.');
  });

  function updateSeason() {
    const active = seasonal();
    document.getElementById('seasonBar').hidden = !active;
    document.getElementById('seasonGoals').hidden = !active;
    const spent = Boolean(state.beforeCultivation);
    for (const id of ['toolGraft', 'toolGrow', 'toolPrune']) {
      document.getElementById(id).disabled = active && spent;
    }
    if (!active) return;
    document.getElementById('undoCultivation').disabled = !spent;
    document.getElementById('actionsLeft').textContent = spent ? 'Cultivo usado · puedes pintar' : '1 acción de cultivo · pintura libre';
    document.getElementById('timeline').innerHTML = calendar.map((name, i) => {
      const status = i + 1 === state.turn ? 'current' : i + 1 < state.turn ? 'past' : '';
      return `<span class="${status}">${i + 1} · ${name}</span>`;
    }).join('');
    const forecast = {
      Brisa: 'Una rama amenazada.',
      Doble: 'Dos ramas amenazadas. Un ciclo puede salvar ambas.',
      Sequía: 'Una rama amenazada. Cada tejido produce solo 1 de energía.'
    };
    document.getElementById('weatherText').textContent = forecast[weather()];
    const goals = [
      [state.nodes.length >= 8, state.nodes.length + ' vértices · mínimo 8'],
      [state.analysis.puentes.length <= 2, state.analysis.puentes.length + ' puentes · máximo 2'],
      [state.analysis.proper.valida, 'Defensa propia']
    ];
    document.getElementById('goalList').innerHTML = goals.map(([met, label]) =>
      `<li class="${met ? 'met' : ''}">${met ? '✓' : '○'} ${label}</li>`
    ).join('');
  }

  function updateSidebar() {
    updateSeason();
    const isLab = GAME_MODES[state.modeKey].lab;
    ui.turn.textContent = state.turn;
    ui.maxTurns.textContent = isLab ? '∞' : state.maxTurns;
    ui.plantName.textContent = PLANT_MODELS[state.plantKey].name;
    ui.modeName.textContent = GAME_MODES[state.modeKey].name;

    ui.health.textContent = `${Math.max(0, state.health)} / 100`;
    ui.barHealth.style.width = `${Math.max(0, Math.min(100, state.health))}%`;

    ui.energy.textContent = isLab ? '∞ (Lab)' : `${state.energy}⚡`;
    ui.barEnergy.style.width = isLab ? '100%' : `${Math.max(0, Math.min(100, (state.energy / 80) * 100))}%`;

    // Pronóstico de energía del próximo turno
    const prod = production();
    const synthCost = state.analysis.chi <= 2 ? 10 : 28;
    const net = prod - synthCost;
    ui.forecastProd.textContent = `+${prod}⚡ prod.`;
    ui.forecastCost.textContent = `-${synthCost}⚡ síntesis (${state.analysis.chi <= 2 ? 'χ≤2' : 'χ≥3 ⚠'})`;
    ui.forecastNet.textContent = `Neto: ${net >= 0 ? '+' : ''}${net}⚡`;
    ui.forecastNet.style.color = net >= 0 ? '#15803d' : '#dc2626';

    // Objetivo del viento
    const targets = state.windTargets.map(({u,v}) => {
      const exposed = state.analysis.puenteKeys.has(edgeKey(u,v));
      return `${u}–${v} ${exposed ? 'en riesgo' : 'a salvo'}`;
    });
    const exposed = state.windTargets.some(e => state.analysis.puenteKeys.has(edgeKey(e.u,e.v)));
    ui.windBadge.textContent = targets.join(' · ') || 'Sin viento';
    ui.windBadge.className = exposed ? 'badge warn' : 'badge ok';

    // Métricas formales
    const V = state.nodes.length;
    const E = state.edges.length;
    const cycles = Math.max(0, E - V + 1);
    ui.mV.textContent = V;
    ui.mE.textContent = E;
    ui.mCycles.textContent = cycles;
    ui.mBridges.textContent = state.analysis.puentes.length;

    if (state.analysis.bip.bipartito) {
      ui.mBipartite.textContent = 'SÍ (2-coloreable)';
      ui.mBipartite.className = 'badge ok';
    } else {
      const len = state.analysis.bip.cicloImpar ? state.analysis.bip.cicloImpar.nodos.length : 3;
      ui.mBipartite.textContent = `NO (Ciclo impar L=${len})`;
      ui.mBipartite.className = 'badge bad';
    }

    ui.mChi.textContent = `χ(G) = ${state.analysis.chi}`;
    ui.mChi.className = `badge ${state.analysis.chi <= 2 ? 'ok' : 'bad'}`;

    const pr = state.analysis.proper;
    if (pr.valida) {
      ui.mProper.textContent = 'VÁLIDA ✓';
      ui.mProper.className = 'badge ok';
    } else {
      const parts = [];
      if (pr.conflictos.length > 0) parts.push(`${pr.conflictos.length} conf.`);
      if (pr.sinColor.length > 0) parts.push(`${pr.sinColor.length} sin color`);
      ui.mProper.textContent = `INVÁLIDA (${parts.join(' / ')})`;
      ui.mProper.className = 'badge bad';
    }

    renderTheoremInspector();
  }

  function renderTheoremInspector() {
    const ev = state.previewEval || state.lastEval;
    if (!ev) {
      ui.theoremInspector.innerHTML =
        'Selecciona <strong>🔗 Injertar (G+uv)</strong> y elige dos nodos <em>u, v</em> para evaluar <span class="t-mono">d_T(u,v)</span>, el ciclo fundamental <span class="t-mono">L = d + 1</span> y si conserva <span class="t-mono">χ(G) = 2</span>.';
      return;
    }
    const statusHtml = ev.esBipartitoNuevo
      ? `<span class="badge ok">Grafo bipartito · χ = ${ev.chiNuevo} ✓</span>`
      : `<span class="badge bad">Grafo no bipartito · χ = ${ev.chiNuevo} ⚠</span>`;

    ui.theoremInspector.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
        <strong>Injerto (${ev.u}, ${ev.v})</strong>
        ${statusHtml}
      </div>
      <div>Distancia en T: <span class="t-mono">d_T(${ev.u},${ev.v}) = ${ev.distanciaT} (${ev.paridadDistancia})</span></div>
      <div>Ciclo fundamental: <span class="t-mono">L = ${ev.distanciaT} + 1 = ${ev.longitudCiclo} (${ev.longitudCiclo % 2 === 0 ? 'Par' : 'Impar'})</span></div>
      <div style="font-size:0.7rem;color:var(--text-soft);margin-top:2px;">Camino P_uv: ${ev.caminoT.join(' — ')}</div>
    `;
  }

  // -----------------------------------------------------------------------
  // HERRAMIENTAS Y ACCIONES DEL JUGADOR
  // -----------------------------------------------------------------------
  function setTool(toolName) {
    state.tool = toolName;
    state.graftSourceId = null;
    state.previewEval = null;
    ui.graftTooltip.classList.remove('visible');

    document.querySelectorAll('.tool-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.tool === toolName);
    });

    if (toolName === 'graft') {
      ui.modeBannerText.textContent = '🔗 Modo Injerto: haz clic en el nodo origen u y luego en un nodo destino v no adyacente.';
      ui.modeBanner.classList.add('visible');
    } else if (toolName === 'grow') {
      ui.modeBannerText.textContent = '🌱 Paso Inductivo: haz clic en cualquier nodo para brotar una nueva hoja/raíz de grado 1.';
      ui.modeBanner.classList.add('visible');
    } else if (toolName === 'prune') {
      ui.modeBannerText.textContent = '✂️ Podar Injerto: haz clic sobre una arista punteada (injerto) para eliminarla.';
      ui.modeBanner.classList.add('visible');
    } else {
      ui.modeBanner.classList.remove('visible');
    }
    renderTheoremInspector();
  }

  function paintNode(nodeId, colorVal) {
    state.colores[nodeId] = colorVal;
    const n = getNode(nodeId);
    if (n) addPulse(n.nx, n.ny, COLOR_HEX[colorVal]);
    recalculateMath();
  }

  function addGraft(u, v) {
    const isLab = GAME_MODES[state.modeKey].lab;
    if (u === v) return;
    if (hasEdge(u, v)) {
      showToast(`Ya existe una arista entre ${u} y ${v}.`);
      return;
    }
    if (!isLab && state.energy < 12) {
      showToast('Necesitas 12⚡ energía para crear un injerto.');
      return;
    }

    const G = { nodes: state.nodes, edges: state.edges };
    const T = { nodes: state.nodes, edges: state.baseTreeEdges };
    const ev = MotorMatematico.evaluarInjerto(G, T, u, v);

    saveCultivation();
    if (!isLab) state.energy -= 12;
    state.edges.push({ u, v, isGraft: true });
    state.lastEval = ev;
    ui.modeBannerText.textContent = "Elige dos vértices no adyacentes para hacer otro injerto.";
    state.graftSourceId = null;
    state.previewEval = null;
    ui.graftTooltip.classList.remove('visible');

    const n1 = getNode(u);
    const n2 = getNode(v);
    if (n1 && n2) {
      addPulse((n1.nx + n2.nx) / 2, (n1.ny + n2.ny) / 2, ev.esBipartitoNuevo ? '#16a34a' : '#ea580c');
    }

    if (ev.esBipartitoNuevo) {
      addLog(`🔗 Injerto (${u},${v}) exitoso: d_T=${ev.distanciaT} (impar) → ciclo par L=${ev.longitudCiclo}. Mantiene χ(G)=2.`, 'ok');
    } else {
      const consejo = ev.chiNuevo > 3
        ? 'Poda injertos para poder usar los tres fungicidas disponibles.'
        : 'Usa el tercer fungicida o poda el injerto que causa el conflicto.';
      addLog(`Injerto (${u}, ${v}). Ciclo fundamental de longitud ${ev.longitudCiclo}. χ(G) = ${ev.chiNuevo}. ${consejo}`, 'warn');
    }

    recalculateMath();
  }

  function growLeafFrom(parentId) {
    const isLab = GAME_MODES[state.modeKey].lab;
    if (!isLab && state.energy < 10) {
      showToast('Necesitas 10⚡ energía para brotar una nueva hoja/raíz.');
      return;
    }
    if (state.nodes.length >= 22) {
      showToast('Tamaño máximo del grafo alcanzado (22 vértices).');
      return;
    }
    const parent = getNode(parentId);
    if (!parent) return;

    const zone = parent.zone === 'root' ? 'root' : 'canopy';
    // Encontrar posición libre cercana
    let best = { nx: parent.nx, ny: parent.ny - 0.1 };
    let bestScore = -1;
    for (let i = 0; i < 24; i++) {
      const ang = zone === 'canopy'
        ? (-Math.PI * 0.92 + Math.random() * Math.PI * 0.84)
        : (Math.PI * 0.12 + Math.random() * Math.PI * 0.76);
      const dist = 0.11 + Math.random() * 0.04;
      const nx = Math.min(0.92, Math.max(0.08, parent.nx + Math.cos(ang) * dist * 1.2));
      const ny = zone === 'canopy'
        ? Math.min(HORIZON_NY - 0.09, Math.max(0.09, parent.ny + Math.sin(ang) * dist))
        : Math.min(0.92, Math.max(HORIZON_NY + 0.09, parent.ny + Math.sin(ang) * dist));
      let minD = Infinity;
      for (const other of state.nodes) {
        const d = Math.hypot(other.nx - nx, other.ny - ny);
        if (d < minD) minD = d;
      }
      if (minD > bestScore) {
        bestScore = minD;
        best = { nx, ny };
      }
    }

    saveCultivation();
    if (!isLab) state.energy -= 10;
    const newId = zone === 'canopy' ? `H${state.nextLeafNum++}` : `R${state.nextRootNum++}`;
    state.nodes.push({ id: newId, zone, nx: best.nx, ny: best.ny });
    state.colores[newId] = 0; // Sin color para aplicar el paso inductivo
    state.edges.push({ u: parentId, v: newId, isGraft: false });
    state.baseTreeEdges.push({ u: parentId, v: newId, isGraft: false });

    addPulse(best.nx, best.ny, '#16a34a');
    addLog(`🌱 Paso Inductivo: brotó ${newId} (deg=1) desde ${parentId}. Asígnale el color opuesto a su único vecino.`, '');
    recalculateMath();
  }

  function pruneGraftAt(edgeIdx) {
    const isLab = GAME_MODES[state.modeKey].lab;
    const e = state.edges[edgeIdx];
    if (!e || !e.isGraft) {
      showToast('Solo puedes podar aristas de injerto (líneas punteadas).');
      return;
    }
    if (!isLab && state.energy < 8) {
      showToast('Necesitas 8⚡ energía para podar un injerto.');
      return;
    }
    saveCultivation();
    if (!isLab) state.energy -= 8;
    state.edges.splice(edgeIdx, 1);
    state.lastEval = null;
    addLog(`✂️ Injerto (${e.u},${e.v}) podado. Recalculando bipartición y χ(G)...`, '');
    recalculateMath();
  }

  // -----------------------------------------------------------------------
  // EJECUCIÓN DE TURNO (ATAQUE AMBIENTAL)
  // -----------------------------------------------------------------------
  function executeTurn() {
    if (state.ended) return;
    const isLab = GAME_MODES[state.modeKey].lab;

    state.beforeCultivation = null;
    state.lastEval = null;
    setTool("color1");
    // PASO 1: Validación de Coloración Propia
    const pr = state.analysis.proper;
    let dmgFungi = 0;
    if (!pr.valida) {
      const issues = pr.conflictos.length + pr.sinColor.length;
      dmgFungi = issues * 15;
      if (!isLab) state.health = Math.max(0, state.health - dmgFungi);
      addLog(
        `🍄 Hongo Corporativo: ${pr.conflictos.length} conflicto(s) monocromático(s) y ${pr.sinColor.length} nodo(s) sin defensa → -${dmgFungi}❤️ Salud.`,
        'bad'
      );
    } else {
      addLog('🛡️ Coloración propia VÁLIDA (∀uv∈E, c(u)≠c(v)): el hongo fue bloqueado (0 daño).', 'ok');
    }

    // PASO 2: Síntesis química según χ(G) + producción
    const prod = production();
    const synthCost = state.analysis.chi <= 2 ? 10 : 28;
    if (!isLab) {
      state.energy = state.energy + prod - synthCost;
    }
    if (state.analysis.chi >= 3) {
      addLog(`⚗️ Penalización χ(G)=${state.analysis.chi}: sintetizar 3er fungicida costó -28⚡ (producción +${prod}⚡).`, 'warn');
    }

    // PASO 3: Ráfaga de viento sobre la arista objetivo
    spawnWindParticles();
    for (const {u, v} of state.windTargets) {
      // El primer corte puede llevarse también la segunda rama.
      if (!hasEdge(u, v)) continue;
      const key = edgeKey(u, v);
      const isBridge = state.analysis.puenteKeys.has(key);

      if (isBridge) {
        // Se rompe el puente: eliminar arista y verificar conectividad al tronco T
        state.edges = state.edges.filter(e => edgeKey(e.u, e.v) !== key);
        state.baseTreeEdges = state.baseTreeEdges.filter(e => edgeKey(e.u, e.v) !== key);

        const comp = MotorMatematico.componentesConectadasAlTronco(
          { nodes: state.nodes, edges: state.edges },
          'T'
        );
        const lostIds = Array.from(comp.desconectados);
        if (lostIds.length > 0) {
          for (const id of lostIds) {
            const n = getNode(id);
            if (n) {
              const p = normToCanvas(n.nx, n.ny);
              state.fallingNodes.push({
                x: p.x, y: p.y,
                vx: 35 + Math.random() * 45,
                vy: -15 + Math.random() * 30,
                color: COLOR_HEX[state.colores[id] || 0],
                id, alpha: 1
              });
            }
            delete state.colores[id];
          }
          const lostSet = comp.desconectados;
          state.nodes = state.nodes.filter(n => !lostSet.has(n.id));
          state.edges = state.edges.filter(e => !lostSet.has(e.u) && !lostSet.has(e.v));
          state.baseTreeEdges = state.baseTreeEdges.filter(e => !lostSet.has(e.u) && !lostSet.has(e.v));

          const dmgWind = lostIds.length * 12;
          if (!isLab) state.health = Math.max(0, state.health - dmgWind);
          addLog(`🌪️ ¡Puente (${u},${v}) roto por el viento! Se desconectaron ${lostIds.join(', ')} (-${dmgWind}❤️).`, 'bad');
        }
      } else {
        addLog(`🌪️ ¡Rama (${u},${v}) protegida por ciclo! El viento no desconectó ningún nodo (0 daño).`, 'ok');
      }
    }

    // Avanzar turno y verificar fin de partida
    recalculateMath();

    if (!isLab) {
      if (state.health <= 0) {
        finishGame(false, 'La salud de la planta llegó a 0 debido a hongos en conflictos de coloración o pérdida de ramas puente.');
        return;
      }
      if (state.energy < 0) {
        finishGame(false, 'La planta se quedó sin energía metabólica. Mantener χ(G) ≥ 3 dispara el costo de síntesis química.');
        return;
      }
      if (state.turn >= state.maxTurns) {
        if (seasonal()) {
          const missing = [];
          if (state.nodes.length < 8) missing.push('quedaron menos de 8 vértices');
          if (state.analysis.puentes.length > 2) missing.push('quedaron más de 2 puentes');
          if (!state.analysis.proper.valida) missing.push('la defensa está incompleta o en conflicto');
          finishGame(!missing.length, missing.length
            ? 'Terminaste la temporada, pero ' + missing.join(' y ') + '.'
            : 'Resististe las ocho jornadas con una defensa propia y una red de ramas protegida.');
          return;
        }
        const bonus = state.analysis.chi <= 2 && state.analysis.proper.valida
          ? ' ¡Excelente! Terminaste con χ(G) = 2 (bipartito óptimo) y coloración propia válida.'
          : ' Sobreviviste el reto, aunque puedes optimizar la estructura manteniendo χ(G) = 2.';
        finishGame(true, `Superaste los ${state.maxTurns} turnos de tormenta y patógenos.${bonus}`);
        return;
      }
    }

    state.turn++;
    pickNextWindTarget();
    updateSidebar();
  }

  function finishGame(victory, msg) {
    state.ended = true;
    document.getElementById('endEmoji').textContent = victory ? '🏆' : '🥀';
    document.getElementById('endTitle').textContent = victory ? '¡La planta sobrevivió!' : 'Objetivo pendiente';
    document.getElementById('endMessage').textContent = msg;
    document.getElementById('endChi').textContent = state.analysis.chi;
    document.getElementById('endCycles').textContent = Math.max(0, state.edges.length - state.nodes.length + 1);
    document.getElementById('endHealth').textContent = `${state.health}%`;
    ui.endModal.classList.remove('hidden');
  }

  // -----------------------------------------------------------------------
  // RENDERIZADO CANVAS (60 FPS, HIDPI Y RESPONSIVO)
  // -----------------------------------------------------------------------
  function resizeCanvas() {
    const rect = stage.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function normToCanvas(nx, ny) {
    return { x: nx * canvas.clientWidth, y: ny * canvas.clientHeight };
  }

  function getBezierControlPoint(p1, p2) {
    const mx = (p1.x + p2.x) * 0.5;
    const my = (p1.y + p2.y) * 0.5;
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const len = Math.hypot(dx, dy) || 1;
    // Curvar ligeramente hacia afuera
    const offset = Math.min(55, len * 0.24);
    return { x: mx - (dy / len) * offset, y: my + (dx / len) * offset };
  }

  function spawnWindParticles() {
    const h = canvas.clientHeight;
    for (let i = 0; i < 24; i++) {
      state.particles.push({
        x: -Math.random() * 120,
        y: Math.random() * (h * HORIZON_NY),
        vx: 300 + Math.random() * 180,
        vy: (Math.random() - 0.5) * 20,
        len: 28 + Math.random() * 40,
        life: 1.4
      });
    }
  }

  function render(timeMs) {
    const t = timeMs * 0.001;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const horizonY = h * HORIZON_NY;

    ctx.clearRect(0, 0, w, h);

    // 1) Fondo cielo celeste muy tenue arriba + subsuelo arena/sepia suave abajo
    ctx.fillStyle = '#f5f3e6';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#e7dfca';
    ctx.fillRect(0, horizonY, w, h-horizonY);
    ctx.fillStyle = '#c8c9b5';
    for (let x=14; x<w; x+=24) {
      for (let y=12; y<h; y+=24) ctx.fillRect(x,y,1,1);
    }
    // Línea de tierra
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    ctx.lineTo(w, horizonY);
    ctx.stroke();

    // Etiquetas de zona
    ctx.fillStyle = '#64735e';
    ctx.font = '700 10.5px Inter, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('COPA', w - 14, horizonY - 8);
    ctx.fillText('RAÍCES', w - 14, horizonY + 16);

    // Conjuntos de resaltado
    const conflictKeys = new Set(state.analysis.proper.conflictos.map(([a, b]) => edgeKey(a, b)));
    const oddCycleKeys = new Set();
    if (state.analysis.bip.cicloImpar) {
      for (const [a, b] of state.analysis.bip.cicloImpar.aristas) {
        oddCycleKeys.add(edgeKey(a, b));
      }
    }
    const previewPathKeys = new Set();
    if (state.showHints && state.previewEval && state.previewEval.caminoT.length > 1) {
      const p = state.previewEval.caminoT;
      for (let i = 0; i < p.length - 1; i++) {
        previewPathKeys.add(edgeKey(p[i], p[i + 1]));
      }
    }
    const windKeys = new Set(state.windTargets.map(e => edgeKey(e.u, e.v)));

    // 2) Dibujar Aristas
    state.edges.forEach((e, idx) => {
      const n1 = getNode(e.u);
      const n2 = getNode(e.v);
      if (!n1 || !n2) return;
      const p1 = normToCanvas(n1.nx, n1.ny);
      const p2 = normToCanvas(n2.nx, n2.ny);
      const key = edgeKey(e.u, e.v);

      const isConflict = conflictKeys.has(key);
      const isOddCycle = oddCycleKeys.has(key);
      const isBridge = state.analysis.puenteKeys.has(key);
      const isPreviewPath = previewPathKeys.has(key);
      const isWindTarget = windKeys.has(key);
      const isHoverPrune = state.tool === 'prune' && e.isGraft && idx === state.hoveredEdgeIdx;

      ctx.save();
      ctx.lineCap = 'round';

      if (e.isGraft) {
        const cp = getBezierControlPoint(p1, p2);
        ctx.setLineDash([7, 6]);
        ctx.lineWidth = isHoverPrune ? 4.5 : 3;
        ctx.strokeStyle = isHoverPrune
          ? '#dc2626'
          : (isOddCycle ? '#ea580c' : '#16a34a');
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.quadraticCurveTo(cp.x, cp.y, p2.x, p2.y);
        ctx.stroke();
      } else {
        ctx.lineWidth = isPreviewPath ? 5 : (isWindTarget ? 4.5 : 3);
        if (isConflict) {
          ctx.strokeStyle = '#dc2626';
          ctx.lineWidth = 4.5 + Math.sin(t * 9) * 1.2;
        } else if (isPreviewPath) {
          ctx.strokeStyle = '#0284c7';
        } else if (isOddCycle) {
          ctx.strokeStyle = '#ea580c';
          ctx.lineWidth = 4;
        } else {
          ctx.strokeStyle = '#334155';
        }
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }

      // Indicador de puente vulnerable o objetivo del viento
      const mx = e.isGraft ? (p1.x + p2.x + 2 * getBezierControlPoint(p1, p2).x) / 4 : (p1.x + p2.x) * 0.5;
      const my = e.isGraft ? (p1.y + p2.y + 2 * getBezierControlPoint(p1, p2).y) / 4 : (p1.y + p2.y) * 0.5;

      if (isConflict) {
        ctx.setLineDash([]);
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.arc(mx, my, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 11px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('!', mx, my + 0.5);
      } else if (isWindTarget) {
        const pulse = 11 + Math.sin(t * 7) * 2.5;
        ctx.setLineDash([]);
        ctx.strokeStyle = isBridge ? '#d97706' : '#16a34a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(mx, my, pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = isBridge ? '#fffbeb' : '#f0fdf4';
        ctx.beginPath();
        ctx.arc(mx, my, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = isBridge ? '#b45309' : '#15803d';
        ctx.font = '700 10px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🎯', mx, my + 0.5);
      } else if (state.showBridges && isBridge && !e.isGraft) {
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(mx, my, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      ctx.restore();
    });

    // 3) Línea guía en modo Injerto
    if (state.tool === 'graft' && state.graftSourceId) {
      const src = getNode(state.graftSourceId);
      if (src) {
        const p1 = normToCanvas(src.nx, src.ny);
        const p2 = state.hoveredNodeId && state.hoveredNodeId !== state.graftSourceId
          ? normToCanvas(getNode(state.hoveredNodeId).nx, getNode(state.hoveredNodeId).ny)
          : state.mousePos;
        const cp = getBezierControlPoint(p1, p2);
        ctx.save();
        ctx.setLineDash([6, 5]);
        ctx.lineWidth = 3;
        ctx.strokeStyle = state.previewEval
          ? (state.previewEval.esBipartitoNuevo ? '#16a34a' : '#dc2626')
          : '#0284c7';
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.quadraticCurveTo(cp.x, cp.y, p2.x, p2.y);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 4) Pulsos visuales
    for (let i = state.pulseEffects.length - 1; i >= 0; i--) {
      const pe = state.pulseEffects[i];
      const p = normToCanvas(pe.nx, pe.ny);
      ctx.save();
      ctx.globalAlpha = Math.max(0, pe.alpha);
      ctx.strokeStyle = pe.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, pe.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      pe.r += 1.2;
      pe.alpha -= 0.035;
      if (pe.alpha <= 0) state.pulseEffects.splice(i, 1);
    }

    // 5) Dibujar Vértices (Nodos)
    for (const n of state.nodes) {
      const p = normToCanvas(n.nx, n.ny);
      const cVal = state.colores[n.id] || 0;
      const isTrunk = n.id === 'T';
      const r = isTrunk ? 22 : 17;
      const isHover = n.id === state.hoveredNodeId;
      const isGraftSrc = n.id === state.graftSourceId;

      ctx.save();
      if (isHover || isGraftSrc) {
        ctx.strokeStyle = isGraftSrc ? '#0284c7' : '#0f172a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r + 5, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Lámina botánica: el identificador y su zona de clic quedan en el centro.
      if (n.zone === 'canopy') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(n.nx < 0.5 ? -0.68 : 0.68);
        ctx.beginPath();
        ctx.moveTo(0,-9);
        ctx.quadraticCurveTo(-13,-26,0,-39);
        ctx.quadraticCurveTo(11,-22,0,-9);
        ctx.fillStyle='#bccba3';
        ctx.fill();
        ctx.strokeStyle='#60775b';
        ctx.lineWidth=1;
        ctx.stroke();
        ctx.beginPath();ctx.moveTo(0,-10);ctx.lineTo(0,-35);ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = COLOR_HEX[cVal];
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();

      if (cVal === 0) {
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 2;
      } else {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Etiqueta ID
      ctx.fillStyle = cVal === 0 ? '#334155' : '#ffffff';
      ctx.font = `800 ${isTrunk ? 12.5 : 11}px ui-monospace, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(n.id, p.x, p.y + 0.5);
      ctx.restore();
    }

    // 6) Nodos desconectados cayendo
    for (let i = state.fallingNodes.length - 1; i >= 0; i--) {
      const fn = state.fallingNodes[i];
      ctx.save();
      ctx.globalAlpha = Math.max(0, fn.alpha);
      ctx.fillStyle = fn.color;
      ctx.beginPath();
      ctx.arc(fn.x, fn.y, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 10px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(fn.id, fn.x, fn.y);
      ctx.restore();
      fn.x += fn.vx * 0.016;
      fn.y += fn.vy * 0.016;
      fn.vy += 6;
      fn.alpha -= 0.02;
      if (fn.alpha <= 0) state.fallingNodes.splice(i, 1);
    }

    // 7) Partículas de viento
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(0.65, pt.life));
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
      ctx.lineTo(pt.x + pt.len, pt.y + pt.vy * 0.04);
      ctx.stroke();
      ctx.restore();
      pt.x += pt.vx * 0.016;
      pt.y += pt.vy * 0.016;
      pt.life -= 0.022;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }

    requestAnimationFrame(render);
  }

  // -----------------------------------------------------------------------
  // INTERACCIÓN CON CANVAS (HOVER Y CLIC)
  // -----------------------------------------------------------------------
  function findNodeAt(x, y) {
    for (let i = state.nodes.length - 1; i >= 0; i--) {
      const n = state.nodes[i];
      const p = normToCanvas(n.nx, n.ny);
      const hitR = n.id === 'T' ? 27 : 22;
      if (Math.hypot(x - p.x, y - p.y) <= hitR) return n;
    }
    return null;
  }

  function findGraftEdgeAt(x, y) {
    for (let i = 0; i < state.edges.length; i++) {
      const e = state.edges[i];
      if (!e.isGraft) continue;
      const n1 = getNode(e.u);
      const n2 = getNode(e.v);
      if (!n1 || !n2) continue;
      const p1 = normToCanvas(n1.nx, n1.ny);
      const p2 = normToCanvas(n2.nx, n2.ny);
      const cp = getBezierControlPoint(p1, p2);
      // Muestrear 16 puntos sobre la curva Bézier
      for (let s = 0; s <= 16; s++) {
        const u = s / 16;
        const bx = (1 - u) * (1 - u) * p1.x + 2 * (1 - u) * u * cp.x + u * u * p2.x;
        const by = (1 - u) * (1 - u) * p1.y + 2 * (1 - u) * u * cp.y + u * u * p2.y;
        if (Math.hypot(x - bx, y - by) <= 12) return i;
      }
    }
    return -1;
  }

  canvas.addEventListener('mousemove', (ev) => {
    const rect = canvas.getBoundingClientRect();
    const x = ev.clientX - rect.left;
    const y = ev.clientY - rect.top;
    state.mousePos = { x, y };

    const hitNode = findNodeAt(x, y);
    state.hoveredNodeId = hitNode ? hitNode.id : null;
    state.hoveredEdgeIdx = state.tool === 'prune' ? findGraftEdgeAt(x, y) : -1;

    // Previsualización matemática en modo Injerto
    if (state.tool === 'graft' && state.graftSourceId && hitNode && hitNode.id !== state.graftSourceId && !hasEdge(state.graftSourceId, hitNode.id)) {
      const G = { nodes: state.nodes, edges: state.edges };
      const T = { nodes: state.nodes, edges: state.baseTreeEdges };
      const evalRes = MotorMatematico.evaluarInjerto(G, T, state.graftSourceId, hitNode.id);
      state.previewEval = evalRes;
      renderTheoremInspector();

      if (state.showHints) {
        ui.graftTooltip.innerHTML = `
          <div class="tt-head">
            <span>Injerto (${evalRes.u}, ${evalRes.v})</span>
            <span class="tt-mono">L = ${evalRes.longitudCiclo}</span>
          </div>
          <div class="tt-mono">d_T(${evalRes.u},${evalRes.v}) = ${evalRes.distanciaT} (${evalRes.paridadDistancia})</div>
          <div class="tt-mono">Ciclo fundamental = ${evalRes.distanciaT} + 1</div>
          <span class="tt-badge ${evalRes.esBipartitoNuevo ? 'ok' : 'bad'}">
            ${evalRes.esBipartitoNuevo ? 'χ = 2 (Bipartito ✓)' : `χ = ${evalRes.chiNuevo} (grafo no bipartito)`}
          </span>
        `;
        ui.graftTooltip.style.left = `${Math.min(canvas.clientWidth - 230, x + 16)}px`;
        ui.graftTooltip.style.top = `${Math.max(12, y - 30)}px`;
        ui.graftTooltip.classList.add('visible');
      }
    } else {
      if (state.previewEval) {
        state.previewEval = null;
        renderTheoremInspector();
      }
      ui.graftTooltip.classList.remove('visible');
    }
  });

  canvas.addEventListener('click', (ev) => {
    if (state.ended) return;
    const rect = canvas.getBoundingClientRect();
    const x = ev.clientX - rect.left;
    const y = ev.clientY - rect.top;

    if (seasonal() && state.beforeCultivation && !state.tool.startsWith('color')) {
      showToast('Ya usaste tu acción. Puedes deshacerla o seguir pintando.');
      return;
    }
    if (state.tool === 'prune') {
      const idx = findGraftEdgeAt(x, y);
      if (idx !== -1) pruneGraftAt(idx);
      return;
    }

    const hit = findNodeAt(x, y);
    if (!hit) return;

    if (state.tool === 'color1') paintNode(hit.id, 1);
    else if (state.tool === 'color2') paintNode(hit.id, 2);
    else if (state.tool === 'color3') paintNode(hit.id, 3);
    else if (state.tool === 'grow') growLeafFrom(hit.id);
    else if (state.tool === 'graft') {
      if (!state.graftSourceId) {
        state.graftSourceId = hit.id;
        ui.modeBannerText.textContent = `🔗 Origen seleccionado: ${hit.id}. Haz clic en otro nodo v no adyacente.`;
      } else if (state.graftSourceId === hit.id) {
        state.graftSourceId = null;
        ui.modeBannerText.textContent = '🔗 Modo Injerto: haz clic en el nodo origen u y luego en un nodo destino v no adyacente.';
      } else {
        addGraft(state.graftSourceId, hit.id);
      }
    }
  });

  // -----------------------------------------------------------------------
  // INICIO DE PARTIDA Y EVENTOS DE BOTONES
  // -----------------------------------------------------------------------
  function startGame() {
    const modeCfg = GAME_MODES[state.modeKey];
    state.beforeCultivation = null;
    state.windTargets = [];
    state.turn = 1;
    state.maxTurns = modeCfg.maxTurns;
    state.health = 100;
    state.energy = modeCfg.startEnergy;
    state.ended = false;
    state.lastEval = null;
    state.previewEval = null;
    state.particles = [];
    state.fallingNodes = [];
    state.pulseEffects = [];

    ui.btnAutoColor.style.display = modeCfg.lab ? 'inline-flex' : 'none';
    buildPlant(state.plantKey);
    setTool('color1');
    recalculateMath();
    pickNextWindTarget();
    updateSidebar();

    ui.eventLog.innerHTML = '';
    addLog(`🌱 ${PLANT_MODELS[state.plantKey].name} iniciado como árbol T (|V|=${state.nodes.length}, |E|=${state.edges.length}, χ=2). ¡Completa la 2-coloración y protege los puentes!`, 'ok');

    ui.configModal.classList.add('hidden');
    resizeCanvas();
    ui.endModal.classList.add('hidden');
  }

  // Opciones del modal de configuración
  function bindOptionCards(containerId, onPick) {
    const el = document.getElementById(containerId);
    el.querySelectorAll('.opt-card').forEach(btn => {
      btn.addEventListener('click', () => {
        el.querySelectorAll('.opt-card').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        onPick(btn.dataset.val);
      });
    });
  }
  bindOptionCards('optPlant', v => { state.plantKey = v; });
  bindOptionCards('optMode', v => {
    state.modeKey = v;
    document.getElementById('seasonIntro').hidden = !seasonal();
  });

  document.getElementById('btnStartGame').addEventListener('click', startGame);
  document.getElementById('btnOpenConfig').addEventListener('click', () => ui.configModal.classList.remove('hidden'));
  document.getElementById('btnPlayAgain').addEventListener('click', () => {
    ui.endModal.classList.add('hidden');
    ui.configModal.classList.remove('hidden');
  });

  document.getElementById('btnShowTheorems').addEventListener('click', () => ui.theoremsModal.classList.remove('hidden'));
  document.getElementById('btnCloseTheorems').addEventListener('click', () => ui.theoremsModal.classList.add('hidden'));

  // Auto-colorear BFS (solo modo Laboratorio)
  ui.btnAutoColor.addEventListener('click', () => {
    const G = { nodes: state.nodes, edges: state.edges };
    const bip = MotorMatematico.esBipartito(G);
    if (bip.bipartito) {
      state.colores = { ...bip.particion };
      addLog('Coloración propia por BFS aplicada.', 'ok');
      recalculateMath();
    } else {
      showToast('Hay un ciclo impar. Revisa el número cromático y poda injertos si necesitas más de tres colores.');
    }
  });

  // Herramientas
  document.querySelectorAll('.tool-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      if (!btn.disabled) setTool(btn.dataset.tool);
    });
  });
  document.getElementById('btnCancelTool').addEventListener('click', () => setTool('color1'));
  document.getElementById('btnExecuteTurn').addEventListener('click', executeTurn);

  // Interruptores
  document.getElementById('toggleBridges').addEventListener('click', (e) => {
    state.showBridges = !state.showBridges;
    e.currentTarget.classList.toggle('on', state.showBridges);
  });
  document.getElementById('toggleHints').addEventListener('click', (e) => {
    state.showHints = !state.showHints;
    e.currentTarget.classList.toggle('on', state.showHints);
  });

  window.addEventListener('resize', resizeCanvas);
  window.onload = function () {
    resizeCanvas();
    buildPlant('roble');
    recalculateMath();
    pickNextWindTarget();
    updateSidebar();
    resizeCanvas();
    requestAnimationFrame(render);
  };
})();
