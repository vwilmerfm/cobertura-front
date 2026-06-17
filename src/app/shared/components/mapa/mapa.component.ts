import {
  Component, Input, Output, EventEmitter, OnChanges, SimpleChanges,
  AfterViewInit, ViewChild, ElementRef, OnDestroy, NgZone,ChangeDetectorRef
} from '@angular/core';
import * as L from 'leaflet';

function crearIconoPin(color = '#1a6eff', seleccionado = false): L.DivIcon {
  const iconHtml = seleccionado 
    ? `<i class="bi bi-geo-alt-fill" style="color:${color}; font-size:24px; filter: drop-shadow(0 0 3px rgba(0,0,0,0.5));"></i>`
    : `<i class="bi bi-geo-alt-fill" style="color:${color}; font-size:20px;"></i>`;
  
  return L.divIcon({
    html: iconHtml,
    className: '',
    iconSize: seleccionado ? [24, 24] : [20, 20],
    iconAnchor: seleccionado ? [12, 24] : [10, 20],
    popupAnchor: [0, seleccionado ? -24 : -20],
  });
}

function crearIconoMultiple(color = '#1a6eff', seleccionado = false): L.DivIcon {
  const fontSize = seleccionado ? '24px' : '20px';
  const shadow = seleccionado ? 'filter: drop-shadow(0 0 3px rgba(0,0,0,0.5));' : '';
  
  return L.divIcon({
    html: `<span style="position:relative;display:inline-block;">
      <i class="bi bi-geo-alt-fill" style="color:${color}; font-size:${fontSize}; ${shadow}"></i>
      <span style="position:absolute;top:-4px;right:-6px;background:${color};color:#fff;border-radius:50%;font-size:9px;font-weight:700;width:14px;height:14px;display:flex;align-items:center;justify-content:center;border:1.5px solid #fff;">+</span>
    </span>`,
    className: '',
    iconSize: seleccionado ? [30, 30] : [26, 26],
    iconAnchor: seleccionado ? [15, 30] : [13, 26],
    popupAnchor: [0, seleccionado ? -30 : -26],
  });
}

function crearIconoParcela(color = '#8B4513'): L.DivIcon {
  return L.divIcon({
    html: `<i class="bi bi-pin-map-fill" style="color:${color}; font-size:18px;"></i>`,
    className: '',
    iconSize: [18, 18],
    iconAnchor: [9, 18],
    popupAnchor: [0, -18],
  });
}

export interface MapaCapa {
  id: string;
  datos: any[];
  tipo: 'poligono' | 'punto';
  geometria: 'Polygon' | 'MultiPolygon' | 'Point' | 'MultiPoint';
  estilo?: L.PathOptions;
  estiloFn?: (props: any) => L.PathOptions;
  popupFn?: (props: any) => string;
  tooltipFn?: (props: any) => string;
  minZoomLabel?: number;
  color?: string;
  colorFn?: (item: any) => string;
  seleccionadoFn?: (item: any) => boolean;
}

