import { Component, AfterViewInit, OnDestroy, ElementRef, ViewChild, inject, effect } from '@angular/core';
import * as am5 from '@amcharts/amcharts5';
import * as am5xy from '@amcharts/amcharts5/xy';
import am5themes_Animated from '@amcharts/amcharts5/themes/Animated';
import { CoberturaStateService } from '../services/cobertura-state.service';
import { CoberturaService } from '../services/cobertura.service';

const COLOR_UC: Record<string, number> = {
  'ASIGNADO': 0x0d6efd,
  'SIN UPA':   0xdc3545,
  'CON UPA':   0x198754,
  'NUEVO':    0xffc107,
  'TOTAL':   0x198754,
};

const COLOR_TIPO: Record<string, number> = {
  'PRODUCTOR':       0x6F4E37,
  'ESTABLECIMIENTO': 0x198754,
};

@Component({
  selector: 'app-estado-uc',
  standalone: true,
  imports: [],
  templateUrl: './estado-uc.html',
  styleUrl: './estado-uc.scss',
})
export class EstadoUC implements AfterViewInit, OnDestroy {
  @ViewChild('chartdiv',     { static: true }) chartDiv!:     ElementRef<HTMLDivElement>;
  @ViewChild('chartdivTipo', { static: true }) chartDivTipo!: ElementRef<HTMLDivElement>;

  private root!:     am5.Root;
  private rootTipo!: am5.Root;

  private series!:     am5xy.ColumnSeries;
  private seriesTipo!: am5xy.ColumnSeries;
  private yAxis!:     am5xy.CategoryAxis<am5xy.AxisRendererY>;
  private yAxisTipo!: am5xy.CategoryAxis<am5xy.AxisRendererY>;

  private state = inject(CoberturaStateService);
  private coberturaService = inject(CoberturaService);

  private pendingUC:   any[] | null = null;
  private pendingTipo: any[] | null = null;
  private chartReady     = false;
  private chartTipoReady = false;

  constructor() {
    effect((onCleanup) => {
      const { codDepto, conMpio,conAreaCa,secUnico } = this.getFiltros();
      const sub = this.coberturaService
        .getEstadoUC({ cod_depto: codDepto, con_mpio: conMpio ,con_area_ca: conAreaCa,sec_unico_ca: secUnico})
        .subscribe({
          next: (data) => this.applyUC(data),
          error: ()     => this.applyUC([]),
        });
      onCleanup(() => sub.unsubscribe());
    });

    effect((onCleanup) => {
      const { codDepto, conMpio,conAreaCa,secUnico } = this.getFiltros();
      const sub = this.coberturaService
        .getTipoProd({ cod_depto: codDepto, con_mpio: conMpio,con_area_ca: conAreaCa,sec_unico_ca: secUnico})
        .subscribe({
          next: (data) => this.applyTipo(data),
          error: ()     => this.applyTipo([]),
        });
      onCleanup(() => sub.unsubscribe());
    });
  }

  private getFiltros() {
    const snap = this.state.snapshot();
    const raw = snap.depto?.codigo_depto ?? snap.depto?.cod_depto ?? null;
    const codDepto = raw != null ? String(raw).trim().padStart(2, '0') : null;
    const conMpio  = snap.mpio?.con_mpio ?? null;
    const conArea = snap.area?.areacensal_ca ?? null;
    const supAreaCa = snap.area?.superarea_ca ?? null;
    const conAreaCa = conArea? (conMpio ?? '') + (supAreaCa ?? '') + conArea: null;
    const secUnico  = snap.sector?.sec_unico_ca ?? null;
    return { codDepto, conMpio,conAreaCa,secUnico };
  }

  private mapRows(data: any[], colorMap: Record<string, number>): any[] {
    return data.map(d => {
      const nombre = String(d.nombre ?? '').trim().toUpperCase();
      const color  = colorMap[nombre] ?? 0x6c757d;
      return {
        nombre,
        total: Number(d.total ?? 0),
        columnSettings: { fill: am5.color(color), stroke: am5.color(color) },
      };
    });
  }

  private applyUC(data: any[]): void {
    const mapped = this.mapRows(data, COLOR_UC);
    if (this.chartReady) {
      this.yAxis.data.setAll(mapped);
      this.series.data.setAll(mapped);
    } else {
      this.pendingUC = mapped;
    }
  }

  private applyTipo(data: any[]): void {
    const mapped = this.mapRows(data, COLOR_TIPO);
    if (this.chartTipoReady) {
      this.yAxisTipo.data.setAll(mapped);
      this.seriesTipo.data.setAll(mapped);
    } else {
      this.pendingTipo = mapped;
    }
  }

  private buildChart(
    el: HTMLDivElement,
    colorMap: Record<string, number>
  ): { root: am5.Root; series: am5xy.ColumnSeries; yAxis: am5xy.CategoryAxis<am5xy.AxisRendererY> } {
    const root = am5.Root.new(el);
    root.setThemes([am5themes_Animated.new(root)]);

    const chart = root.container.children.push(
      am5xy.XYChart.new(root, {
        panX: false, panY: false,
        wheelX: 'none', wheelY: 'none',
        layout: root.verticalLayout,
      })
    );

    const yRenderer = am5xy.AxisRendererY.new(root, { minGridDistance: 10 });
    yRenderer.labels.template.setAll({ fontSize: 13, fontWeight: '600' });

    const yAxis = chart.yAxes.push(
      am5xy.CategoryAxis.new(root, {
        categoryField: 'nombre',
        renderer: yRenderer,
      })
    ) as am5xy.CategoryAxis<am5xy.AxisRendererY>;

    const xAxis = chart.xAxes.push(
      am5xy.ValueAxis.new(root, {
        renderer: am5xy.AxisRendererX.new(root, {}),
        min: 0,
      })
    );

    const series = chart.series.push(
      am5xy.ColumnSeries.new(root, {
        xAxis,
        yAxis,
        valueXField: 'total',
        categoryYField: 'nombre',
        tooltip: am5.Tooltip.new(root, { labelText: '{categoryY}: {valueX}' }),
      })
    );

    series.columns.template.setAll({
      height: am5.percent(70),
      templateField: 'columnSettings',
    });

    series.bullets.push(() =>
      am5.Bullet.new(root, {
        locationX: 1,
        sprite: am5.Label.new(root, {
          text: '{valueX}',
          centerY: am5.percent(50),
          centerX: am5.percent(0),
          paddingLeft: 6,
          fontSize: 12,
          populateText: true,
        }),
      })
    );

    chart.appear(1000, 100);
    return { root, series, yAxis };
  }

  ngAfterViewInit(): void {
    const uc = this.buildChart(this.chartDiv.nativeElement, COLOR_UC);
    this.root   = uc.root;
    this.series = uc.series;
    this.yAxis  = uc.yAxis;
    this.chartReady = true;
    const initUC = this.pendingUC ?? [];
    this.yAxis.data.setAll(initUC);
    this.series.data.setAll(initUC);

    
    const tp = this.buildChart(this.chartDivTipo.nativeElement, COLOR_TIPO);
    this.rootTipo   = tp.root;
    this.seriesTipo = tp.series;
    this.yAxisTipo  = tp.yAxis;
    this.chartTipoReady = true;
    const initTipo = this.pendingTipo ?? [];
    this.yAxisTipo.data.setAll(initTipo);
    this.seriesTipo.data.setAll(initTipo);
  }

  ngOnDestroy(): void {
    this.root?.dispose();
    this.rootTipo?.dispose();
  }
}
