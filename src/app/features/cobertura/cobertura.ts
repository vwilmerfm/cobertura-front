import { Component, computed, effect, inject, signal, ViewChild } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { FiltroCobertura } from './component/filtro-cobertura/filtro-cobertura';
import { AvancePorcentaje } from './avance-porcentaje/avance-porcentaje';
import { EstadoUC } from './estado-uc/estado-uc';
import { CoberturaStateService } from './services/cobertura-state.service';
import { MapaCapa, MapaComponent } from '../../shared/components/mapa';
import { CoberturaService } from './services/cobertura.service';
import { ColDef, GridApi, GridReadyEvent } from 'ag-grid-community';
import { DataTableComponent } from '../../shared/components/data-table/data-table.component';
import { ExcelExportService } from '../../shared/services/excel-export.service';

const ESTADO_PREDIO_ORDEN = [
  'SIN ASIGNAR',
  'ASIGNADO',
  'CON UPA',
  'SIN UPA',
  'NUEVO',
] as const;

const COLOR_POR_ESTADO: Record<string, string> = {
  'SIN ASIGNAR': '#6c757d',
  ASIGNADO: '#1a6eff',
  'CON UPA': '#28a745',
  'SIN UPA': '#dc3545',
  NUEVO: '#ffc107',
};

const ETIQUETA_ESTADO_ES: Record<string, string> = {
  'SIN ASIGNAR': 'Sin asignar',
  ASIGNADO: 'Asignado',
  'CON UPA': 'Con UPA',
  'SIN UPA': 'Sin UPA',
  NUEVO: 'Nuevo',
};

