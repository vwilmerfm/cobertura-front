import {Component, inject, OnInit, signal} from '@angular/core';
import { FormsModule } from '@angular/forms';
import {AuthService} from '../../core/services/auth.service';

@Component({
  selector: 'app-geo-ejemplo',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './geo-ejemplo.component.html',
  styleUrl: './geo-ejemplo.component.scss'
})
export class GeoEjemploComponent implements OnInit {
  private authService = inject(AuthService);
  currentUser = signal<{username: string, role: string} | null>(null);

    ngOnInit(): void {
      this.cargarUsuario();
    }

  private cargarUsuario(): void {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      this.currentUser.set(JSON.parse(userStr));
    }
  }

  cerrarSesion() {
    this.authService.logout();
  }
}
