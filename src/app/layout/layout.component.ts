import {Component, computed, inject, signal} from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../core/services/auth.service';
import { NgOptimizedImage } from '@angular/common';

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, NgOptimizedImage],
  templateUrl: './layout.component.html',
  styleUrl: './layout.component.scss'
})
export class LayoutComponent {
  authService = inject(AuthService);

  isSidebarCollapsed = signal(false);
  isCargaMenuOpen = signal(false);

  isSuperAdmin = computed(() => {
    const user = this.authService.currentUser();
    return user && user.id_rol === 37;
  });

  toggleSidebar() {
    this.isSidebarCollapsed.update(state => !state);
  }

  toggleCargaMenu() {
    if (this.isSidebarCollapsed()) {
      this.isSidebarCollapsed.set(false);
    }
    this.isCargaMenuOpen.update(state => !state);
  }

  cerrarSesion() {
    this.authService.logout();
  }
}
