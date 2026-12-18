import type { TimeControlConfig } from '../types/game';

export const OFFICIAL_TIME_CONTROLS: TimeControlConfig[] = [
  {
    id: 'untimed',
    name: 'Sem Tempo (Livre)',
    category: 'sem_tempo',
    initialSeconds: 0,
    incrementSeconds: 0,
    fideOfficialLabel: 'Sem relógio • Pensamento livre',
  },
  {
    id: 'bullet_1_0',
    name: 'Bullet 1 min',
    category: 'bullet',
    initialSeconds: 60,
    incrementSeconds: 0,
    fideOfficialLabel: '1 min sem acréscimo (Bullet)',
  },
  {
    id: 'bullet_2_1',
    name: 'Bullet 2 | 1',
    category: 'bullet',
    initialSeconds: 120,
    incrementSeconds: 1,
    fideOfficialLabel: '2 min + 1s de acréscimo Fischer',
  },
  {
    id: 'blitz_3_2_fide',
    name: 'Blitz Oficial FIDE (3 | 2)',
    category: 'blitz',
    initialSeconds: 180,
    incrementSeconds: 2,
    fideOfficialLabel: 'World Blitz FIDE: 3 min + 2s por lance',
  },
  {
    id: 'blitz_5_3',
    name: 'Blitz 5 | 3',
    category: 'blitz',
    initialSeconds: 300,
    incrementSeconds: 3,
    fideOfficialLabel: '5 min + 3s de acréscimo Fischer',
  },
  {
    id: 'rapid_10_5',
    name: 'Rápido 10 | 5',
    category: 'rapido',
    initialSeconds: 600,
    incrementSeconds: 5,
    fideOfficialLabel: '10 min + 5s de acréscimo Fischer',
  },
  {
    id: 'rapid_15_10_fide',
    name: 'Rápido Oficial FIDE (15 | 10)',
    category: 'rapido',
    initialSeconds: 900,
    incrementSeconds: 10,
    fideOfficialLabel: 'World Rapid FIDE: 15 min + 10s por lance',
  },
  {
    id: 'rapid_25_10_fide',
    name: 'Rápido Copa do Mundo (25 | 10)',
    category: 'rapido',
    initialSeconds: 1500,
    incrementSeconds: 10,
    fideOfficialLabel: 'Desempate Oficial FIDE: 25 min + 10s por lance',
  },
  {
    id: 'classical_90_30_fide',
    name: 'Clássico Oficial FIDE (90 | 30)',
    category: 'classico',
    initialSeconds: 5400,
    incrementSeconds: 30,
    fideOfficialLabel: 'Standard FIDE: 90 min + 30s de acréscimo desde o lance 1',
  },
];

export const UNTIMED_CONTROL: TimeControlConfig = OFFICIAL_TIME_CONTROLS[0];
