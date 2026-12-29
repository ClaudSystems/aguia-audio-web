import { useCallback, useEffect, useRef, useState } from 'react';
import type { RecordingMode, RecordingState } from '../types';
import { CortesGratis, FaseCortes, faseCortes } from '../utils/cortesGratis';

interface Opcoes {
    hasProAccess: boolean;
    /** Enquanto não se sabe se há Pro, não se limita ninguém. */
    planoPronto: boolean;
    recordingState: RecordingState;
    recordingMode: RecordingMode;
    elapsedMs: number;
    /** O que o motor diz; null nos motores que ainda não conhecem o limite. */
    doMotor: CortesGratis | null;
    /** Deixa de cortar esta gravação; os cortes voltam sozinhos quando ela estiver guardada. */
    suspenderCortes: () => void;
    reporCortes: () => void;
    refrescarPlano: () => void;
}

/**
 * Limite de 45 minutos dos cortes automáticos no plano grátis.
 *
 * No browser, o motor corta enquanto grava: os cortes já feitos ficam e o resto segue num só
 * ficheiro. O motor do Windows (até à v1.17.1) só corta depois de parar, a gravação toda ou nada,
 * e não conhece o limite: aqui a página desliga-lhe os cortes e a gravação fica inteira.
 */
export function useCortesGratis(o: Opcoes) {
    const { planoPronto, recordingState, recordingMode, elapsedMs, doMotor, suspenderCortes, reporCortes, refrescarPlano } = o;
    const antigo = doMotor === null;
    const aGravar = recordingState !== 'idle';
    // Uma gravação que teve Pro em algum momento fica sem limite, mesmo que o teste acabe a meio.
    const [comPro, setComPro] = useState(false);
    const hasProAccess = o.hasProAccess || (aGravar && comPro);
    const [suspenso, setSuspenso] = useState(false);
    const [fechado, setFechado] = useState<FaseCortes>('livre');
    const [ultima, setUltima] = useState<FaseCortes>('livre');
    const estavaAGravar = useRef(false);

    useEffect(() => {
        setComPro((antes) => aGravar && (antes || o.hasProAccess));
    }, [aGravar, o.hasProAccess]);

    // Gravação nova: conta e avisos do zero.
    useEffect(() => {
        if (aGravar && !estavaAGravar.current) {
            setSuspenso(false);
            setFechado('livre');
            setUltima('livre');
        }
        estavaAGravar.current = aGravar;
    }, [aGravar]);

    const passou = faseCortes(elapsedMs / 1000) === 'fim';
    useEffect(() => {
        if (antigo && planoPronto && !hasProAccess && aGravar && passou && recordingMode === 'auto_split') {
            suspenderCortes();
            setSuspenso(true);
            setFechado('livre');
        }
    }, [antigo, planoPronto, hasProAccess, aGravar, passou, recordingMode, suspenderCortes]);

    // Pagou a meio da gravação: volta a cortar.
    useEffect(() => {
        if (antigo && suspenso && hasProAccess) {
            setSuspenso(false);
            reporCortes();
        }
    }, [antigo, suspenso, hasProAccess, reporCortes]);

    let agora: FaseCortes = 'livre';
    if (aGravar && planoPronto && !hasProAccess) {
        if (doMotor) agora = doMotor.reached ? 'fim' : recordingMode === 'auto_split' && faseCortes(doMotor.used_seconds) !== 'livre' ? 'quase' : 'livre';
        else if (suspenso) agora = 'fim';
        else if (recordingMode === 'auto_split' && faseCortes(elapsedMs / 1000) !== 'livre') agora = 'quase';
    }

    // O convite do fim fica à vista depois de parar, até a pessoa o fechar ou gravar outra vez.
    useEffect(() => {
        if (aGravar) setUltima(agora);
    }, [aGravar, agora]);
    const fase: FaseCortes = hasProAccess ? 'livre' : aGravar ? agora : ultima === 'fim' ? 'fim' : 'livre';

    // Quem foi pagar noutro separador e voltou: ver já se a conta passou a Pro.
    useEffect(() => {
        if (fase === 'livre') return;
        window.addEventListener('focus', refrescarPlano);
        return () => window.removeEventListener('focus', refrescarPlano);
    }, [fase, refrescarPlano]);

    const fechar = useCallback(() => setFechado(fase), [fase]);
    return { fase, visivel: fase !== 'livre' && fase !== fechado, inteira: antigo, fechar };
}
