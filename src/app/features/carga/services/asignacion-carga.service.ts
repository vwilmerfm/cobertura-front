import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';

export interface AsignacionPayload {
  id_brigada: string;
  sec_unico_ca: string;
  num_bri_asig: number;
  fecha_inicio: string;
  fecha_fin: string;
}
@Injectable({
  providedIn: 'root'
})
export class AsignacionCargaService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/asignacion-carga`;

  getBrigadasFiltro(filtros: any): Observable<any[]> {
      return this.http.post<any>(`${this.apiUrl}/getBrigadasFiltro`,filtros);
  }

  getMunicipiosFilterDepto(codDepto: string): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/getMunicipiosFilterDepto/${codDepto}`);
  }

  getAreasCensalesFiltroMpio(conMpio: string): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/getAreasCensalesFiltroMpio/${conMpio}`);
  }

  getSectorCensalGeom(con_area_ca: string): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/getSectorCensalGeom/${con_area_ca}`);
  }

  insertarAsignacion(payload: AsignacionPayload[]): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/insertarAsignacion`, payload);
  }
  getSectorAsignadoFiltro(filtros: any): Observable<any[]> {
      return this.http.post<any>(`${this.apiUrl}/getSectorAsignadoFiltro`,filtros);
  }
   actualizarAsignacion(idBrigada: string): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/actualizarAsignacion`, { id_brigada: idBrigada });
  }

  eliminarAsignacion(idBrigada: string, codigo: string): Observable<any> {
    return this.http.delete<any>(`${this.apiUrl}/eliminarAsignacion/${idBrigada}/${codigo}`);
  }

  

}