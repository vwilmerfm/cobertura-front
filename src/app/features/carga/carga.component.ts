import { Component, signal, computed, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NgSelectModule } from '@ng-select/ng-select';
import { AsignacionService } from '../../core/services/asignacion.service';
import { debounceTime, distinctUntilChanged, Subject } from 'rxjs';

const MAPA_ABREVIATURAS: { [key: string]: string } = {
  '01': 'CH',
  '02': 'LP',
  '03': 'CB',
  '04': 'OR',
  '05': 'PT',
  '06': 'TJ',
  '07': 'SC',
  '08': 'BE',
  '09': 'PA'
};

@Component({
  selector: 'app-carga',
  standalone: true,
  imports: [CommonModule, FormsModule, NgSelectModule],
  templateUrl: './carga.component.html',
  styleUrl: './carga.component.scss'
})
export class CargaComponent implements OnInit {
  private cargaService = inject(AsignacionService);

  currentPage = signal(1);
  totalPages = signal(1);
  totalItems = signal(0);

  searchSubject = new Subject<string>();

  isDetalleModalOpen = signal(false);
  brigadaDetalle = signal<any>(null);
  personalDetalle = signal<any[]>([]);

  isModalOpen = signal(false);
  modalState = signal<'confirmacion' | 'cargando' | 'exito'>('confirmacion');
  codigoGeneradoFinal = signal<string>('');
  isLoading = signal(false);

  departamentos = signal<any[]>([]);
  provincias = signal<any[]>([]);
  municipios = signal<any[]>([]);
  areas = signal<any[]>([]);

  selectedDepto = signal<any>(null);
  selectedProv = signal<any>(null);
  selectedMpio = signal<any>(null);
  selectedArea = signal<any>(null);

  brigadas = signal<any[]>([]);
  textoBusqueda = signal('');

  isAsignacionModalOpen = signal(false);
  isEditMode = signal(false);
  wizardStep = signal<1 | 2 | 3 | 4 | 5>(1);

  brigadaSeleccionada = signal<any>(null);
  personalDisponible = signal<any[]>([]);
  rolesDisponibles = signal<any[]>([]);
  selectedPersonal = signal<any[]>([]);
  personalPaso2 = signal<any[]>([]);

  isHistorialModalOpen = signal(false);
  historialDetalle = signal<any[]>([]);

  errorPaso1 = computed(() => {
    const seleccionados = this.selectedPersonal();
    const jefes = seleccionados.filter(p => (p.cargo_actual || '').toUpperCase().includes('JEFE')).length;
    const empadronadores = seleccionados.filter(p => !(p.cargo_actual || '').toUpperCase().includes('JEFE')).length;

    if (seleccionados.length === 0)
      return 'Seleccione el personal, la brigada debe conformar con 1 Jefe Brigadista y al menos 1 Empadronador.';
    if (jefes === 0)
      return 'Debe seleccionar un (1) Jefe de Brigada.';
    if (jefes > 1)
      return 'Solo se permite un (1) Jefe de Brigada. Desmarque los excedentes.';
    if (empadronadores === 0)
      return 'Debe seleccionar al menos un (1) Empadronador o Auxiliar.';

    return null;
  });

  isPaso1Valido = computed(() => this.errorPaso1() === null);

  errorPaso2 = computed(() => {
    const activos = this.personalPaso2().filter(p => p.action === 'NUEVO' || p.action === 'MANTENER');

    const sinRol = activos.some(p => !p.id_rol);
    const sinCredenciales = activos.some(p => p.action === 'NUEVO' && (!p.login || !p.password));
    const jefesAsignados = activos.filter(p => Number(p.id_rol) === 36).length;

    if (sinRol)
      return 'Se debe asignar un rol a todo el personal activo que integra la brigada.';
    if (sinCredenciales)
      return 'Todo el personal nuevo debe tener Usuario y Contraseña.';
    if (jefesAsignados === 0)
      return 'Debe asignar exactamente un rol de "Jefe de Brigada".';
    if (jefesAsignados > 1)
      return 'Solo una persona puede tener el rol de "Jefe de Brigada".';

    return null;
  });

  isPaso2Valido = computed(() => this.errorPaso2() === null);

  ngOnInit() {
    this.cargarDepartamentos();
    this.cargarListaBrigadas();

    this.searchSubject.pipe(
      debounceTime(400),
      distinctUntilChanged()
    ).subscribe(texto => {
      this.textoBusqueda.set(texto);
      this.currentPage.set(1);
      this.cargarListaBrigadas();
    });
  }

  cargarDepartamentos() {
    this.isLoading.set(true);
    this.cargaService.getDepartamentos().subscribe({
      next: (data) => {
        this.departamentos.set(data);
        this.isLoading.set(false);
      },
      error: () => this.isLoading.set(false)
    });
  }

  onDeptoChange() {
    this.selectedProv.set(null);
    this.provincias.set([]);
    this.resetMpio();

    const depto = this.selectedDepto();

    if (depto) {
      this.isLoading.set(true);
      this.cargaService.getProvincias(depto.codigo_depto).subscribe({
        next: (data) => {
          this.provincias.set(data);
          this.isLoading.set(false);
        },
        error: () => this.isLoading.set(false)
      });
    }
  }

