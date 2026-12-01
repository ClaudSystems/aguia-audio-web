import { useEffect, useState } from "react";
import { api } from "./api.js";
import { Privacidade, Termos } from "./Legal.jsx";

function Entrada({ aoEntrar }) {
  const [modo, setModo] = useState("entrar");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [termos, setTermos] = useState(false);
  const [erro, setErro] = useState("");
  const [aEnviar, setAEnviar] = useState(false);
  const registar = modo === "registar";

  async function enviar(e) {
    e.preventDefault();
    setErro("");
    setAEnviar(true);
    try {
      const conta = registar
        ? await api("/auth/registar", {
            metodo: "POST",
            corpo: { email, senha, aceito_termos: termos },
          })
        : await api("/auth/entrar", { metodo: "POST", corpo: { email, senha } });
      aoEntrar(conta);
    } catch (err) {
      setErro(err.message);
    } finally {
      setAEnviar(false);
    }
  }

  return (
    <form onSubmit={enviar}>
      <h2>{registar ? "Criar conta" : "Entrar"}</h2>
      <label>
        E-mail
        <input type="email" required autoComplete="email" value={email}
          onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label>
        Senha
        <input type="password" required minLength={registar ? 8 : 1}
          autoComplete={registar ? "new-password" : "current-password"}
          value={senha} onChange={(e) => setSenha(e.target.value)} />
      </label>
      {registar && (
        <label className="caixa">
          <input type="checkbox" checked={termos} onChange={(e) => setTermos(e.target.checked)} />
          <span>
            Aceito os <a href="/termos">Termos de Uso</a> e a{" "}
            <a href="/privacidade">Política de Privacidade</a>
          </span>
        </label>
      )}
      {erro && <p className="erro" role="alert">{erro}</p>}
      <button type="submit" disabled={aEnviar || (registar && !termos)}>
        {registar ? "Criar conta" : "Entrar"}
      </button>
      <p>
        {registar ? "Já tem conta? " : "Ainda não tem conta? "}
        <button type="button" className="ligacao"
          onClick={() => { setModo(registar ? "entrar" : "registar"); setErro(""); }}>
          {registar ? "Entrar" : "Criar conta"}
        </button>
      </p>
    </form>
  );
}

function Painel({ conta, aoSair }) {
  async function sair() {
    await api("/auth/sair", { metodo: "POST" }).catch(() => {});
    aoSair();
  }
  return (
    <section>
      <p>Sessão iniciada como <strong>{conta.email}</strong>.</p>
      <p className="nota">
        Em breve: emparelhar o seu PC, gravar e parar a partir daqui, agendamentos e definições.
      </p>
      <button type="button" onClick={sair}>Terminar sessão</button>
    </section>
  );
}

export default function App() {
  const caminho = window.location.pathname;
  const [conta, setConta] = useState(undefined);

  useEffect(() => {
    if (caminho !== "/") return;
    api("/auth/eu").then(setConta).catch(() => setConta(null));
  }, [caminho]);

  if (caminho === "/privacidade") return <main><Privacidade /></main>;
  if (caminho === "/termos") return <main><Termos /></main>;

  return (
    <main>
      <h1>Águia</h1>
      <p>Grave no seu PC e comande a partir do browser. O áudio nunca sai do seu computador.</p>
      {conta === undefined ? (
        <p>A carregar…</p>
      ) : conta ? (
        <Painel conta={conta} aoSair={() => setConta(null)} />
      ) : (
        <Entrada aoEntrar={setConta} />
      )}
      <footer>
        <a href="/privacidade">Privacidade</a> · <a href="/termos">Termos</a>
      </footer>
    </main>
  );
}
