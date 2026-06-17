import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CoberturaGeoEspacial } from './cobertura-geo-espacial';

describe('CoberturaGeoEspacial', () => {
  let component: CoberturaGeoEspacial;
  let fixture: ComponentFixture<CoberturaGeoEspacial>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CoberturaGeoEspacial]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CoberturaGeoEspacial);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
