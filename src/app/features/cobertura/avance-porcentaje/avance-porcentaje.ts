import { Component, AfterViewInit, OnDestroy, ElementRef, ViewChild, inject, effect } from '@angular/core';
import * as am5 from "@amcharts/amcharts5";
import * as am5xy from "@amcharts/amcharts5/xy";
import * as am5radar from "@amcharts/amcharts5/radar";
import am5themes_Animated from "@amcharts/amcharts5/themes/Animated";
import { CoberturaStateService } from '../services/cobertura-state.service';

@Component({
  selector: 'app-avance-porcentaje',
  standalone: true,
  imports: [],
  templateUrl: './avance-porcentaje.html',
  styleUrl: './avance-porcentaje.scss',
})
export class AvancePorcentaje implements AfterViewInit, OnDestroy {
  @ViewChild('chartdiv', { static: true }) chartDiv!: ElementRef<HTMLDivElement>;
  
  private root!: am5.Root;
  private state = inject(CoberturaStateService);
  private axisDataItem!: am5.DataItem<am5xy.IValueAxisDataItem>;

  constructor() {
    effect(() => {
      const snap = this.state.snapshot();
      let variacion = snap.variacionGlobal || 0;

      if (variacion > 100) variacion = 100;
      if (variacion < -100) variacion = -100;

      if (this.axisDataItem) {
        this.axisDataItem.animate({
          key: "value",
          to: variacion,
          duration: 800,
          easing: am5.ease.out(am5.ease.cubic)
        });
      }
    });
  }

  ngAfterViewInit(): void {
    this.root = am5.Root.new(this.chartDiv.nativeElement);
    this.root.setThemes([am5themes_Animated.new(this.root)]);

    let chart = this.root.container.children.push(
      am5radar.RadarChart.new(this.root, {
        panX: false,
        panY: false,
        startAngle: 180,
        endAngle: 360
      })
    );

    let axisRenderer = am5radar.AxisRendererCircular.new(this.root, {
      innerRadius: -20,
      strokeOpacity: 0.1,
      strokeWidth: 15
    });

    let xAxis = chart.xAxes.push(
      am5xy.ValueAxis.new(this.root, {
        min: -100,
        max: 100,
        strictMinMax: true,
        renderer: axisRenderer
      })
    );

    axisRenderer.labels.template.setAll({
      visible: true,
      fontSize: 12,
      fill: am5.color(0x000000),
      inside: false,
       forceHidden: true
    });

    const colorRojo = am5.color(0xdc3545);
    const colorAmarillo = am5.color(0xffc107);
    const colorVerde = am5.color(0x19d228);

    const createRange = (start: number, end: number, color: am5.Color) => {
      let rangeDataItem = xAxis.makeDataItem({ value: start, endValue: end });
      let range = xAxis.createAxisRange(rangeDataItem);

      rangeDataItem.get("axisFill")?.setAll({
        visible: true,
        fill: color,
        fillOpacity: 0.9
      });
    };

    createRange(-100, -40, colorRojo);
    createRange(-40, -10, colorAmarillo);
    createRange(-10, 10, colorVerde);
    createRange(10, 40, colorAmarillo);
    createRange(40, 100, colorRojo);

    const addLabel = (value: number) => {
      let dataItem = xAxis.makeDataItem({ value: value });
      let range = xAxis.createAxisRange(dataItem);

      dataItem.get("label")?.setAll({
        text: value.toString(),
        visible: true,
        forceHidden: false,
        fontSize: 12,
        fill: am5.color(0x000000),
        centerX: am5.percent(50),
        centerY: am5.percent(50)
      });
    };

    [-100, -40, -10,0, 10, 40, 100].forEach(addLabel);

    this.axisDataItem = xAxis.makeDataItem({});
    this.axisDataItem.set("value", 0);

    this.axisDataItem.set("bullet", am5xy.AxisBullet.new(this.root, {
      sprite: am5radar.ClockHand.new(this.root, {
        radius: am5.percent(95)
      })
    }));

    xAxis.createAxisRange(this.axisDataItem);
    chart.appear(1000, 100);
  }

  ngOnDestroy(): void {
    if (this.root) {
      this.root.dispose();
    }
  }
}