  onProvChange() {
    this.selectedMpio.set(null);
    this.municipios.set([]);
    this.resetArea();

    const prov = this.selectedProv();

    if (prov) {
      this.isLoading.set(true);
      this.cargaService.getMunicipios(prov.codigo_prov).subscribe({
        next: (data) => {
          this.municipios.set(data);
          this.isLoading.set(false);
        },
        error: () => this.isLoading.set(false)
      });
    }
  }

  onMpioChange() {
    this.selectedArea.set(null);
    this.areas.set([]);

    const mpio = this.selectedMpio();

    if (mpio) {
      this.isLoading.set(true);
      this.cargaService.getAreasCensales(mpio.codigo_mpio).subscribe({
        next: (data) => {
          this.areas.set(data);
          this.isLoading.set(false);
        },
        error: () => this.isLoading.set(false)
      });
    }
  }

  onAreaChange() {
    console.log("cambios");
  }

  private resetMpio() {
    this.selectedMpio.set(null);
    this.municipios.set([]);
    this.resetArea();
  }

  private resetArea() {
    this.selectedArea.set(null);
    this.areas.set([]);
  }

  isFormComplete = computed(() => {
    return this.selectedDepto() &&
      this.selectedProv() &&
      this.selectedMpio() &&
      this.selectedArea();
  });

  codigoBrigadaGenerado = computed(() => {
    if (!this.isFormComplete())
      return '';

    const deptoRaw = this.selectedDepto().codigo_depto;
    const deptoStr = String(deptoRaw).padStart(2, '0');
    const abrevDepto = MAPA_ABREVIATURAS[deptoStr] || 'XX';
    const mpio = this.selectedMpio().codigo_mpio.slice(-2);
    const area = this.selectedArea().nombre_area.slice(-2);

    return `B${abrevDepto}-${deptoStr}/${mpio}/${area}`;
  });

  limpiarFiltros() {
    this.selectedDepto.set(null);
    this.selectedProv.set(null);
    this.selectedMpio.set(null);
    this.selectedArea.set(null);
    this.provincias.set([]);
    this.municipios.set([]);
    this.areas.set([]);
  }

  cargarListaBrigadas() {
    this.cargaService.getBrigadas(this.currentPage(), 8, this.textoBusqueda()).subscribe({
      next: (response) => {
        this.brigadas.set(response.data);
        this.totalItems.set(response.total);
        this.totalPages.set(response.totalPages);
      },
      error: (err) => console.error('Error cargando brigadas', err)
    });
  }

  abrirModal() {
    if (this.isFormComplete()) {
      this.modalState.set('confirmacion');
      this.codigoGeneradoFinal.set('');
      this.isModalOpen.set(true);
    }
  }

  cerrarModal() {
    this.isModalOpen.set(false);
    if (this.modalState() === 'exito') {
      this.limpiarFiltros();
      this.modalState.set('confirmacion');
    }
  }

  guardarBrigada() {
    this.modalState.set('cargando');

    const payload = {
      id_departamento: this.selectedDepto().id,
      cod_depto: this.selectedDepto().codigo_depto,
      cod_prov: this.selectedProv().codigo_prov.slice(-2),
      cod_mpio: this.selectedMpio().codigo_mpio.slice(-2),
      cod_area_censal: this.selectedArea().nombre_area.slice(-2)
    };

    this.cargaService.crearBrigada(payload).subscribe({
      next: (respuesta) => {
        this.codigoGeneradoFinal.set(respuesta.brigada.codigo_brigada);
        this.modalState.set('exito');
        this.cargarListaBrigadas();
      },
      error: (err) => {
        console.error('Error creando brigada', err);
        this.modalState.set('confirmacion');
      }
    });
  }

  private prepararModal(brigada: any, apiCall: () => any) {
    this.brigadaSeleccionada.set(brigada);
    this.wizardStep.set(1);
    this.selectedPersonal.set([]);
    this.isLoading.set(true);

    this.cargaService.getRolesBrigada().subscribe(roles => {
      this.rolesDisponibles.set(roles);
      apiCall().subscribe((personal: any[]) => {
        this.personalDisponible.set(personal);

        if (this.isEditMode()) {
          this.selectedPersonal.set(personal.filter(p => p.is_assigned));
        }

        this.isLoading.set(false);
        this.isAsignacionModalOpen.set(true);
      });
    });
  }

  abrirModalEdicion(brigada: any) {
    this.isEditMode.set(true);
    this.prepararModal(brigada, () => this.cargaService.getPersonalParaEdicion(brigada.id_brigada, brigada.codigo_brigada));
  }

  abrirModalAsignacion(brigada: any) {
    this.isEditMode.set(false);
    this.prepararModal(brigada, () => this.cargaService.getPersonalDisponible(brigada.codigo_brigada));
  }

  cerrarModalAsignacion() {
    this.isAsignacionModalOpen.set(false);
  }

