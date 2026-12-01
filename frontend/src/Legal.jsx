// Rascunhos: o texto final tem de ser revisto (ver lacunas no guia de deploy).
export function Privacidade() {
  return (
    <article>
      <h1>Política de Privacidade</h1>
      <p className="aviso">Rascunho, ainda por rever.</p>
      <p>
        O Águia grava o áudio no seu próprio computador. O áudio nunca é enviado para os nossos
        servidores.
      </p>
      <p>
        No servidor guardamos apenas: o seu e-mail, a senha protegida (nunca em claro), a data em
        que aceitou os termos, os PCs que emparelhou e os metadados das gravações (nome, duração,
        tamanho e data).
      </p>
      <p>Pode pedir a eliminação da sua conta e dos seus dados a qualquer momento.</p>
      <p><a href="/">Voltar</a></p>
    </article>
  );
}

export function Termos() {
  return (
    <article>
      <h1>Termos de Uso</h1>
      <p className="aviso">Rascunho, ainda por rever.</p>
      <p>
        Ao criar uma conta aceita usar o Águia apenas para gravar conteúdos que tem o direito de
        gravar e respeitar a privacidade de terceiros.
      </p>
      <p><a href="/">Voltar</a></p>
    </article>
  );
}
