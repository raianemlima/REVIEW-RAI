// Interpretador Python usado pelos testes que rodam as ferramentas em ferramentas/conteudo.
// Fora do Windows é "python3". No Windows, "python" costuma ser o atalho da Microsoft Store (sai com código 9009 e não
// executa nada); por isso só vale se responder de verdade, senão fica o launcher "py" (que vem com o Python oficial).
import { spawnSync } from "node:child_process";

function achar() {
  if (process.platform !== "win32") return "python3";
  for (const c of ["python", "py"]) {
    try { if (spawnSync(c, ["-c", "pass"], { stdio: "ignore" }).status === 0) return c; } catch { /* tenta o próximo */ }
  }
  return "python";
}

export const PYTHON = achar();