@Component({
  selector: 'app-mapa',
  standalone: true,
  styleUrl: './mapa.component.scss',
  template: `
    <div class="mapa-wrapper">
      <div #mapContainer class="mapa-container"></div>

      <!-- Leyenda de colores de puntos -->
        @if (mostrarLeyenda()) {
      <div class="mapa-leyenda">
        <button type="button" class="leyenda-item leyenda-btn" (click)="toggleFiltroEstado('SIN ASIGNAR')">
          <span class="leyenda-dot" style="color:#6c757d">●</span> Sin asignar: <b>{{ conteosPorTipo['SIN ASIGNAR'] || 0 }}</b>
        </button>
        <button type="button" class="leyenda-item leyenda-btn" (click)="toggleFiltroEstado('ASIGNADO')">
          <span class="leyenda-dot" style="color:#1a6eff">●</span> Asignado: <b>{{ conteosPorTipo['ASIGNADO'] || 0 }}</b>
        </button>
        <button type="button" class="leyenda-item leyenda-btn" (click)="toggleFiltroEstado('CON UPA')">
          <span class="leyenda-dot" style="color:#28a745">●</span> Con UPA: <b>{{ conteosPorTipo['CON UPA'] || 0 }}</b>
        </button>
        <button type="button" class="leyenda-item leyenda-btn" (click)="toggleFiltroEstado('SIN UPA')">
          <span class="leyenda-dot" style="color:#dc3545">●</span> Sin UPA: <b>{{ conteosPorTipo['SIN UPA'] || 0 }}</b>
        </button>
        <button type="button" class="leyenda-item leyenda-btn" (click)="toggleFiltroEstado('NUEVO')">
          <span class="leyenda-dot" style="color:#ffc107">●</span> Nuevo: <b>{{ conteosPorTipo['NUEVO'] || 0 }}</b>
        </button>
      </div>
        }


      <div class="zoom-badge" title="Nivel de zoom actual">
        <span class="zoom-icon">🔍</span>
        <span class="zoom-value">{{ zoomActual }}</span>
      </div>

      <button
        class="btn-reset"
        title="Limpiar todos los filtros"
        (click)="onReset()"
      >
        ✕ Resetear
      </button>
    </div>
  `,
})
export class MapaComponent implements AfterViewInit, OnChanges, OnDestroy {
  @ViewChild('mapContainer') mapContainer!: ElementRef;

  @Input() capas: MapaCapa[] = [];
  @Input() zoomA: string = '';
  @Input() center: [number, number] = [-17.0, -65.0];
  @Input() zoom = 17;
  @Input() minZoom = 4;
  /** Coincide con maxZoom de las capas base (teselas reescalan por encima de maxNativeZoom) */
  @Input() maxZoom = 22;
  @Input() mostrarEscala = true;
  @Input() conteosPorTipo: Record<string, number> = {};

  @Output() reset = new EventEmitter<void>();
  @Output() puntoClick = new EventEmitter<any>();
  @Output() filtroEstadoChange = new EventEmitter<string | null>();

  zoomActual = this.zoom;
  private ultimaCapaZoom = '';
  private zoomTimer: any = null;
  private estadoSeleccionado: string | null = null;
  private resizeObserver?: ResizeObserver;
  private resizeTimer: any = null;

  mostrarLeyenda(): boolean {
    const haySectores = this.capas.some(c => c.id === 'sectores-area' /*&& c.datos?.length > 0*/);
    const hayPredios = this.capas.some(c => c.id === 'predios' /*&& c.datos?.length > 0*/);
    return haySectores /*&& hayPredios*/;
  }

  toggleFiltroEstado(estado: string) {
    this.estadoSeleccionado = this.estadoSeleccionado === estado ? null : estado;
    this.filtroEstadoChange.emit(this.estadoSeleccionado);
  }

  private map!: L.Map;
  private layerMap = new Map<string, L.FeatureGroup>();
  private labelLayers: Array<{ sublyr: L.Layer; minZoomLabel: number }> = [];

  constructor(private zone: NgZone, private cdr: ChangeDetectorRef) {}

