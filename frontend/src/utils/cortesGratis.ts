/**
 * Plano grátis: cortes automáticos até 45 minutos por gravação (decisão de 2026-12-22).
 * A gravação contínua não tem limite. Ao chegar ao limite a gravação NÃO pára nem perde
 * som: só deixa de ser cortada. Quem grava com Pro (pago ou nos 30 dias de teste) não é limitado.
 */
export const LIMITE_CORTES_SEG = 45 * 60;
/** Aviso antes do fim, para a pessoa poder parar e começar outra gravação. */
export const AVISO_CORTES_SEG = 5 * 60;

export type FaseCortes = 'livre' | 'quase' | 'fim';

export function faseCortes(usados: number, limite = LIMITE_CORTES_SEG): FaseCortes {
    if (usados >= limite) return 'fim';
    return usados >= limite - AVISO_CORTES_SEG ? 'quase' : 'livre';
}

/** Estado dos cortes grátis que o motor envia (`free_split`). Os motores até à v1.17.1 não o enviam. */
export interface CortesGratis {
    limit_seconds: number;
    used_seconds: number;
    reached: boolean;
}

/** Conta o tempo gravado com cortes numa gravação e diz quando o limite grátis acaba. */
export class ContadorCortes {
    segundos = 0;
    private atingido = false;
    private faseVista: FaseCortes = 'livre';

    /** `comPro`: a gravação começou com Pro e fica sem limite até ao fim, mesmo que o teste acabe a meio. */
    constructor(private readonly comPro: boolean) {}

    /**
     * Soma o tempo de um bloco gravado com cortes ligados.
     * `planoLido` é false enquanto não se sabe o plano da conta (sem rede): na dúvida não se limita
     * ninguém, para nunca cortar quem pagou.
     * Devolve a fase quando muda ('quase' ou 'fim'), ou null.
     */
    somar(segs: number, temPro: boolean, planoLido: boolean): 'quase' | 'fim' | null {
        this.segundos += segs;
        if (this.comPro || temPro) return null;
        const fase = faseCortes(this.segundos);
        if (fase === 'livre' || fase === this.faseVista) return null;
        if (fase === 'fim') {
            if (!planoLido) return null;
            this.atingido = true;
        }
        this.faseVista = fase;
        return fase;
    }

    /** Já se mostrou algum aviso nesta gravação. */
    get avisou(): boolean {
        return this.faseVista !== 'livre';
    }

    /** Tempo que conta para o limite; 0 quando não há limite. */
    usados(temPro: boolean): number {
        return this.comPro || temPro ? 0 : this.segundos;
    }

    /** O limite deixa de valer logo que a conta passe a Pro, a meio da gravação. */
    limitado(temPro: boolean): boolean {
        return this.atingido && !temPro;
    }
}
