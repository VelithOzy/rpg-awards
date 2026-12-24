import type { CriarAto } from '../ato';
import type { NomeDoAto } from '../roteiro';
import { acender } from './acender';
import { amanhecer } from './amanhecer';
import { badalar } from './badalar';
import { recolher } from './recolher';
import { romper } from './romper';
import { selar } from './selar';
import { voltar } from './voltar';

export const ATOS: Record<NomeDoAto, CriarAto> = { acender, recolher, badalar, selar, romper, amanhecer, voltar };