  ngAfterViewInit() {
    this.zone.runOutsideAngular(() => {
      this.map = L.map(this.mapContainer.nativeElement, {
        center: this.center,
        zoom: this.zoom,
        minZoom: this.minZoom,
        maxZoom: this.maxZoom,
        zoomControl: true,
      });
   this.zoomActual = this.map.getZoom();
      this.map.on('zoomend', () => {
        this.zoomActual = this.map.getZoom();
        this.cdr.detectChanges();
        // Actualizar labels FUERA de Angular para no triggerear CD
        this.actualizarVisibilidadLabels();
      });

      const cartoSimple = L.tileLayer(
        'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
        { attribution: '© CARTO', maxNativeZoom: 19, maxZoom: 22 }
      );

     // Capas para el mapa híbrido de ArcGIS
    const esriWorldImagery = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        {attribution: 'Tiles © Esri — Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community',
          maxZoom: 17});

    const osm = L.tileLayer(
    "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    {
      attribution: '&copy; OpenStreetMap contributors',
      maxNativeZoom: 18,
      maxZoom: 20
    }
  );
 
  /*var googleLayer = L.tileLayer(
  'http://www.google.cn/maps/vt?lyrs=s@189&gl=cn&x={x}&y={y}&z={z}',
  {
    attribution: '© Google Maps',
    maxZoom: 20
  }
  
);*/

    osm.addTo(this.map);
    L.control.layers(
        { 'osm':osm ,'Simple': cartoSimple, 'Imágenes Satelitales': esriWorldImagery,},
        {},
        { position: 'topright', collapsed: false }
      ).addTo(this.map);

      if (this.mostrarEscala) {
        L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(this.map);
      }

      this.renderizarCapas(this.capas);
      queueMicrotask(() => this.map?.invalidateSize());

      // Configurar ResizeObserver para detectar cambios de tamaño del contenedor
      this.resizeObserver = new ResizeObserver(() => {
        clearTimeout(this.resizeTimer);
        this.resizeTimer = setTimeout(() => {
          this.map?.invalidateSize();
        }, 50);
      });
      this.resizeObserver.observe(this.mapContainer.nativeElement);
    });
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['zoomA']) {
      this.ultimaCapaZoom = '';
    }

    if (changes['capas'] && this.map) {
      this.zone.runOutsideAngular(() => {
        // Siempre renderizar capas (sin zoom automático)
        this.renderizarCapas(this.capas);
        queueMicrotask(() => this.map?.invalidateSize());

        // Zoom con debounce — espera 400ms después del último cambio
        const zoomForzado = this.zoomA || '';
        if (!zoomForzado) return;

        clearTimeout(this.zoomTimer);
        this.zoomTimer = setTimeout(() => {
          const capaZoom = this.capas.find(c => c.id === zoomForzado);
          if (!capaZoom || capaZoom.datos.length === 0) return;

          const firma = `${capaZoom.id}:${capaZoom.datos.length}:${JSON.stringify(capaZoom.datos[0]).slice(0, 60)}`;
          if (firma === this.ultimaCapaZoom) return;
          this.ultimaCapaZoom = firma;

          const group = this.layerMap.get(zoomForzado);
          if (!group || group.getLayers().length === 0) return;
          const bounds = group.getBounds();
          if (bounds.isValid()) {
            this.map.fitBounds(bounds, { padding: [40, 40], maxZoom: 20 });
          }
        }, 400);
      });
    }
  }

  ngOnDestroy() {
    clearTimeout(this.zoomTimer);
    clearTimeout(this.resizeTimer);
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
    }
    if (this.map) this.map.remove();
  }

  onReset() {
    this.reset.emit();
  }


  private renderizarCapas(capas: MapaCapa[]) {
    const nuevosIds = new Set(capas.map(c => c.id));
    this.layerMap.forEach((group, id) => {
      if (!nuevosIds.has(id)) {
        group.remove();
        this.layerMap.delete(id);
      }
    });

    // Limpiar registro
    this.labelLayers = [];
    const todosLosGrupos: L.FeatureGroup[] = [];

    capas.forEach(capa => {
      if (this.layerMap.has(capa.id)) {
        this.layerMap.get(capa.id)!.clearLayers();
      } else {
        this.layerMap.set(capa.id, L.featureGroup().addTo(this.map));
      }

      const group = this.layerMap.get(capa.id)!;

      capa.datos.forEach(item => {
        if (!item.geojson) return;
        let coords: any;
        if (typeof item.geojson === 'string') {
          try { coords = JSON.parse(item.geojson); } catch { return; }
        } else {
          coords = item.geojson;
        }

        if (capa.tipo === 'poligono') {
          this.agregarPoligono(group, item, coords, capa);
        } else if (capa.tipo === 'punto') {
          this.agregarPunto(group, item, coords, capa);
        }
      });

      if (group.getLayers().length > 0) todosLosGrupos.push(group);
    });

    this.actualizarVisibilidadLabels();
  }

  // Muestra u oculta tooltips permanentes 
  private actualizarVisibilidadLabels() {
    const zoom = this.map?.getZoom() ?? 0;
    this.labelLayers.forEach(({ sublyr, minZoomLabel }) => {
      const lyr = sublyr as any;
      if (!lyr.getTooltip?.()) return;
      if (zoom >= minZoomLabel) {
        lyr.openTooltip?.();
      } else {
        lyr.closeTooltip?.();
      }
    });
  }

  private agregarPoligono(group: L.FeatureGroup, item: any, coords: any, capa: MapaCapa) {
    const coordinates = coords?.coordinates ?? coords;
    const geometryType = coords?.type ?? (capa.geometria as string);
    const minZoomLabel = capa.minZoomLabel ?? 0;

    const feature: GeoJSON.Feature = {
      type: 'Feature',
      properties: item,
      geometry: { type: geometryType as any, coordinates }
    };

    const resolverEstilo = (props: any): L.PathOptions => {
      if (capa.estiloFn) return capa.estiloFn(props);
      return capa.estilo ?? { color: '#3388ff', weight: 2, fillOpacity: 0.4 };
    };

    const layer = L.geoJSON(feature, {
      style: (feat) => resolverEstilo(feat?.properties),
      onEachFeature: (feat, lyr) => {
        if (capa.popupFn) lyr.bindPopup(capa.popupFn(feat.properties));
        if (capa.tooltipFn) {
          lyr.bindTooltip(capa.tooltipFn(feat.properties), {
            permanent: true, direction: 'center', className: 'mapa-label'
          });
          // lyr es la sub-capa
          if (minZoomLabel > 0) {
            this.labelLayers.push({ sublyr: lyr, minZoomLabel });
          }
        }
      }
    });

    group.addLayer(layer);
  }

   private agregarPunto(group: L.FeatureGroup, item: any, coords: any, capa: MapaCapa) {
    let puntos: [number, number][] = [];

    if (coords && typeof coords === 'object' && !Array.isArray(coords) && coords.coordinates) {
      puntos = [coords.coordinates];
    } else if (Array.isArray(coords)) {
      if (typeof coords[0] === 'number') {
        puntos = [coords as [number, number]];
      } else if (Array.isArray(coords[0])) {
        puntos = coords as [number, number][];
      }
    }
    const color = item.color ?? (capa.colorFn ? capa.colorFn(item) : '#1a6eff');
    const esSeleccionado = capa.seleccionadoFn ? capa.seleccionadoFn(item) : false;
    
    let pinIcon: L.DivIcon;
    if (capa.id === 'parcelas-modal') {
      pinIcon = crearIconoParcela(color);
    } else {
      pinIcon = item.nro_upas > 1 ? crearIconoMultiple(color, esSeleccionado) : crearIconoPin(color, esSeleccionado);
    }


    puntos.forEach((punto) => {
      const lat = punto[1];
      const lon = punto[0];
      if (lat == null || lon == null || isNaN(lat) || isNaN(lon)) return;

     const marker = L.marker([ lon,lat], { icon: pinIcon });

      if (capa.popupFn) {
        marker.bindPopup(capa.popupFn(item));
      } else {
        marker.bindPopup(
          `<a href="https://maps.google.com/?q=${lat},${lon}&t=k" target="_blank">
            Ver en Google Maps 🛰️
          </a>`
        );
      }

      
      if (capa.tooltipFn) {
        marker.bindTooltip(capa.tooltipFn(item), {
          permanent: true,
          direction: 'top',
          className: 'mapa-label',
          offset: [0, -10]
        });
        
        const minZoomLabel = capa.minZoomLabel ?? 0;
        if (minZoomLabel > 0) {
          this.labelLayers.push({ sublyr: marker, minZoomLabel });
        }
      }

      if (capa.id === 'predios') {
        marker.on('click', () => {
          this.zone.run(() => this.puntoClick.emit(item));
        });
      }

      group.addLayer(marker);
    });
  }

  limpiarCapa(id: string) { this.layerMap.get(id)?.clearLayers(); }
  limpiarTodo() { this.layerMap.forEach(group => group.clearLayers()); }
}
