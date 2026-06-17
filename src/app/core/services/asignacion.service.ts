import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class AsignacionService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/asignacion`;

  getDepartamentos(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/departamentos`);
  }

  getProvincias(codDepto: string): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/provincias/${codDepto}`);
  }

  getMunicipios(codProv: string): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/municipios/${codProv}`);
  }

  getAreasCensales(codMpio: string): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/areas-censales/${codMpio}`);
  }

  crearBrigada(datos: any): Observable<any> {
    return this.http.post(`${this.apiUrl}/brigadas`, datos);
  }

  getBrigadas(page: number = 1, limit: number = 8, search: string = ''): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/brigadas`, {
      params: { page, limit, search }
    });
  }

  getPersonalDisponible(codigoBrigada: string): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/personal-disponible`, {
      params: { codigo_brigada: codigoBrigada }
    });
  }

  getRolesBrigada(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/roles-brigada`);
  }

  asignarPersonalBrigada(payload: any): Observable<any> {
    return this.http.post(`${this.apiUrl}/asignar-personal`, payload);
  }

  getPersonalAsignado(idBrigada: number): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/personal-asignado/${idBrigada}`);
  }

  getPersonalParaEdicion(idBrigada: number, codigoBrigada: string): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/personal-edicion`, {
      params: { id_brigada: idBrigada, codigo_brigada: codigoBrigada }
    });
  }

  editarPersonalBrigada(payload: any): Observable<any> {
    return this.http.put(`${this.apiUrl}/editar-personal`, payload);
  }

  getHistorialBrigada(idBrigada: number): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/historial-brigada/${idBrigada}`);
  }

  getMunicipiosPorDepto(codDepto: string): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/municipios-por-depto/${codDepto}`);
  }
}
