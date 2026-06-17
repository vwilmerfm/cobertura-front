import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AvancePorcentaje } from './avance-porcentaje';

describe('AvancePorcentaje', () => {
  let component: AvancePorcentaje;
  let fixture: ComponentFixture<AvancePorcentaje>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AvancePorcentaje]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AvancePorcentaje);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
