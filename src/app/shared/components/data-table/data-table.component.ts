import { Component, Input, Output, EventEmitter, OnChanges, SimpleChanges, ViewEncapsulation } from '@angular/core';
import { AgGridAngular } from 'ag-grid-angular';
import {
  ColDef, GridReadyEvent, GridApi,
  themeQuartz, AllCommunityModule, ModuleRegistry
} from 'ag-grid-community';

ModuleRegistry.registerModules([AllCommunityModule]);

const LOCALE_ES = {
  page: 'Página', to: 'a', of: 'de',
  next: 'Siguiente', last: 'Último', first: 'Primero', previous: 'Anterior',
  pageSizeSelectorLabel: 'Filas por página:',
  noRowsToShow: 'Sin registros', loadingOoo: 'Cargando...',
};

@Component({
  selector: 'app-data-table',
  standalone: true,
  imports: [AgGridAngular],
  encapsulation: ViewEncapsulation.None,
  template: `
    <div class="dt-wrapper">
      @if (title) {
        <h3 class="dt-title">{{ title }}</h3>
      }
      <ag-grid-angular
        class="dt-grid"
        [theme]="theme"
        [columnDefs]="columns"
        [rowData]="data"
        [defaultColDef]="defaultColDef"
        [localeText]="locale"
        [context]="context"
        [pagination]="pagination"
        [paginationPageSize]="pageSize"
        [paginationPageSizeSelector]="pageSizeOptions"
        [animateRows]="false"
        [suppressColumnVirtualisation]="true"
        (gridReady)="onGridReady($event)"
        (rowClicked)="rowClicked.emit($event.data)">
      </ag-grid-angular>
    </div>
  `,
  styles: [`
    app-data-table {
      display: flex;
      flex-direction: column;
      height: 100%;
      min-height: 0;
    }
    .dt-wrapper {
      display: flex;
      flex-direction: column;
      height: 100%;
      min-height: 0;
    }
    .dt-title {
      margin: 0 0 0.5rem 0;
      font-size: 0.95rem;
      font-weight: 700;
      color: #212529;
      border-bottom: 2px solid #28a745;
      padding-bottom: 0.4rem;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      flex-shrink: 0;
    }
    .dt-grid {
      flex: 1;
      min-height: 300px;
      width: 100%;
    }
  `]
})
export class DataTableComponent implements OnChanges {
  @Input() title = '';
  @Input() columns: ColDef[] = [];
  @Input() data: any[] = [];
  @Input() context: any = {};
  @Input() pagination = true;
  @Input() pageSize = 20;
  @Input() pageSizeOptions = [10, 20, 50];

  @Output() rowClicked = new EventEmitter<any>();
  @Output() gridReady  = new EventEmitter<GridApi>();

  readonly theme = themeQuartz;
  readonly locale = LOCALE_ES;
  readonly defaultColDef: ColDef = { filter: false, suppressHeaderMenuButton: true };

  private gridApi!: GridApi;

  onGridReady(event: GridReadyEvent) {
    this.gridApi = event.api;
    this.gridReady.emit(this.gridApi);
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['data'] && this.gridApi) {
      this.gridApi.setGridOption('rowData', this.data);
    }
  }

  quickFilter(text: string) {
    this.gridApi?.setGridOption('quickFilterText', text);
  }
}
