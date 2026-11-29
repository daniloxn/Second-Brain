//! Funcionalidade "cofre": a pasta escolhida pelo usuário, sua estrutura padrão
//! e a árvore de arquivos que aparece no explorador.

pub mod atividade;
pub mod comandos;
pub mod desfazer;
pub mod observador;
pub(crate) mod caminhos;
mod arvore;
pub(crate) mod criacao;
pub(crate) mod estrutura;
mod operacoes;
