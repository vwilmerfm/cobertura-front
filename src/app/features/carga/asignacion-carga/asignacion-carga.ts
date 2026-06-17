import * as XLSX from 'xlsx';
import {
  ChangeDetectionStrategy, Component, computed, inject,
  signal, AfterViewInit, ElementRef, ViewChild, NgZone, OnInit
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet } from '@angular/router';
import { AsignacionCargaService, AsignacionPayload } from '../services/asignacion-carga.service';
import { FormsModule } from '@angular/forms';
import { NgSelectModule } from '@ng-select/ng-select';
import { AsignacionService } from '../../../core/services/asignacion.service';
import * as L from 'leaflet';
import Swal from 'sweetalert2';
import { AgGridAngular } from 'ag-grid-angular';
import {
  ColDef, GridReadyEvent, GridApi, themeQuartz,
  AllCommunityModule, ModuleRegistry
} from 'ag-grid-community';

ModuleRegistry.registerModules([AllCommunityModule]);

@Component({
  selector: 'asignacion-carga',
  imports: [RouterOutlet, NgSelectModule, FormsModule, CommonModule, AgGridAngular],
  templateUrl: './asignacion-carga.html',
  styleUrl: './asignacion-carga.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AsignacionCarga implements OnInit, AfterViewInit {

  @ViewChild('mapContainer') mapContainer!: ElementRef;

  private asignacionCargaService = inject(AsignacionCargaService);
  private cargaService            = inject(AsignacionService);
  private ngZone                  = inject(NgZone);


  isLoading              = signal(false);
  departamentos          = signal<any[]>([]);
  municipios             = signal<any[]>([]);
  areasCensales          = signal<any[]>([]);
  brigadasFiltros        = signal<any[]>([]);
  brigadasFiltrosDepto   = signal<any[]>([]);
  sectorCensales         = signal<any[]>([]);
  sectorCensalesAsignados = signal<any[]>([]);

  selectedDepto = signal<any>(null);
  selectedMpio  = signal<any>(null);
  selectedArea  = signal<any>(null);

  fechaInicio = signal<string>('');
  fechaFin    = signal<string>('');


  brigadaSearchText = signal('');
  brigadasFiltradas = computed(() => {
    const q = this.brigadaSearchText().toLowerCase();
    return this.brigadasFiltros().filter(b =>
      !q ||
      String(b.codigo_brigada ?? '').toLowerCase().includes(q) ||
      String(b.depto ?? '').toLowerCase().includes(q) ||
      String(b.mpio ?? '').toLowerCase().includes(q)
    );
  });


  modalReasig         = signal(false);
  modalReasigSector   = signal<any>(null);
  modalReasigBrigList = signal<any[]>([]);
  modalReasigSearch   = signal('');
  modalReasigInicio   = signal('');
  modalReasigFin      = signal('');

  modalReasigBrigFiltered = computed(() => {
    const q = this.modalReasigSearch().toLowerCase();
    return this.modalReasigBrigList().filter(b =>
      !q ||
      String(b.codigo_brigada ?? '').toLowerCase().includes(q) ||
      String(b.depto ?? '').toLowerCase().includes(q) ||
      String(b.mpio ?? '').toLowerCase().includes(q)
    );
  });

  modalReasigPuede = computed(() =>
    !!this.modalReasigInicio() &&
    !!this.modalReasigFin() &&
    this.modalReasigBrigList().some(b => b.selected)
  );

  puedeAsignar = computed(() => {
    const hayBrig = this.brigadasFiltros().some(b => b.selected === true);
    const haySect = this.sectorCensales().some(s => s.selected === true);
    return !!this.fechaInicio() && !!this.fechaFin() && hayBrig && haySect;
  });


  private map!: L.Map;
  private sectorLayer!: L.FeatureGroup;
  private mapReady = false;


  sectorGridTheme = themeQuartz;
  defaultColDef: ColDef = { filter: false, suppressHeaderMenuButton: true };
  gridLocaleText = {
    page: 'Página', to: 'a', of: 'de',
    next: 'Siguiente', last: 'Último', first: 'Primero', previous: 'Anterior',
    pageSizeSelectorLabel: 'Filas por página:',
    noRowsToShow: 'Sin registros', loadingOoo: 'Cargando...',
  };


  private gridApiHistorial!: GridApi;
  historialSearchText = '';

  historialColDefs: ColDef[] = [
    { headerName: '#', valueGetter: (p) => (p.node?.rowIndex ?? 0) + 1, width: 40 },
    { headerName: 'Área Censal', field: 'con_area_ca', flex: 40 },
    { headerName: 'Sector', field: 'codigo', flex: 40 },
    { headerName: 'Brigada', field: 'codigo_brigada', flex: 80 },
    { headerName: 'num bri', field: 'num_bri_asig', flex: 1 },
    { headerName: 'Total UC', field: 'total_viv_cpv', width: 80 },
    { headerName: 'Estado', field: 'estado', width: 90 },
 
    {
      headerName: 'Inicio', field: 'fecini', width: 80,
      valueFormatter: (p: any) => p.value ? new Date(p.value).toLocaleDateString('es-BO') : ''
    },
    {
      headerName: 'Fin', field: 'fecfin', width: 80,
      valueFormatter: (p: any) => p.value ? new Date(p.value).toLocaleDateString('es-BO') : ''
    },
    {
      headerName: 'Acción', width: 100, sortable: false, suppressHeaderMenuButton: true,
      cellRenderer: (params: any) => {
        const asigBtn = `<button style="background:#0d6efd;color:white;border:none;padding:3px 7px;border-radius:4px;cursor:pointer;margin-right:4px" title="Asignar brigada" data-action="asignar"><i class="bi bi-person-plus"></i></button>`;
       /* if (params.data.estado === 'ELABORADO') {*/
          return asigBtn + `<button style="background:#dc3545;color:white;border:none;padding:3px 7px;border-radius:4px;cursor:pointer" title="Eliminar" data-action="eliminar"><i class="bi bi-trash"></i></button> `;
       /* }
        return asigBtn + `<span style="font-size:0.75rem;color:#6c757d">DESCARGADO</span>`;*/
      },
      onCellClicked: (params: any) => {
        const action = (params.event?.target as HTMLElement)?.closest('[data-action]')?.getAttribute('data-action');
        if (action === 'asignar') this.ngZone.run(() => this.abrirModalReasig(params.data));
        if (action === 'eliminar') this.ngZone.run(() => this.eliminarAsignacion(params.data));
      }
    }
  ];

  onHistorialGridReady(event: GridReadyEvent) {
    this.gridApiHistorial = event.api;
  }

  onHistorialSearch(text: string) {
    this.historialSearchText = text;
    this.gridApiHistorial?.setGridOption('quickFilterText', text);
  }

  private gridApiSectores!: GridApi;
  sectorSearchText = '';

  sectorColDefs: ColDef[] = [
    {
      headerName: '', field: 'selected', width: 50, sortable: false, suppressHeaderMenuButton: true,
      cellRenderer: (params: any) => {
        if (params.data.asignado === 1) {
          return '<span style="background:#28a745;color:white;border:none;padding:3px 7px;border-radius:4px">✓</span>';
        }
        const checked = params.data.selected ? 'checked' : '';
        return `<input  type="checkbox" ${checked} />`;
      },
      onCellClicked: (params: any) => {
        if (params.data.asignado !== 1) this.ngZone.run(() => this.toggleSector(params.data.sec_unico_ca));
      }
    },
    { headerName: '#', valueGetter: (p: any) => (p.node?.rowIndex ?? 0) + 1, width: 60 },
    { headerName: 'Área Censal', field: 'con_area_ca', flex: 1 },
    { headerName: 'Sector', field: 'sec_unico_ca', flex: 1 },
    { headerName: 'Total UC', field: 'total_viv_cpv', width: 100 },
    {  headerName: 'Estado', field: 'asignado', flex: 1, valueGetter: (params) => params.data.asignado == 1 ? 'ASIGNADO' : 'SIN ASIGNAR'}
  ];

  onSectorGridReady(event: GridReadyEvent) {
    this.gridApiSectores = event.api;
    const data = this.sectorCensales();
    if (data.length > 0) this.gridApiSectores.setGridOption('rowData', data);
  }

  private actualizarGridSectores(data: any[]) {
    if (this.gridApiSectores) this.gridApiSectores.setGridOption('rowData', data);
  }

  onSectorSearch(text: string) {
    this.sectorSearchText = text;
    this.gridApiSectores?.setGridOption('quickFilterText', text);
  }

  ngOnInit() { this.cargarDepartamentos(); }

  ngAfterViewInit(): void {
    setTimeout(() => {
      this.ngZone.runOutsideAngular(() => {
        this.map = L.map(this.mapContainer.nativeElement, { center: [-17.0, -65.0], zoom: 7 });
        L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
          attribution: '© OpenStreetMap © CartoDB', maxZoom: 19
        }).addTo(this.map);
        this.sectorLayer = L.featureGroup().addTo(this.map);
        this.mapReady = true;
      });
    }, 200);
  }

  onDeptoChange(depto: any) {
    this.selectedDepto.set(depto);
    this.selectedMpio.set(null);
    this.selectedArea.set(null);
    this.municipios.set([]); this.areasCensales.set([]);
    this.brigadasFiltros.set([]); this.sectorCensales.set([]);
    this.limpiarMapa();
    if (depto) { this.cargarBrigadas(); this.cargarMunicipios(depto); this.hitorialAsignaciones(depto);
    }
  }

  onMpioChange(mpio: any) {
    this.selectedMpio.set(mpio);
    this.selectedArea.set(null);
    this.areasCensales.set([]); this.brigadasFiltros.set([]); this.sectorCensales.set([]);
    this.limpiarMapa();
    if (mpio) { this.cargarAreasCensales(mpio); this.cargarBrigadas(); }
  }

  onAreaChange(area: any) {
    this.selectedArea.set(area);
    this.sectorCensales.set([]);
    this.limpiarMapa();
    if (area) { this.cargarBrigadas(); this.cargarSectorCensales(area); }
  }

  private limpiarMapa() {
    if (this.mapReady && this.sectorLayer)
      this.ngZone.runOutsideAngular(() => this.sectorLayer.clearLayers());
  }

  cargarDepartamentos() {
    this.isLoading.set(true);
    this.cargaService.getDepartamentos().subscribe({
      next: (data) => { this.departamentos.set(data); this.isLoading.set(false); },
      error: () => this.isLoading.set(false)
    });
  }

  private cargarMunicipios(depto: any) {
    const cod = depto.codigo_depto || depto.cod_depto;
    if (!cod) return;
    this.isLoading.set(true);
    this.asignacionCargaService.getMunicipiosFilterDepto(cod).subscribe({
      next: (data) => { this.municipios.set(data); this.isLoading.set(false); },
      error: () => this.isLoading.set(false)
    });
  }

  private cargarAreasCensales(mpio: any) {
    const cod = mpio.con_mpio;
    if (!cod) return;
    this.isLoading.set(true);
    this.asignacionCargaService.getAreasCensalesFiltroMpio(cod).subscribe({
      next: (data) => { this.areasCensales.set(data); this.isLoading.set(false); },
      error: () => this.isLoading.set(false)
    });
  }

  private cargarBrigadas() {
    const depto = this.selectedDepto();
    const mpio  = this.selectedMpio();
    const area  = this.selectedArea();
    const filtros = {
      cod_depto:       depto?.cod_depto,
      cod_mpio:        mpio?.con_mpio?.slice(2) ?? null,
      cod_area_censal: area?.areacensal_ca ?? null
    };
    this.isLoading.set(true);
    this.asignacionCargaService.getBrigadasFiltro(filtros).subscribe({
      next: (data) => {
        this.brigadasFiltros.set(data.map((b: any) => ({ ...b, selected: false })));
        this.isLoading.set(false);
      },
      error: () => this.isLoading.set(false)
    });
  
  }

  private cargarSectorCensales(area: any) {
    const mpio      = this.selectedMpio();
    const conMpio   = mpio?.con_mpio;
    const conAreaCa = area?.areacensal_ca;
      const supAreaCa = area?.superarea_ca;
    if (!conMpio || !conAreaCa ||!supAreaCa) return;
    this.isLoading.set(true);
    this.asignacionCargaService.getSectorCensalGeom(conMpio + supAreaCa +conAreaCa).subscribe({
      next: (data) => {
        const mapped = data.map((s: any) => ({ ...s, selected: false }));
        this.sectorCensales.set(mapped);
        this.actualizarGridSectores(mapped);
        this.renderizarSectores(mapped);
        this.isLoading.set(false);
      },
      error: () => this.isLoading.set(false)
    });
  }

  private renderizarSectores(sectores: any[]) {
    if (!this.mapReady || !this.map || !this.sectorLayer) return;
    this.ngZone.runOutsideAngular(() => {
      this.sectorLayer.clearLayers();
      sectores.forEach((item: any) => {
        if (!item.geojson) return;
        try {
          const coords = JSON.parse(item.geojson);
          const color = item.selected || item.asignado === 1 ? '#28a745' : '#3388ff';
          const layer = L.geoJSON({
            type: 'Feature', properties: item,
            geometry: { type: 'MultiPolygon', coordinates: coords }
          } as GeoJSON.Feature, {
            style: { color, weight: 2, fillOpacity: 0.35 },
            onEachFeature: (feat, lyr) => {
              lyr.bindPopup(`<b>Sector:</b> ${feat.properties.sector_ca}<br><b>Viviendas:</b> ${feat.properties.total_viv_cpv}`);
              (lyr as L.Path).bindTooltip(String(feat.properties.sec_unico_ca ?? ''), { permanent: true, direction: 'center', className: 'sector-label' });
              if (feat.properties.asignado === 1) {
                (lyr as L.Path).on('add', () => {
                  const el = (lyr as L.Path).getElement();
                  if (el) (el as HTMLElement).style.cursor = 'default';
                });
              } else {
                lyr.on('click', () => this.ngZone.run(() => this.toggleSector(feat.properties.sec_unico_ca)));
              }
            }
          });
          this.sectorLayer.addLayer(layer);
        } catch (e) { console.error('Error parseando geojson:', item.sec_unico_ca, e); }
      });
      if (this.sectorLayer.getLayers().length > 0)
        this.map.fitBounds(this.sectorLayer.getBounds(), { padding: [20, 20] });
    });
  }

  toggleSelectAll(checked: boolean) {
    this.brigadasFiltros.update(list => list.map(b => ({ ...b, selected: checked })));
  }

  toggleBrigada(id: string) {
    this.brigadasFiltros.update(list => list.map(b => ({ ...b, selected: b.id_brigada === id })));
  }

  toggleSelectAllSectores(checked: boolean) {
    this.sectorCensales.update(list => list.map(s => ({ ...s, selected: checked })));
    this.actualizarGridSectores(this.sectorCensales());
  }

  toggleSector(id: string) {
    const sector = this.sectorCensales().find(s => s.sec_unico_ca === id);
    if (!sector || sector.asignado === 1) return;
    this.sectorCensales.update(list => list.map(s => s.sec_unico_ca === id ? { ...s, selected: !s.selected } : s));
    this.actualizarGridSectores(this.sectorCensales());
    this.renderizarSectores(this.sectorCensales());
  }

  asignarSector() {
    Swal.fire({
      title: '¿Está seguro de realizar la asignación?', icon: 'warning',
      showCancelButton: true, confirmButtonColor: '#dc3545', cancelButtonColor: '#6c757d',
      confirmButtonText: 'Sí, guardar', cancelButtonText: 'Cancelar'
    }).then((result: any) => {
      if (!result.isConfirmed || !this.puedeAsignar()) return;
      const brigada = this.brigadasFiltros().find(b => b.selected);
      const payload: AsignacionPayload[] = this.sectorCensales().filter(s => s.selected).map(sector => ({
        id_brigada: brigada.id_brigada, 
        sec_unico_ca: sector.sec_unico_ca,
        num_bri_asig: 1,
        fecha_inicio: this.fechaInicio(),
        fecha_fin: this.fechaFin()
      }));
      this.isLoading.set(true);
      this.asignacionCargaService.insertarAsignacion(payload).subscribe({
        next: (resp: any) => {
          this.cargarBrigadas();
          const area = this.selectedArea();
          if (area) this.cargarSectorCensales(area);
          const depto =this.selectedDepto();
          this.hitorialAsignaciones(depto);

          Swal.fire({ 
                  icon: resp.status ? 'success' : 'error', 
                  title: resp.mensaje, 
                  timer: 1500, 
                  showConfirmButton: false });
          this.brigadasFiltros.update(list => list.map(b => ({ ...b, selected: false })));
          this.sectorCensales.update(list => list.map(s => ({ ...s, selected: false })));
          this.fechaInicio.set(''); this.fechaFin.set('');
          this.isLoading.set(false);
        },
        error: () => { Swal.fire({ icon: 'error', title: 'Error', text: 'No se pudo guardar.' }); this.isLoading.set(false); }
      });
    });
  }


  abrirModalReasig(sector: any) {
    this.modalReasigSector.set(sector);
   this.modalReasigBrigList.set([]);
    this.modalReasigSearch.set('');
    this.modalReasigInicio.set('');
    this.modalReasigFin.set('');
    this.modalReasig.set(true);
    this.cargarBrigadasDepto();
  }

  cerrarModalReasig() { this.modalReasig.set(false); }

  toggleModalBrigada(id: string) {
    this.modalReasigBrigList.update(list => list.map(b => ({ ...b, selected: b.id_brigada === id })));
  }


    confirmarReasig() {
    const sector  = this.modalReasigSector();
    const brigada = this.modalReasigBrigList().find(b => b.selected);
    if (!sector || !brigada) return;
    Swal.fire({
      title: '¿Confirmar asignación?',
      html: `Sector: <b>${sector.codigo}</b><br>Brigada: <b>${brigada.codigo_brigada}</b>`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#0d6efd',
      cancelButtonColor: '#6c757d',
      confirmButtonText: 'Sí, asignar',
      cancelButtonText: 'Cancelar'
    }).then((result: any) => {
      if (!result.isConfirmed) return;

      const payload: AsignacionPayload[] = [{
        id_brigada:   brigada.id_brigada,
        sec_unico_ca: sector.codigo,
        num_bri_asig: 2,
        fecha_inicio: this.modalReasigInicio(),
        fecha_fin:    this.modalReasigFin()
      }];

      this.isLoading.set(true);
      this.asignacionCargaService.insertarAsignacion(payload).subscribe({
        next: (resp: any) => {
          this.cerrarModalReasig();
          this.cargarBrigadas();
          this.cargarBrigadasDepto();
          const depto= this.selectedDepto();
          this.hitorialAsignaciones(depto);
           Swal.fire({ 
            icon: resp.resultados[0].status ? 'success' : 'error', 
            title: resp.resultados[0].mensaje, 
            timer: 1500, 
            showConfirmButton: false 
    });

        console.log('Detalle asignaciones:', resp.resultados);
        },
        error: () => { Swal.fire({ icon: 'error', title: 'Error', text: 'No se pudo guardar.' }); this.isLoading.set(false); }
      });
    });
  }


  actualizarAsignacion(idBrigada: string) {

    
    if (!idBrigada) return;

    Swal.fire({
      title: '¿Confirmar asignación?',
      html: `¿Está seguro de que desea actualizar la asignación de carga? `,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#0d6efd',
      cancelButtonColor: '#6c757d',
      confirmButtonText: 'Sí, asignar',
      cancelButtonText: 'Cancelar'
    }).then((result: any) => {
      if (!result.isConfirmed) return;

    this.asignacionCargaService.actualizarAsignacion(idBrigada).subscribe({
      next: (resp: any) => Swal.fire({   icon: resp.status ? 'success' : 'error', 
                  title: resp.mensaje, 
                  timer: 1500, 
                  showConfirmButton: false}),
      error: () => Swal.fire('Error', 'No se pudo actualizar la asignación', 'error')
    });
   });
    }

  exportarExcel() {
    const datos = this.sectorCensalesAsignados().map((s: any) => ({
      'Área Censal': s.con_area_ca, 'Sector': s.codigo,
      'Brigada': s.codigo_brigada ?? s.id_brigada, 'Total UC': s.total_viv_cpv,
      'Fecha Inicio': s.fecini, 'Fecha Fin': s.fecfin,
    }));
    const ws = XLSX.utils.json_to_sheet(datos);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Historial');
    XLSX.writeFile(wb, 'historial_asignacion.xlsx');
  }

  exportarExcelSector() {
    const datos = this.sectorCensales().map((s: any) => ({
      'Área Censal': s.con_area_ca, 'Sector': s.sec_unico_ca,
      'Total UC': s.total_viv_cpv, 'Estado': s.asignado == 1 ? 'ASIGNADO' : '',
    }));
    const ws = XLSX.utils.json_to_sheet(datos);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sectores');
    XLSX.writeFile(wb, 'estado_sector.xlsx');
  }

  eliminarAsignacion(row: any) {

    console.log(row);
    Swal.fire({
      title: '¿Eliminar asignación?',
      html: `Brigada: <b>${row.codigo_brigada ?? row.id_brigada}</b><br>Sector: <b>${row.codigo ?? row.sec_unico_ca}</b>`,
      icon: 'warning', showCancelButton: true,
      confirmButtonColor: '#dc3545', cancelButtonColor: '#6c757d',
      confirmButtonText: 'Sí, eliminar', cancelButtonText: 'Cancelar'
    }).then((result: any) => {
      if (!result.isConfirmed) return;
      this.asignacionCargaService.eliminarAsignacion(row.id_brigada, row.id_upm).subscribe({
        next: () => {  Swal.fire({ title: 'Eliminado', icon: 'success', timer: 1500, showConfirmButton: false });
           this.cargarBrigadas();
          const depto = this.selectedDepto();
          this.hitorialAsignaciones(depto);
          const area = this.selectedArea();
          if (area) this.cargarSectorCensales(area);
        },
        error: () => Swal.fire('Error', 'No se pudo eliminar la asignación', 'error')
      });
    });
  }

 private hitorialAsignaciones(cod_depto:string){
//console.log(cod_depto);
      this.asignacionCargaService.getSectorAsignadoFiltro(cod_depto).subscribe({
      next: (data) => this.sectorCensalesAsignados.set(data.map((s: any) => ({ ...s, selected: false }))),
      error: () => {}
    });
  }

  
  private cargarBrigadasDepto() {
    const depto = this.selectedDepto();
    const filtros = {
      cod_depto:       depto?.cod_depto,
      cod_mpio:        null,
      cod_area_censal: null
    };
    this.isLoading.set(true);
    this.asignacionCargaService.getBrigadasFiltro(filtros).subscribe({
      next: (data: any[]) => {
        const mapped = data.map((b: any) => ({ ...b, selected: false }));
        this.modalReasigBrigList.set(mapped);
        this.isLoading.set(false);
      },
      error: () => this.isLoading.set(false)
    });
  }
}