function normalizarEstadoPredio(item: any): string | null {
  const estadoRaw = item?.estado;
  if (estadoRaw != null && String(estadoRaw).trim() !== '') {
    const e = String(estadoRaw).trim().toUpperCase().replace(/\s+/g, ' ');
    if (COLOR_POR_ESTADO[e]) return e;
    const aliasEstado: Record<string, string> = {
      'PREDIO NUEVO': 'NUEVO',
      NUEVOS: 'NUEVO',
    };
    if (aliasEstado[e]) return aliasEstado[e];
  }

  const t = String(item?.tipo_upa ?? item?.tipo ?? '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, ' ');
  const desdeTipo: Record<string, string> = {
    'PREDIO SIN ASIGNAR': 'SIN ASIGNAR',
    'SIN ASIGNAR': 'SIN ASIGNAR',
    'PREDIO ASIGNADO': 'ASIGNADO',
    ASIGNADO: 'ASIGNADO',
    'CON UPA': 'CON UPA',
    'SIN UPA': 'SIN UPA',
    'PREDIO NUEVO': 'NUEVO',
    NUEVO: 'NUEVO',
  };
  const k = desdeTipo[t];
  return k && COLOR_POR_ESTADO[k] ? k : null;
}

function colorPorEstadoPredio(item: any): string {
  const k = normalizarEstadoPredio(item);
  return (k && COLOR_POR_ESTADO[k]) ?? '#0d6efd';
}

function colorPorAvance(pct: number): string {
  if (pct <= 0) return '#dc3545';
  if (pct >= 100) return '#198754';
  return '#ffc107';
}

function codDeptoDesde(depto: any): string | null {
  if (!depto) return null;
  const raw = depto.codigo_depto ?? depto.cod_depto;
  if (raw == null || raw === '') return null;
  const s = String(raw).trim();
  return s.length === 1 ? s.padStart(2, '0') : s;
}
@Component({
  selector: 'app-cobertura',
  standalone: true,
  imports: [RouterOutlet, FiltroCobertura, AvancePorcentaje, EstadoUC, MapaComponent, DataTableComponent],
  templateUrl: './cobertura.html',
  styleUrl: './cobertura.scss',
})
export class Cobertura {
  @ViewChild(MapaComponent) private mapaRef?: MapaComponent;
  @ViewChild(FiltroCobertura) private filtroRef?: FiltroCobertura;
  
  
  mostrarIndicadores = true;
  mostrarModal = false;
  isLoading = signal(false);
  isDisabeReport= signal(false);
  isMostrarTabla = signal(false);
  registroUpa = signal<any[]>([]);
  /** Filtro de pines por estado (desde la leyenda del mapa) */
  readonly estadoPinFiltro = signal<string | null>(null);


  readonly zoomCapaMapa = computed(() => {
    // Prioridad 1: Si hay parcelas visibles, zoom a parcelas
    if (this.puntosParcelaTabla().length > 0) {
      return 'parcelas-modal';
    }
    
    // Prioridad 2: Si hubo parcelas antes (pin seleccionado), mantener zoom en parcelas
    if (this.huboParcelas() && this.pinSeleccionado()) {
      return 'parcelas-modal';
    }
    
    // Prioridad 3: Zoom según filtros seleccionados
    if (this.secUnicoCa()) return 'sectores-area';
    if (this.conAreaCa()) return 'area-geojson';
    if (this.codMpio()) return 'mpio-seleccionado';
    if (this.codDepto()) return 'mpio-geojson';
    return 'depto-geojson';
  });
  
  private state = inject(CoberturaStateService);
  private coberturaService = inject(CoberturaService);
  private excelService = inject(ExcelExportService);

  private deptoGeoDatos = signal<any[]>([]);
  private mpioGeoDatos = signal<any[]>([]);
  private mpioSelGeoDatos = signal<any[]>([]);
  private areaGeoDatos = signal<any[]>([]);
  private predioGeoDatos = signal<any[]>([]);
  //puntosPredioDatos = signal<any[]>([]);
  pinSeleccionado = signal<any>(null);

  sumPlanif = signal<number>(0);
  sumAvance = signal<number>(0);
  pinParcelaActivo = signal<string | null>(null);
  puntosParcelaTabla = signal<any[]>([]);
  huboParcelas = signal<boolean>(false);
  

  private readonly codDepto = computed(() => codDeptoDesde(this.state.snapshot().depto));
  private readonly codMpio = computed(() => this.state.snapshot().mpio?.con_mpio ?? null);
  readonly totalPlanificado = computed(() => this.state.snapshot().totalPlanificado ?? 0);
  readonly totalAvance = computed(() => this.state.snapshot().totalAvance ?? 0);


  private readonly conAreaCa = computed(() => {
    const snap = this.state.snapshot();
    const mpio = snap.mpio;
    const area = snap.area;
    if (!mpio?.con_mpio || !area?.superarea_ca || !area?.areacensal_ca) return null;
    return String(mpio.con_mpio) + String(area.superarea_ca) + String(area.areacensal_ca);
  });

  private readonly secUnicoCa = computed(() => this.state.snapshot().sector?.sec_unico_ca ?? null);
  readonly mostrarTablaYBuscador = computed(() => !!this.codMpio());
  readonly mostrarBotonGraficar = computed(() => !!this.secUnicoCa() || !!this.conAreaCa());
  readonly puedeVerRegistrosTabla = computed(() => !!this.secUnicoCa()||!!this.conAreaCa());
  private readonly sectoresCensales = computed(() => this.state.snapshot().sectorCensales ?? []);
  readonly conteosPorTipo = computed(() => {
    const predios = this.predioGeoDatos();
  
    const conteo: Record<string, number> = {
      'SIN ASIGNAR': 0,
      ASIGNADO: 0,
      'CON UPA': 0,
      'SIN UPA': 0,
      NUEVO: 0,
    };
    predios.forEach((predio: any) => {
      const k = normalizarEstadoPredio(predio);
      if (k) conteo[k]++;
    });
    return conteo;
  });

  private desglosePrediosVistaActualHtml(): string {
    const c = this.conteosPorTipo();
    const total = ESTADO_PREDIO_ORDEN.reduce((s, k) => s + (c[k] ?? 0), 0);
    if (total === 0) return '';
    let html =
      '<hr style="margin:8px 0;border:none;border-top:1px solid #dee2e6">' +
      '<small><b>Predios por estado (área / sector actual)</b><br>' +
      `Total: <b>${total}</b><br>`;
    for (const k of ESTADO_PREDIO_ORDEN) {
      const n = c[k] ?? 0;
      if (n === 0) continue;
      const col = COLOR_POR_ESTADO[k] ?? '#333';
      const lab = ETIQUETA_ESTADO_ES[k] ?? k;
      html += `<span style="color:${col}">●</span> ${lab}: <b>${n}</b><br>`;
    }
    return `${html}</small>`;
  }

  toggleIndicadores() {
    this.mostrarIndicadores = !this.mostrarIndicadores;
  }

  readonly capasMapa = computed((): MapaCapa[] => {
    const capas: MapaCapa[] = [];

    const deptoData = this.deptoGeoDatos();
    const deptoSeleccionado = this.codDepto();
    const sec_unico_ca = this.secUnicoCa();
    let valorfillOpacity = 0;  
    if (!sec_unico_ca) {
      valorfillOpacity = 0.2;   
    }

    if (deptoData.length > 0) {
   capas.push({
    id: 'depto-geojson',
    datos: deptoData,
    tipo: 'poligono',
    geometria: 'MultiPolygon',
    estiloFn: (p: any) => {
      const color = colorPorAvance(Number(p.avance_porcentaje ?? 0));
      return { color, weight: 2, fillColor: color, fillOpacity: valorfillOpacity };
    },
  
    tooltipFn: (p: any) => {
      if (deptoSeleccionado) {
        return `${p.depto ?? ''}: ${p.avance_porcentaje ?? 0}%`;
      } else {
        return `<b>${p.depto}</b><br> <b>${p.avance_porcentaje}%</b>`;
      }
    },
    minZoomLabel: 0,
    popupFn: (p: any) =>
      `<b>${p.depto}</b><br>` +
      `Planificado: ${p.total_planificado}<br>` +
      `Avance: ${p.total_avance}<br>` +
      `Porcentaje: <b>${p.avance_porcentaje}%</b>` +
      this.desglosePrediosVistaActualHtml(),
  });
} 
    const mpioData = this.mpioGeoDatos();
    if (mpioData.length > 0) {
      capas.push({
        id: 'mpio-geojson',
        datos: mpioData,
        tipo: 'poligono',
        geometria: 'MultiPolygon',
        estilo: { color: '#0d6efd', weight: 1.5, fillColor: '#0d6efd', fillOpacity: valorfillOpacity },
        estiloFn: (p: any) => {
          const color = colorPorAvance(Number(p.avance_porcentaje ?? 0));
          return { color, weight: 2, fillColor: color, fillOpacity: 0 };
        },
        tooltipFn: (p: any) => `<b>${p.mpio}</b><br><b>${p.avance_porcentaje ?? 0}%</b>`,
        minZoomLabel: 10,
        popupFn: (p: any) =>
          `<b>${p.mpio ?? ''}</b><br>` +
          `Planificado: ${p.total_planificado ?? ''}<br>` +
          `Avance: ${p.total_avance ?? ''}<br>` +
          `Porcentaje: <b>${p.avance_porcentaje ?? 0}%</b>` +
          this.desglosePrediosVistaActualHtml(),
      });
    }

    const mpioSel = this.mpioSelGeoDatos();
    if (mpioSel.length > 0) {
      capas.push({
        id: 'mpio-seleccionado',
        datos: mpioSel,
        tipo: 'poligono',
        geometria: 'MultiPolygon',
        estilo: { color: '#0d6efd', weight: 3, fillColor: '#0d6efd', fillOpacity: valorfillOpacity},
        tooltipFn: (p: any) => `<b>${p.nombre_mpio ?? p.mpio ?? ''}</b> <b>${p.avance_porcentaje}%</b>`,
        popupFn: (p: any) =>
          `<b>${p.nombre_mpio ?? p.mpio ?? ''}</b><br>` +
          `Planificado: ${p.total_planificado ?? ''}<br>` +
          `Avance: ${p.total_avance ?? ''}<br>` +
          `Porcentaje: <b>${p.avance_porcentaje ?? 0}%</b>` +
          this.desglosePrediosVistaActualHtml(),
      });
    }

    const areaData = this.areaGeoDatos();
    if (areaData.length > 0) {
      capas.push({
        id: 'area-geojson',
        datos: areaData,
        tipo: 'poligono',
        geometria: 'MultiPolygon',
        estilo: { color: '#fd7e14', weight: 2.5, fillColor: '#fd7e14', fillOpacity: valorfillOpacity },
        tooltipFn: (p: any) => p.con_area_ca ?? '',
      });
    }

    // Sectores del área censal
    const sectores = this.sectoresCensales().filter((s: any) => s.geojson);

    if (sectores.length > 0) {
      capas.push({
        id: 'sectores-area',
        datos: sectores,
        tipo: 'poligono',
        geometria: 'MultiPolygon',
        // Sin relleno para que se vea el mapa base (solo borde)
        estilo: { color: '#D62A17', weight: 2, fillColor: '#D62A17', fillOpacity: 0 },
        tooltipFn: (p: any) => String(p.sec_unico_ca ?? ''),
      });
    }

    // Predios: filtro real por estado desde la leyenda (oculta los demás)
    const filtroEstado = this.estadoPinFiltro();
    const prediosBase = this.predioGeoDatos();
    const predios = filtroEstado
      ? prediosBase.filter((p: any) => normalizarEstadoPredio(p) === filtroEstado)
      : prediosBase;
    if (predios.length > 0) {
      capas.push({
        id: 'predios',
        datos: predios,
        tipo: 'punto',
        geometria: 'Point',
        minZoomLabel: 17,

        colorFn: (item: any) => {
          const idSel = this.pinSeleccionado()?.id_predio ?? this.pinSeleccionado()?.id_pred;
          const idItem = item?.id_predio ?? item?.id_pred;
          if (idSel != null && idSel === idItem) return '#ffc107';
          return colorPorEstadoPredio(item);
        },
        seleccionadoFn: (item: any) => {
          const idSel = this.pinSeleccionado()?.id_predio ?? this.pinSeleccionado()?.id_pred;
          const idItem = item?.id_predio ?? item?.id_pred;
          return idSel != null && idSel === idItem;
        },
         tooltipFn: (p: any) => {
          const estado = normalizarEstadoPredio(p);
          const estadoLabel = estado ? ETIQUETA_ESTADO_ES[estado] : 'Sin estado';
          return `<b>${p.id_pred ?? p.sec_unico_ca ?? ''}</b>`;
        },
        popupFn: (p: any) => {
          const coords = (() => {
            try {
              const c = typeof p.geojson === 'string' ? JSON.parse(p.geojson) : p.geojson;
              const lon = Array.isArray(c) ? c[0] : c?.coordinates?.[0];
              const lat = Array.isArray(c) ? c[1] : c?.coordinates?.[1];
              return (lat && lon) ? `${lat},${lon}` : null;
            } catch { return null; }
          })();
          const gmLink = coords
            ? `<br><a href="https://maps.google.com/?q=${coords}&t=k" target="_blank">🛰️ Ver satélite</a>`
            : '';
          return `<b>Predio:</b> ${p.id_pred ?? p.sec_unico_ca ?? ''}${gmLink}`;
        },
      });
    }


    // Nueva capa: puntos de parcelas desde modal
    const puntosModal = this.puntosParcelaTabla();
    if (puntosModal.length > 0) {
      capas.push({
        id: 'parcelas-modal',
        datos: puntosModal,
        tipo: 'punto',
        geometria: 'Point',
        color: '#8B4513',
        popupFn: (p: any) => `<b>${p.label ?? 'Parcela'}</b><br><b>Predio:</b> ${p.id_predio ?? ''}`,
      });
    }

    return capas;
  });

  constructor() {

    effect((onCleanup) => {
      const cod = this.codDepto();
      const sub = this.coberturaService
        .getFilterDeptoGeoJson({ cod_depto: cod ?? null })
        .subscribe({
          next: (data: any[]) => {
            this.deptoGeoDatos.set(data);
            const totalPlan = data.reduce((s, d) => s + Number(d.total_planificado ?? 0), 0);
            const totalAvan = data.reduce((s, d) => s + Number(d.total_avance ?? 0), 0);
            const pct = totalPlan > 0 ? Math.round((totalAvan * 100) / totalPlan) : 0;
            const snap = this.state.snapshot();
            this.state.updateFiltro({
              ...snap,
              avancePorcentaje: pct,
              totalPlanificado: totalPlan,
              totalAvance: totalAvan,
            });
          },
          error: () => this.deptoGeoDatos.set([]),
        });
      onCleanup(() => sub.unsubscribe());
    });


    effect((onCleanup) => {
      const cod = this.codDepto();
      if (!cod) {
        this.mpioGeoDatos.set([]);
        this.mpioSelGeoDatos.set([]);
        this.predioGeoDatos.set([]);
        this.state.updateFiltro({ sectorCensales: [] });
        return;
      }
      const sub = this.coberturaService
        .getFilterMpioGeoJson({ cod_depto: cod, cod_prov_mun: null })
        .subscribe({
          next: (data: any[]) => this.mpioGeoDatos.set(data),
          error: () => this.mpioGeoDatos.set([]),
        });
      onCleanup(() => sub.unsubscribe());
    });


    effect((onCleanup) => {
      const codMpio = this.codMpio();
      const codDep = this.codDepto();
      if (!codMpio || !codDep) {
        this.mpioSelGeoDatos.set([]);
        this.predioGeoDatos.set([]);
        this.state.updateFiltro({ sectorCensales: [] });
        return;
      }
      const sub = this.coberturaService
        .getFilterMpioGeoJson({ cod_depto: codDep, cod_prov_mun: codMpio })
        .subscribe({
          next: (data: any[]) => this.mpioSelGeoDatos.set(data),
          error: () => this.mpioSelGeoDatos.set([]),
        });
        this.cargarSectorCensales();
      onCleanup(() => sub.unsubscribe());
    });


    effect((onCleanup) => {
      const conArea = this.conAreaCa();
      const codMpio = this.codMpio();
      const secUnico = this.secUnicoCa(); 
      if (!codMpio) {
        this.areaGeoDatos.set([]);
        this.predioGeoDatos.set([]);
        return;
      }

   
      const subArea = this.coberturaService
        .getAreaGeom({ con_area_ca: conArea, con_mpio: codMpio })
        .subscribe({
          next: (data: any[]) => this.areaGeoDatos.set(data),
          error: () => this.areaGeoDatos.set([]),
        });

      let subPredios = { unsubscribe: () => {} };
      if (conArea) {
        const filtro = secUnico ? { sec_unico_ca: secUnico } : { con_area_ca: conArea };
        subPredios = this.coberturaService
          .getFilterPredioGeoJson(filtro)
          .subscribe({
            next: (data: any[]) => this.predioGeoDatos.set(data),
            error: () => this.predioGeoDatos.set([]),
          });
      } else {
        this.predioGeoDatos.set([]);
      }
      this.cargarSectorCensales();

      onCleanup(() => { subArea.unsubscribe(); subPredios.unsubscribe(); });
    });

    
    effect((onCleanup) => {
      const filtros = {
        cod_depto: this.codDepto() ?? null,
        cod_prov_mun: this.codMpio() ?? null,
        con_area: this.conAreaCa()?? null,
        sec_unico_ca:  this.secUnicoCa()?? null
      };
 //console.log(filtros)
      const sub = this.coberturaService.getVariacion(filtros).subscribe({
        next: (data: any) => {
           console.log(data)
          let sumaVariacion = 0;

let sumPlanif = 0;
let sumAvance = 0;

if (Array.isArray(data)) {

  const resultado = data.reduce((acc, curr) => {
    acc.sumaVariacion += Number(curr.variacion || 0);
    acc.sumPlanif += Number(curr.total_planif || 0);
    acc.sumAvance += Number(curr.total_avance || 0);
    return acc;
  }, {
    sumaVariacion: 0,
    sumPlanif: 0,
    sumAvance: 0
  });

  sumaVariacion = resultado.sumaVariacion;
  sumPlanif = resultado.sumPlanif;
  sumAvance = resultado.sumAvance;
} else if (data && typeof data === 'object') {

  sumaVariacion = Number(data.variacion || 0);
  sumPlanif = Number(data.total_planif || 0);
  sumAvance = Number(data.total_avance || 0);
}       console.log(sumPlanif)
  this.sumPlanif.set(sumPlanif);
this.sumAvance.set(sumAvance);
          this.state.updateFiltro({ variacionGlobal: sumaVariacion });
        },
        error: (err) => {
          console.error('Error en getVariacion:', err);
          this.state.updateFiltro({ variacionGlobal: 0 });
        }
      });
      onCleanup(() => sub.unsubscribe());
    });

    effect(() => {
      void this.conAreaCa();
      void this.secUnicoCa();
      this.estadoPinFiltro.set(null);
      this.limpiarParcelitasMapa();
     // this.mostrarModal = false;
      this.isMostrarTabla.set(false);
    });
  }

  private limpiarParcelitasMapa() {
    this.puntosParcelaTabla.set([]);
    this.pinParcelaActivo.set(null);
    this.pinSeleccionado.set(null);
    this.huboParcelas.set(false);
  }

  resetearFiltros() {
    this.filtroRef?.resetearFiltros();
    this.state.resetFiltros();
    this.deptoGeoDatos.set([]);
    this.mpioGeoDatos.set([]);
    this.mpioSelGeoDatos.set([]);
    this.areaGeoDatos.set([]);
    this.predioGeoDatos.set([]);
    this.limpiarParcelitasMapa();
    this.estadoPinFiltro.set(null);
    this.registroUpa.set([]);
    this.actualizarGridSectores([]);
    //this.mostrarModal = false;
  //  this.ultimoZoomValido.set(null);
    this.isMostrarTabla.set(false);
  }

 
  private ejecutarCargaRegistroUpa(filtro: Record<string, unknown>, callback?: (data: any[]) => void) {
    this.isLoading.set(true);
    this.coberturaService.getPreguntasGeom(filtro).subscribe({
      next: (data: any[]) => {
        const rows = Array.isArray(data) ? data : [];
        const mapped = rows.map((s: any) => ({ ...s, selected: false }));
        this.registroUpa.set(mapped);
        this.actualizarGridSectores(mapped);      
        this.isLoading.set(false);
        if (callback) callback(rows);
      },
      error: () => {
        this.registroUpa.set([]);
        this.actualizarGridSectores([]);
        this.isLoading.set(false);
      },
    });
  }

   private cargarSectorCensales() {
    const conArea = this.conAreaCa();
    const secUnico = this.secUnicoCa();
    const codMpio = this.codMpio();

    if (!codMpio) {
      this.registroUpa.set([]);
      this.actualizarGridSectores([]);
      return;
    }

    const filtro: Record<string, unknown> = { cod_prov_mun: codMpio };
    
    if (secUnico) {
      filtro['sec_unico_ca'] = secUnico;
    } else if (conArea) {
      filtro['con_area_ca'] = conArea;
    }

    this.ejecutarCargaRegistroUpa(filtro);
  }

 
  onMapPredioClick(p: any) {    
    const idPredio = p?.id_predio ?? p?.id_pred;
    
    if (idPredio == null || idPredio === '') return;

    const actual = this.pinSeleccionado();
    const idActual = actual?.id_predio ?? actual?.id_pred;
    
    if (idActual != null && String(idActual) === String(idPredio)) {
      // Segundo clic: solo ocultar parcelas, mantener pin y flag para conservar zoom
      this.pinParcelaActivo.set(null);
      this.puntosParcelaTabla.set([]);
      // NO limpiar huboParcelas ni pinSeleccionado para mantener zoom
      return;
    }

    this.pinSeleccionado.set(p);
    this.pinParcelaActivo.set(null);
    this.puntosParcelaTabla.set([]);
    this.huboParcelas.set(false);
    
    const secUnico = this.secUnicoCa();
    const conArea = this.conAreaCa();
    const conMpio = this.codMpio();
    
    const filtro = { 
      cod_prov_mun: conMpio, 
      con_area_ca: conArea, 
      sec_area_ca: secUnico, 
      id_predio: idPredio 
    };
    
    this.ejecutarCargaRegistroUpa(filtro, (rows) => {
      this.graficarParcelasGeom(rows, idPredio);
    });
  }

/** PARA GRAFICAR DESDE LA TABLA LAS PARCELAS */
  onTablaRowClick(row: any) { 
    this.graficarPuntosJson(row);
  }


  private graficarPuntosJson(item: any) {
    try {
      const raw = item?.json_parcelas ?? item?.puntos ?? item?.coordenadas;
      //if (!raw) { this.puntosPredioDatos.set([]); return; }

      const coords: number[][] = typeof raw === 'string' ? JSON.parse(raw) : raw;
     // if (!Array.isArray(coords) || coords.length === 0) { this.puntosPredioDatos.set([]); return; }

      const esMultiple = coords.length > 1;
      const puntos = coords.map((c, i) => ({
        geojson: JSON.stringify(c),   // viene como [lat, lon] → estado NUEVO
        //estado: 'NUEVO',              // indica que NO se invierte lat/lon
        nro_upas: esMultiple ? 2 : 1,
        color: esMultiple ? '#e67e22' : '#198754',
        label: item.id_predio+`Punto ${i + 1}`,
        id: item.id_predio ?? item.id_pred ?? i,
      }));


    } catch {

    }
  }

  private graficarParcelasGeom(parcelas: any[], idPredio: any) {
        
    if (!Array.isArray(parcelas) || parcelas.length === 0) {
     
      this.puntosParcelaTabla.set([]);
  
      return;
    }
     this.graficarTodasLasParcelas();
        console.log('holaaaa'+parcelas)
  }

  
  readonly tablaContext = { graficar: (row: any) => this.onTablaRowClick(row) };

  readonly sectorColDefs = computed((): ColDef[] => {
    const mostrarParcela = !!this.conAreaCa() || !!this.secUnicoCa();
    
    const columnas: ColDef[] = [
      { headerName: '#', valueGetter: (p: any) => (p.node?.rowIndex ?? 0) + 1, width: 60 },
      { headerName: 'Sector',            field: 'sector',    flex: 1 },
      { headerName: 'Predio',            field: 'id_predio', flex: 1 },
      { headerName: 'UPA',            field: 'a_01', flex: 1 },
      { headerName: 'Tipo de productor', field: 'a_05',      flex: 1 },
      { headerName: 'Nombre Completo',   field: 'a_03',      flex: 1 },
      { headerName: 'Celular',           field: 'a_04',      flex: 1 },
      { headerName: 'Produce',           field: 'a_06',      flex: 1 },
      { headerName: 'Observación',      field: 'observacion',      flex: 1 },
      { headerName: 'Folio',      field: 'folio',      flex: 1 },
      { headerName: 'Usuario',      field: 'usuario',      flex: 1 },
      { 
        headerName: 'Fecha',      
        field: 'fecha_inicio',    
        flex: 1, 
        valueFormatter: (params) => {
          if (!params.value) return '';
          const date = new Date(params.value);
          return date.toLocaleDateString('es-BO', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
          }) + ' ' + date.toLocaleTimeString('es-BO', {
            hour: '2-digit',
            minute: '2-digit'
          });
        }
      },
    ];

    if (mostrarParcela) {
      columnas.push({
        headerName: 'Parcela',
        field: 'json_parcelas',
        width: 90,
        sortable: false,
        cellRenderer: (params: any) => {
          const raw = params.data?.json_parcelas;
          if (!raw) return '<i class="bi bi-pin-map-fill" style="color:#999;opacity:0.3;font-size:18px;"></i>';
          try {
            const coords = typeof raw === 'string' ? JSON.parse(raw) : raw;
            if (!Array.isArray(coords) || coords.length === 0) {
              return '<i class="bi bi-geo-fill" style="color:#999;opacity:0.3;font-size:18px;"></i>';
            }
            const color = '#8B4513';
            return `<button style="background:none;border:none;cursor:pointer;padding:4px 6px;display:inline-flex;align-items:center;gap:2px;"
                      title="Ver parcelas en mapa">
                      <i class="bi bi-geo-fill" style="font-size:18px;color:${color};"></i>
                    </button>`;
          } catch {
            return '<i class="bi bi-geo-fill" style="color:#999;opacity:0.3;font-size:18px;"></i>';
          }
        },
        onCellClicked: (params: any) => {
          const item = params.data;
          if (!item) return;
          
          const raw = item?.json_parcelas;
          if (!raw) return;
          try {
            const coords = typeof raw === 'string' ? JSON.parse(raw) : raw;
            if (!Array.isArray(coords) || coords.length === 0) return;
          } catch {
            return;
          }
          
          this.onPinParcelaClick(item);
        },
      });
    }

    return columnas;
  });
  private gridApiSectores!: GridApi;

  onSectorGridReady(api: GridApi) {
    this.gridApiSectores = api;
  }

  private actualizarGridSectores(data: any[]) {
    if (this.gridApiSectores) this.gridApiSectores.setGridOption('rowData', data);
    //console.log(data)
   // this.parsearCoordenadasParcela(data.json_parcelas)
   
  }

   onSectorSearch(text: string) {
    if (!this.gridApiSectores) return;
    
    const searchText = text.toLowerCase().trim();
    
    this.gridApiSectores.setGridOption('isExternalFilterPresent', () => !!searchText);
    this.gridApiSectores.setGridOption('doesExternalFilterPass', (node: any) => {
      if (!searchText) return true;
      
      const sector = String(node.data?.sector || '').toLowerCase();
      const predio = String(node.data?.id_predio || '').toLowerCase();
      const usuario = String(node.data?.usuario || '').toLowerCase();
      
      return sector.includes(searchText) || predio.includes(searchText) || usuario.includes(searchText);
    });   

    this.gridApiSectores.onFilterChanged();
  }


  tieneCoordenadasValidas(item: any): boolean {
    try {
      const raw = item?.json_parcelas;
      if (!raw) return false;
      
      const coords = typeof raw === 'string' ? JSON.parse(raw) : raw;
      return Array.isArray(coords) && coords.length > 0;
    } catch {
      return false;
    }
  }

  private parsearCoordenadasParcela(item: any): any[] {
    try {
      const raw = item?.json_parcelas;     
      if (!raw) return [];
      
      const coords: number[][] = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (!Array.isArray(coords) || coords.length === 0) return [];
      
      const idPredio = item.id_predio ?? item.id_pred;
      
      return coords.map((c, i) => ({
        geojson: JSON.stringify(c), 
        color: '#8B4513', 
        nro_upas: 1, 
        label: `Parcela ${i + 1}`,
        id: `${idPredio}_${i}`,
        id_predio: idPredio, 
      }));
    } catch {
      return [];
    }
  }

  onPinParcelaClick(item: any) {
    const idItem = item?.id_predio ?? item?.id_pred;
    const actual = this.pinParcelaActivo();
 
    if (actual === idItem) {
      this.pinParcelaActivo.set(null);
      this.puntosParcelaTabla.set([]);
      this.pinSeleccionado.set(null);
      this.huboParcelas.set(false);
      return;
    }
    
    const puntos = this.parsearCoordenadasParcela(item);
    if (puntos.length === 0) return;
    
    this.pinParcelaActivo.set(idItem);
    this.puntosParcelaTabla.set(puntos);
    this.pinSeleccionado.set(item);
    this.huboParcelas.set(true);
  }

  graficarTodasLasParcelas() {
    const registros = this.registroUpa();
    if (registros.length === 0) return;
    
    const todasLasParcelas: any[] = [];
    registros.forEach(item => {
      const puntos = this.parsearCoordenadasParcela(item);
      todasLasParcelas.push(...puntos);
    });
    
    if (todasLasParcelas.length === 0) {
      return;
    }
    
    this.puntosParcelaTabla.set(todasLasParcelas);
    this.pinParcelaActivo.set('todas');
    this.huboParcelas.set(true);
    this.mostrarModal = false; 
  }

   exportarRegistrosExcel() {
    // Obtener los datos filtrados desde el grid
    const datosFiltrados: any[] = [];
    this.gridApiSectores?.forEachNodeAfterFilter((node: any) => {
      if (node.data) {
        datosFiltrados.push(node.data);
      }
    });

    if (datosFiltrados.length === 0) {
      alert('No hay datos para exportar');
      return;
    }

    const datosExportar = datosFiltrados.map((item, index) => ({
      '#': index + 1,
      'Sector': item.sector || '',
      'Predio': item.id_predio || '',
      'UPA': item.a_01 || '',
      'Tipo de productor': item.a_05 || '',
      'Nombre Completo': item.a_03 || '',
      'Celular': item.a_04 || '',
      'Produce': item.a_06 || '',
      'Observación': item.observacion || '',
      'Folio': item.folio || '',
      'Usuario': item.usuario || '',
      'Fecha': item.fecha_inicio ? new Date(item.fecha_inicio).toLocaleString('es-BO') : ''
    }));

    this.excelService.exportToExcel(datosExportar, 'registros_cobertura', 'Registros');
  }
}
