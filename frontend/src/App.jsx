import { useEffect, useState } from "react";

export default function App() {
  const [health, setHealth] = useState(null);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => setHealth({ status: "erro" }));
  }, []);

  const ok = health?.status === "ok";

  return (
    <main>
      <h1>Águia</h1>
      <p>Grava no teu PC, comanda a partir do browser. O áudio nunca sai do teu computador.</p>
      <p className="estado">
        Servidor:{" "}
        {health === null ? "a verificar…" : ok ? `ligado (v${health.version})` : "indisponível"}
      </p>
      <p className="nota">Em construção: login, emparelhamento de PCs e gravação chegam nas próximas versões.</p>
    </main>
  );
}
