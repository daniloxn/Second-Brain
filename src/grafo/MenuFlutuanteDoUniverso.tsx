// Botão flutuante com ícone que abre o popup para chamar telas sobrepostas, trocar pasta e buscar estrelas.
// Não renderiza a cena 3D nem bloqueia o fundo; apenas coordena ações do popup.

import { useEffect, useRef, useState } from "react";
import {
  Activity,
  Compass,
  FileText,
  FolderOpen,
  LocateFixed,
  Minus,
  Pause,
  Play,
  Plus,
  Search,
  Settings2,
  X,
} from "lucide-react";
import type { NoDoGrafo } from "./contratoGrafo";
import type { TelaSobreposta } from "./PainelSobrepostoDoUniverso";

interface Props {
  nomeDoCofre: string | null;
  nos: NoDoGrafo[];
  quantidadeDeLigacoes: number;
  busca: string;
  pausado: boolean;
  aoMudarBusca: (termo: string) => void;
  aoAbrirTela: (tela: TelaSobreposta) => void;
  aoEscolherPasta: () => void;
  aoFocarEstrela: (indice: number) => void;
  aoAproximar: () => void;
  aoAfastar: () => void;
  aoReiniciarVista: () => void;
  aoAlternarPausa: () => void;
}

/** Exibe o ícone flutuante único no canto e abre o popup de telas, busca e câmera. */
export function MenuFlutuanteDoUniverso({
  nomeDoCofre,
  nos,
  quantidadeDeLigacoes,
  busca,
  pausado,
  aoMudarBusca,
  aoAbrirTela,
  aoEscolherPasta,
  aoFocarEstrela,
  aoAproximar,
  aoAfastar,
  aoReiniciarVista,
  aoAlternarPausa,
}: Props) {
  const [aberto, setAberto] = useState(false);
  const recipiente = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aberto) return;
    /** Fecha o popup ao clicar fora ou pressionar Escape. */
    function aoPressionarTecla(evento: KeyboardEvent) {
      if (evento.key === "Escape") setAberto(false);
    }
    function aoClicarFora(evento: MouseEvent) {
      if (recipiente.current && !recipiente.current.contains(evento.target as Node)) {
        setAberto(false);
      }
    }
    window.addEventListener("keydown", aoPressionarTecla);
    window.addEventListener("pointerdown", aoClicarFora);
    return () => {
      window.removeEventListener("keydown", aoPressionarTecla);
      window.removeEventListener("pointerdown", aoClicarFora);
    };
  }, [aberto]);

  const termoLimpo = busca.trim().toLocaleLowerCase();
  const resultados = termoLimpo
    ? nos
        .map((no, indice) => ({ no, indice }))
        .filter(({ no }) => no.nome.toLocaleLowerCase().includes(termoLimpo))
        .slice(0, 8)
    : [];

  return (
    <div ref={recipiente} className="universo-menu-flutuante">
      <button
        type="button"
        className={`universo-botao-icone ${aberto ? "universo-botao-icone-ativo" : ""}`}
        aria-label={aberto ? "Fechar menu do universo" : "Abrir menu do universo"}
        aria-expanded={aberto}
        title="Abrir telas e navegação"
        onClick={() => setAberto((anterior) => !anterior)}
      >
        {aberto ? <X size={18} aria-hidden="true" /> : <Compass size={18} aria-hidden="true" />}
      </button>

      {aberto && (
        <div className="universo-popup" role="dialog" aria-label="Menu do Segundo Cérebro">
          <div className="universo-popup-cabecalho">
            <strong>{nomeDoCofre ?? "Nenhuma pasta aberta"}</strong>
            <span>
              {nomeDoCofre
                ? `${nos.length} ${nos.length === 1 ? "corpo celeste" : "corpos celestes"} · ${quantidadeDeLigacoes} ${quantidadeDeLigacoes === 1 ? "conexão" : "conexões"}`
                : "Escolha qualquer pasta com notas Markdown"}
            </span>
          </div>

          <nav className="universo-popup-rotas" aria-label="Telas sobrepostas ao universo">
            {nomeDoCofre && (
              <button
                type="button"
                className="universo-popup-rota"
                onClick={() => {
                  setAberto(false);
                  aoAbrirTela("arquivos");
                }}
              >
                <FileText size={16} aria-hidden="true" />
                <span>Arquivos e notas</span>
              </button>
            )}
            {nomeDoCofre && (
              <button
                type="button"
                className="universo-popup-rota"
                onClick={() => {
                  setAberto(false);
                  aoAbrirTela("atividade");
                }}
              >
                <Activity size={16} aria-hidden="true" />
                <span>Alterações</span>
              </button>
            )}
            <button
              type="button"
              className="universo-popup-rota"
              onClick={() => {
                setAberto(false);
                aoEscolherPasta();
              }}
            >
              <FolderOpen size={16} aria-hidden="true" />
              <span>{nomeDoCofre ? "Trocar pasta" : "Selecionar pasta"}</span>
            </button>
            {nomeDoCofre && (
              <button
                type="button"
                className="universo-popup-rota"
                onClick={() => {
                  setAberto(false);
                  aoAbrirTela("configuracoes");
                }}
              >
                <Settings2 size={16} aria-hidden="true" />
                <span>Configurações</span>
              </button>
            )}
          </nav>

          {nos.length > 0 && (
            <div className="universo-popup-busca-bloco">
              <label className="universo-popup-busca">
                <Search size={14} aria-hidden="true" />
                <input
                  type="search"
                  value={busca}
                  placeholder="Encontrar estrela…"
                  aria-label="Encontrar estrela no universo"
                  onChange={(evento) => aoMudarBusca(evento.target.value)}
                />
              </label>

              {termoLimpo && (
                <div className="universo-popup-resultados">
                  {resultados.length === 0 ? (
                    <p className="universo-popup-vazio">Nenhuma nota encontrada.</p>
                  ) : (
                    resultados.map(({ no, indice }) => (
                      <button
                        key={no.caminho}
                        type="button"
                        className="universo-popup-resultado"
                        onClick={() => {
                          aoFocarEstrela(indice);
                          setAberto(false);
                        }}
                      >
                        <strong>{no.nome}</strong>
                        <small>{no.pasta || "Raiz da pasta"}</small>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          )}

          <div className="universo-popup-controles" role="group" aria-label="Controles da câmera">
            <button type="button" aria-label="Afastar" title="Afastar (-)" onClick={aoAfastar}>
              <Minus size={15} aria-hidden="true" />
            </button>
            <button type="button" aria-label="Aproximar" title="Aproximar (+)" onClick={aoAproximar}>
              <Plus size={15} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Centralizar no buraco negro"
              title="Visão inicial (Home)"
              onClick={aoReiniciarVista}
            >
              <LocateFixed size={15} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label={pausado ? "Retomar órbita" : "Pausar órbita"}
              title={pausado ? "Retomar órbita (Espaço)" : "Pausar órbita (Espaço)"}
              onClick={aoAlternarPausa}
            >
              {pausado ? <Play size={15} aria-hidden="true" /> : <Pause size={15} aria-hidden="true" />}
            </button>
          </div>
          <p className="universo-popup-atalho">
            Segure <kbd>T</kbd> para ver títulos sobre os planetas
          </p>
        </div>
      )}
    </div>
  );
}
