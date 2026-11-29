# Segundo Cérebro

Aplicativo desktop para notas Markdown em um cofre local. Abra uma pasta existente ou crie um cofre novo, escreva notas, conecte ideias com `[[wikilinks]]`, consulte backlinks e explore o grafo.

## Desenvolvimento

- `npm install`
- `npm run tauri dev` para abrir o aplicativo no Windows
- `npm run build` para verificar TypeScript e gerar o frontend
- `cargo check` e `cargo test --lib` em `src-tauri/` para verificar o backend

O app mantém arquivos de módulos antigos em cofres existentes no disco, mas não os mostra na navegação de notas. A nova instalação não cria tarefas nem configuração de agentes.
