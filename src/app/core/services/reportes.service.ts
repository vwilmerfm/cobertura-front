import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class ReportesService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/reportes`;

  getReportePersonal(idDepartamento?: number, codProv?: string, codMpio?: string): Observable<any[]> {
    let params = new HttpParams();

    if (idDepartamento) params = params.set('id_departamento', idDepartamento.toString());
    if (codProv) params = params.set('cod_prov', codProv);
    if (codMpio) params = params.set('cod_mpio', codMpio);

    return this.http.get<any[]>(`${this.apiUrl}/personal`, { params });
  }

  descargarExcel(idDepartamento?: number, codProv?: string, codMpio?: string): Observable<Blob> {
    let params = new HttpParams();

    if (idDepartamento) params = params.set('id_departamento', idDepartamento.toString());
    if (codProv) params = params.set('cod_prov', codProv);
    if (codMpio) params = params.set('cod_mpio', codMpio);

    return this.http.get(`${this.apiUrl}/personal/excel`, { params, responseType: 'blob' });
  }
}
