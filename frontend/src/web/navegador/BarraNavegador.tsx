import React, { useEffect, useReducer, useRef, useState } from 'react';
import { AssistentePasta } from './AssistentePasta';
import type { MotorNavegador } from './motorNavegador';
import { suportaPastas } from './pasta';

// Barra fina por cima da consola no modo "sem instalar": pasta de gravação,
// conversão das gravações .webm antigas, instalar o motor e a conta.
export const BarraNavegador: React.FC<{
    motor: MotorNavegador;
    email: string;
    sair: () => void;
    instalarMotor: () => void;
}> = ({ motor, email, sair, instalarMotor }) => {
    const [, atualizar] = useReducer((n: number) => n + 1, 0);
    useEffect(() => motor.aoMudar(atualizar), [motor]);
    const [formato, setFormato] = useState<'mp3' | 'wav'>('mp3');
    const [conversao, setConversao] = useState<string | null>(null);
    const [aConverter, setAConverter] = useState(false);

    const escolher = () => motor.escolherPasta().catch(() => undefined);
    const autorizar = () => motor.autorizarPasta().catch(() => undefined);

    // Assistente da pasta: abre sozinho na primeira utilização (ainda sem pasta)
    // e sempre que se clica "Gravar" sem pasta ou sem permissão.
    const [assistente, setAssistente] = useState(false);
    const jaMostrado = useRef(false);
    const ultimoPedido = useRef(motor.pedidoPasta);
    useEffect(() => {
        if (!suportaPastas()) return;
        if (motor.pastaLida && !motor.pasta && !jaMostrado.current) {
            jaMostrado.current = true;
            setAssistente(true);
        }
        if (motor.pedidoPasta !== ultimoPedido.current) {
            ultimoPedido.current = motor.pedidoPasta;
            setAssistente(true);
        }
    });

    async function converter() {
        setAConverter(true);
        try {
            const n = await motor.converterWebm(formato, (feitos, total) => setConversao(`A converter ${feitos} de ${total}…`));
            setConversao(`${n} ${n === 1 ? 'gravação convertida' : 'gravações convertidas'} para ${formato.toUpperCase()}. Os ficheiros .webm originais ficaram na pasta.`);
        } catch (e) {
            setConversao(`Erro na conversão: ${(e as Error).message}`);
        } finally {
            setAConverter(false);
        }
    }

    const botao = 'px-2.5 py-1 rounded-md font-semibold cursor-pointer disabled:opacity-50';
    return (
        <div className="bg-slate-950 border-b border-slate-800/60 text-xs text-slate-400 px-4 py-1.5 flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <span className="rounded-full bg-emerald-600/15 border border-emerald-600/40 text-emerald-300 px-2 py-0.5 font-semibold">
                Sem instalar (browser)
            </span>

            {!suportaPastas() ? (
                <span className="text-amber-300">Para gravar numa pasta, use o Chrome ou o Edge no computador.</span>
            ) : !motor.pasta ? (
                <span className="flex items-center gap-2">
                    <span className="text-amber-300">Escolha a pasta onde guardar as gravações.</span>
                    <button type="button" onClick={() => setAssistente(true)} className={`${botao} bg-emerald-600 hover:bg-emerald-500 text-white`}>
                        Escolher pasta
                    </button>
                </span>
            ) : !motor.permissao ? (
                <span className="flex items-center gap-2">
                    <span>Pasta: <strong className="text-slate-200">{motor.pasta.name || 'pasta escolhida'}</strong></span>
                    <button type="button" onClick={autorizar} className={`${botao} bg-amber-600 hover:bg-amber-500 text-white`}>
                        Autorizar pasta
                    </button>
                </span>
            ) : (
                <span className="flex items-center gap-2">
                    <span>Pasta: <strong className="text-slate-200">{motor.pasta.name || 'pasta escolhida'}</strong></span>
                    <button type="button" onClick={escolher} disabled={motor.gravando} className="underline hover:text-slate-200 disabled:opacity-50">
                        Mudar
                    </button>
                </span>
            )}

            {motor.permissao && motor.webm > 0 && (
                <span className="flex items-center gap-2">
                    <span>
                        {motor.webm} {motor.webm === 1 ? 'gravação' : 'gravações'} .webm. Converter para
                    </span>
                    <select value={formato} onChange={(e) => setFormato(e.target.value as 'mp3' | 'wav')}
                        className="bg-slate-900 border border-slate-700 rounded px-1 py-0.5 text-slate-200">
                        <option value="mp3">MP3</option>
                        <option value="wav">WAV</option>
                    </select>
                    <button type="button" onClick={converter} disabled={aConverter || motor.gravando}
                        className={`${botao} bg-sky-600 hover:bg-sky-500 text-white`}>
                        Converter
                    </button>
                </span>
            )}
            {conversao && <span className="text-sky-300">{conversao}</span>}

            <span className="ml-auto flex items-center gap-3">
                <button type="button" onClick={instalarMotor} className="underline hover:text-slate-200">
                    Instalar o motor (funções completas)
                </button>
                <span>{email}</span>
                <button type="button" className="underline hover:text-slate-200" onClick={sair}>
                    Terminar sessão
                </button>
            </span>
            {assistente && <AssistentePasta motor={motor} fechar={() => setAssistente(false)} />}
        </div>
    );
};
