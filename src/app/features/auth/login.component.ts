import {Component, inject, OnInit, signal} from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import {NgOptimizedImage} from '@angular/common';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, NgOptimizedImage],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss']
})
export class LoginComponent implements OnInit {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private router = inject(Router);

  loginForm: FormGroup = this.fb.group({
    username: ['', Validators.required],
    password: ['', Validators.required]
  });

  isLoading = signal(false);
  errorMessage = signal('');
  mostrarPassword = signal(false);

  mostrarApk = signal(false);
  urlApk = signal('');

  ngOnInit() {
    this.authService.getApkConfig().subscribe({
      next: (config) => {
        this.mostrarApk.set(config.mostrar);
        this.urlApk.set(config.url);
      }
    });
  }

  onSubmit() {
    if (this.loginForm.invalid) return;

    this.isLoading.set(true);
    this.errorMessage.set('');

    this.authService.login(this.loginForm.value).subscribe({
      next: (res) => {
        this.isLoading.set(false);

        const user = res.user;

        if (user && user.id_rol === 37) {
          this.router.navigate(['/admin-usuarios']);
        } else {
          this.router.navigate(['/']);
        }
      },
      error: (err) => {
        this.isLoading.set(false);
        this.errorMessage.set(err.error?.error || 'Usuario o contraseña incorrectos.');
      }
    });
  }

  togglePassword() {
    this.mostrarPassword.update(valor => !valor);
  }
}
