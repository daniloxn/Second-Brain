// Modal de histórico de versões de uma nota: lista revisões salvas, mostra o texto
// e permite restaurar qualquer ponto anterior sem apagar a versão atual.

import { useEffect, useState } from "react";
import { History, RotateCcw, X } from "lucide-react";
import {
  lerVersaoDaNota,
  listarVersoesDaNota,
  restaurarVersaoDaNota,
  type NotaLida,
  type VersaoDaNota,
} from "./chamadasNotas";

interface Props {
  caminhoDaNota: string;
  nomeDaNota: string;
  aoRestaurar: (notaRestaurada: NotaLida) => void;
  aoFechar: () => void;
}

function formatarDataHora(ms: number): string {
  if (!ms) return "Data desconhecida";
  return new Date(ms).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

/** Exibe a linha do tempo de salvamentos da nota com visualização e restauração. */
export function ModalHistoricoDaNota({ caminhoDaNota, nomeDaNota, aoRestaurar, aoFechar }: Props) {
  const [versoes, setVersoes] = useState<VersaoDaNota[]>([]);
  const [versaoSelecionada, setVersaoSelecionada] = useState<string | null>(null);
  const [textoDaVersao, setTextoDaVersao] = useState<string>("");
  const [carregando, setCarregando] = useState(true);
  const [restaurando, setRestaurando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    setCarregando(true);
    listarVersoesDaNota(caminhoDaNota)
      .then((lista) => {
        setVersoes(lista);
        if (lista.length > 0) setVersaoSelecionada(lista[0].id);
      })
      .catch((falha) => setErro(String(falha)))
      .finally(() => setCarregando(false));
  }, [caminhoDaNota]);

  useEffect(() => {
    if (!versaoSelecionada) {
      setTextoDaVersao("");
      return;
    }
    lerVersaoDaNota(caminhoDaNota, versaoSelecionada)
      .then(setTextoDaVersao)
      .catch((falha) => setErro(String(falha)));
  }, [caminhoDaNota, versaoSelecionada]);

  async function confirmarRestauracao() {
    if (!versaoSelecionada || restaurando) return;
    setRestaurando(true);
    try {
      const resultado = await restaurarVersaoDaNota(caminhoDaNota, versaoSelecionada);
      aoRestaurar(resultado);
      aoFechar();
    } catch (falha) {
      setErro(String(falha));
    } finally {
      setRestaurando(false);
    }
  }

  return (
    <div
      className="modal-acao-fundo"
      role="dialog"
      aria-modal="true"
      aria-label={`Histórico de ${nomeDaNota}`}
      onPointerDown={(evento) => {
        if (evento.target === evento.currentTarget) aoFechar();
      }}
    >
      <div className="modal-historico">
        <header className="modal-acao-topo">
          <div className="modal-acao-titulo">
            <History size={16} aria-hidden="true" />
            <strong>Histórico de versões · {nomeDaNota}</strong>
          </div>
          <button type="button" className="universo-cartao-fechar" aria-label="Fechar histórico" onClick={aoFechar}>
            <X size={15} aria-hidden="true" />
          </button>
        </header>

        {erro && <p role="alert" className="erro">{erro}</p>}

        {carregando ? (
          <p className="suave">Carregando histórico…</p>
        ) : versoes.length === 0 ? (
          <p className="suave">
            Nenhuma revisão registrada ainda. As versões passam a ser salvas automaticamente a cada edição da nota.
          </p>
        ) : (
          <div className="modal-historico-corpo">
            <div className="modal-historico-lista">
              {versoes.map((versao) => (
                <button
                  key={versao.id}
                  type="button"
                  aria-current={versaoSelecionada === versao.id ? "true" : undefined}
                  onClick={() => setVersaoSelecionada(versao.id)}
                >
                  <strong>{formatarDataHora(versao.dataHoraMs)}</strong>
                  <small>{versao.tamanhoBytes} bytes</small>
                  <span>{versao.previa}</span>
                </button>
              ))}
            </div>
            <div className="modal-historico-previa">
              <pre>{textoDaVersao}</pre>
            </div>
          </div>
        )}

        <footer className="modal-acao-rodape">
          <button type="button" className="botao" onClick={aoFechar}>
            Fechar
          </button>
          {versaoSelecionada && (
            <button
              type="button"
              className="botao-acao"
              disabled={restaurando}
              onClick={confirmarRestauracao}
            >
              <RotateCcw size={14} aria-hidden="true" />
              <span>{restaurando ? "Restaurando…" : "Restaurar esta versão"}</span>
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}
