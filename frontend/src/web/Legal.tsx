// Rascunhos: o texto final tem de ser revisto (ver lacunas no guia de deploy).
import React from 'react';

const Pagina: React.FC<{ titulo: string; children: React.ReactNode }> = ({ titulo, children }) => (
    <div className="min-h-screen bg-[#070a12] text-slate-300 px-4 py-10">
        <article className="max-w-2xl mx-auto space-y-4 leading-relaxed">
            <h1 className="text-3xl font-bold text-slate-100">{titulo}</h1>
            <p className="text-amber-400 text-sm">Rascunho, ainda por rever.</p>
            {children}
            <p><a className="text-emerald-400 underline" href="/">Voltar</a></p>
        </article>
    </div>
);

export const Privacidade: React.FC = () => (
    <Pagina titulo="Política de Privacidade">
        <p>
            O Águia grava o áudio no seu próprio computador, através do motor de gravação instalado
            no PC. O áudio nunca é enviado para os nossos servidores.
        </p>
        <p>
            No servidor guardamos apenas o seu e-mail, a senha protegida (nunca em claro) e a data
            em que aceitou os termos.
        </p>
        <p>Pode pedir a eliminação da sua conta e dos seus dados a qualquer momento.</p>
    </Pagina>
);

export const Termos: React.FC = () => (
    <Pagina titulo="Termos de Uso">
        <p>
            Ao criar uma conta aceita usar o Águia apenas para gravar conteúdos que tem o direito de
            gravar e respeitar a privacidade de terceiros.
        </p>
    </Pagina>
);
