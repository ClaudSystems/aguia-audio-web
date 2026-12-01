// Chamadas à API no mesmo domínio (o cookie de sessão vai sozinho).
export async function api(caminho, { metodo = "GET", corpo } = {}) {
  const r = await fetch(`/api${caminho}`, {
    method: metodo,
    credentials: "same-origin",
    headers: corpo ? { "Content-Type": "application/json" } : undefined,
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  if (r.status === 204) return null;
  const dados = await r.json().catch(() => ({}));
  if (!r.ok) {
    const detalhe = Array.isArray(dados.detail)
      ? "Verifique os campos: a senha precisa de pelo menos 8 caracteres."
      : dados.detail;
    throw new Error(detalhe || "Ocorreu um erro. Tente de novo.");
  }
  return dados;
}
