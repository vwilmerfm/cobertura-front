import { Routes } from '@angular/router';
import { AsignacionCarga } from './asignacion-carga/asignacion-carga';




export const asignacionRoutes: Routes = [
  {
    path:'',
   // component:CountryLayout,
    children:[{
      path:'asignacion-carga',
     component:AsignacionCarga,
    },
    {
    path: '',
    redirectTo:'asignacion-carga',
    pathMatch: 'full'
    }
] },


];

export default asignacionRoutes;