  togglePersona(persona: any, event: any) {
    const isChecked = event.target.checked;
    let actuales = [...this.selectedPersonal()];

    if (isChecked) actuales.push(persona);
    else actuales = actuales.filter(p => p.id_persona !== persona.id_persona);

    this.selectedPersonal.set(actuales);
  }

  isPersonaSeleccionada(id_persona: number): boolean {
    return this.selectedPersonal().some(p => p.id_persona === id_persona);
  }

  irPaso2() {
    if (this.isEditMode()) {
      const mezclados = this.personalDisponible().filter(p => {
        const isChecked = this.isPersonaSeleccionada(p.id_persona);
        return isChecked || p.is_assigned;
      }).map(p => {
        const isChecked = this.isPersonaSeleccionada(p.id_persona);
        if (p.is_assigned && isChecked) return { ...p, action: 'MANTENER', password: '', showPassword: false };
        if (p.is_assigned && !isChecked) return { ...p, action: 'REMOVER', showPassword: false };
        if (!p.is_assigned && isChecked) return { ...p, action: 'NUEVO', login: p.carnet, password: p.carnet, id_rol: null, showPassword: false };
        return null;
      }).filter(p => p !== null);

      this.ordenarYGuardarPaso2(mezclados);
    } else {
      const nuevos = this.selectedPersonal().map(p => ({
        ...p, action: 'NUEVO', login: p.carnet, password: p.carnet, id_rol: null, showPassword: false
      }));
      this.ordenarYGuardarPaso2(nuevos);
    }
    this.wizardStep.set(2);
  }

  private ordenarYGuardarPaso2(lista: any[]) {
    lista.sort((a, b) => {
      const aJefe = (a.cargo_actual || '').toUpperCase().includes('JEFE') ? -1 : 1;
      const bJefe = (b.cargo_actual || '').toUpperCase().includes('JEFE') ? -1 : 1;
      return aJefe - bJefe;
    });
    this.personalPaso2.set(lista);
  }

  updatePaso2Field(id_persona: number, field: string, value: any) {
    if (field === 'id_rol') {
      value = value ? Number(value) : null;
    }

    const actualizados = this.personalPaso2().map(p =>
      p.id_persona === id_persona ? { ...p, [field]: value } : p
    );
    this.personalPaso2.set(actualizados);
  }

  volverPaso(paso: 1 | 2) {
    this.wizardStep.set(paso);
  }

  irPaso3Confirmacion() {
    this.wizardStep.set(3);
  }

  finalizarAsignacion() {
    this.wizardStep.set(4);

    const payload = {
      id_brigada: this.brigadaSeleccionada().id_brigada,
      codigo_brigada: this.brigadaSeleccionada().codigo_brigada,
      personal: this.personalPaso2().map(p => ({
        id_persona: p.id_persona,
        action: p.action,
        id_rol: Number(p.id_rol),
        login: p.login,
        password: p.password,
        id_usuario: p.id_usuario
      }))
    };

    const request = this.isEditMode()
      ? this.cargaService.editarPersonalBrigada(payload)
      : this.cargaService.asignarPersonalBrigada(payload);

    request.subscribe({
      next: () => this.wizardStep.set(5),
      error: (err) => {
        console.error('Error', err);
        alert(err.error?.error || 'Ocurrió un error en el servidor.');
        this.wizardStep.set(2);
      }
    });
  }

  cerrarYRecargar() {
    this.cerrarModalAsignacion();
    this.cargarListaBrigadas();
  }

  getNombreRol(id_rol: number | string): string {
    const rol = this.rolesDisponibles().find(r => Number(r.id_rol) === Number(id_rol));
    return rol ? rol.descripcion : 'No definido';
  }

  verDetalle(brigada: any) {
    this.brigadaDetalle.set(brigada);
    this.isLoading.set(true);

    this.cargaService.getPersonalAsignado(brigada.id_brigada).subscribe({
      next: (data) => {
        this.personalDetalle.set(data.map(d => ({ ...d, showPassword: false })));
        this.isLoading.set(false);
        this.isDetalleModalOpen.set(true);
      },
      error: () => {
        this.isLoading.set(false);
      }
    });
  }

  cerrarDetalle() {
    this.isDetalleModalOpen.set(false);
  }

  verHistorial(brigada: any) {
    this.brigadaDetalle.set(brigada);
    this.isLoading.set(true);

    this.cargaService.getHistorialBrigada(brigada.id_brigada).subscribe({
      next: (data) => {
        this.historialDetalle.set(data);
        this.isLoading.set(false);
        this.isHistorialModalOpen.set(true);
      },
      error: () => {
        this.isLoading.set(false);
        alert('Error al cargar el historial de la brigada.');
      }
    });
  }

  cerrarHistorial() {
    this.isHistorialModalOpen.set(false);
  }

  onSearchInput(event: any) {
    this.searchSubject.next(event);
  }

  cambiarPagina(nuevaPagina: number) {
    if (nuevaPagina >= 1 && nuevaPagina <= this.totalPages()) {
      this.currentPage.set(nuevaPagina);
      this.cargarListaBrigadas();
    }
  }
}
